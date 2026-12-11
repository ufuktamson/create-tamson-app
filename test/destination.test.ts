import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  checkDestination,
  prepareDestination,
  removeCreated,
} from '../src/destination.ts';
import { makeTempDir, removeDir } from './support/fixture.ts';

describe('destination handling', () => {
  let root: string;
  beforeEach(() => {
    root = makeTempDir();
  });
  afterEach(() => {
    removeDir(root);
  });

  it('accepts a new path and removes every directory it created', async () => {
    const target = path.join(root, 'parent', 'acme');
    const prepared = await prepareDestination(target);
    expect(prepared).toEqual({
      path: target,
      createdRoot: path.join(root, 'parent'),
    });
    writeFileSync(path.join(target, 'file'), '');
    await removeCreated(prepared);
    expect(readdirSync(root)).toEqual([]);
  });

  it('accepts an empty directory and empties it again, keeping the directory', async () => {
    const target = path.join(root, 'empty');
    mkdirSync(target);
    const prepared = await prepareDestination(target);
    expect(prepared.createdRoot).toBeUndefined();
    mkdirSync(path.join(target, 'nested'));
    writeFileSync(path.join(target, '.hidden'), '');
    await removeCreated(prepared);
    expect(existsSync(target)).toBe(true);
    expect(readdirSync(target)).toEqual([]);
  });

  it('refuses a non-empty directory and lists what is there', async () => {
    const target = path.join(root, 'used');
    mkdirSync(target);
    for (const name of ['a', 'b', 'c', 'd', 'e', 'f'])
      writeFileSync(path.join(target, name), '');
    await expect(checkDestination(target)).rejects.toThrow(
      `${target} is not empty (a, b, c, d, e, …).`,
    );
    expect(readdirSync(target)).toHaveLength(6);
  });

  it('refuses a path that is a file', async () => {
    const file = path.join(root, 'file');
    writeFileSync(file, 'keep me');
    await expect(checkDestination(file)).rejects.toThrow(
      'exists and is not a directory',
    );
  });
});
