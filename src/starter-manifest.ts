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

export interface StarterModules {
  /** Every optional module, in manifest order. */
  readonly names: string[];
  /** Modules marked `"recommended": true`; undefined for starter versions without the flag. */
  readonly recommended: string[] | undefined;
}

/**
 * Confirms the fetched files are an uninitialized release of the expected starter and returns
 * its optional modules. Reads only the manifest format shared by every starter.
 */
export async function readStarterModules(
  directory: string,
  starter: StarterDefinition,
  version: string,
): Promise<StarterModules> {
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
  const modules = isObject(manifest.modules) ? manifest.modules : {};
  const names = Object.keys(modules);
  const flagged = names.filter((name) => {
    const module = modules[name];
    return isObject(module) && typeof module.recommended === 'boolean';
  });
  const recommended =
    flagged.length > 0
      ? names.filter((name) => {
          const module = modules[name];
          return isObject(module) && module.recommended === true;
        })
      : undefined;
  return { names, recommended };
}
