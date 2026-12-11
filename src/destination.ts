import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

import { CliError } from './errors.ts';

export interface PreparedDestination {
  path: string;
  /** The top-most directory this run created, removed on failure; undefined if it existed. */
  createdRoot: string | undefined;
}

/**
 * Read-only check: the destination must not exist, or be an empty directory. Nothing outside a
 * directory this run creates (or an empty one the user gave) is ever written or removed.
 */
export async function checkDestination(target: string): Promise<string> {
  const absolute = path.resolve(target);
  const info = await stat(absolute).catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
      return undefined;
    throw error;
  });
  if (!info) return absolute;
  if (!info.isDirectory()) {
    throw new CliError(`${absolute} exists and is not a directory.`, {
      hint: 'Choose a new project directory.',
    });
  }
  const entries = await readdir(absolute);
  if (entries.length > 0) {
    const shown =
      entries.slice(0, 5).join(', ') + (entries.length > 5 ? ', …' : '');
    throw new CliError(`${absolute} is not empty (${shown}).`, {
      hint: 'Choose a new or empty directory; existing files are never overwritten.',
    });
  }
  return absolute;
}

export async function prepareDestination(
  target: string,
): Promise<PreparedDestination> {
  const absolute = await checkDestination(target);
  const createdRoot = await mkdir(absolute, { recursive: true });
  return { path: absolute, createdRoot };
}

/** Removes what this run created: the created directories, or the contents of an empty one. */
export async function removeCreated(
  destination: PreparedDestination,
): Promise<void> {
  if (destination.createdRoot) {
    await rm(destination.createdRoot, { recursive: true, force: true });
    return;
  }
  for (const entry of await readdir(destination.path)) {
    await rm(path.join(destination.path, entry), {
      recursive: true,
      force: true,
    });
  }
}
