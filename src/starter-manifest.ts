import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { CliError } from './errors.ts';
import type { StarterDefinition } from './starters.ts';

const readJson = async (file: string): Promise<unknown> => {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as unknown;
  } catch {
    return undefined;
  }
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Confirms the fetched files are an uninitialized release of the expected starter and returns
 * its optional module names. Reads only the manifest format shared by every starter.
 */
export async function readStarterModules(
  directory: string,
  starter: StarterDefinition,
  version: string,
): Promise<string[]> {
  const notAStarter = (reason: string) =>
    new CliError(
      `${starter.repository} ${version} cannot be generated: ${reason}`,
      {
        hint: 'Choose a release of the starter itself with --ref, or check --source.',
      },
    );

  if (
    (await readJson(path.join(directory, '.starter-kit.json'))) !== undefined
  ) {
    throw notAStarter(
      'it is an already initialized project (.starter-kit.json exists).',
    );
  }
  const manifest = await readJson(path.join(directory, 'starter.modules.json'));
  if (!isObject(manifest))
    throw notAStarter('starter.modules.json is missing.');
  if (manifest.starter !== starter.repository) {
    throw notAStarter(`its manifest names "${String(manifest.starter)}".`);
  }
  const pkg = await readJson(path.join(directory, 'package.json'));
  if (
    !isObject(pkg) ||
    !isObject(pkg.scripts) ||
    typeof pkg.scripts.init !== 'string'
  ) {
    throw notAStarter('package.json has no "init" script.');
  }
  return isObject(manifest.modules) ? Object.keys(manifest.modules) : [];
}
