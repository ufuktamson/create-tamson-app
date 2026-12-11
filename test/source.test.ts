import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CliError } from '../src/errors.ts';
import {
  displayLocation,
  fetchStarter,
  isStableReleaseTag,
  latestStableTag,
  parseSource,
  parseTags,
  resolveLatestRelease,
  validateRef,
} from '../src/source.ts';
import {
  createFixtureStarter,
  git,
  makeTempDir,
  removeDir,
  testEnv,
} from './support/fixture.ts';

describe('release tags', () => {
  it('picks the highest stable version numerically', () => {
    expect(
      latestStableTag([
        'v1.9.0',
        'v1.10.0',
        'v1.2.3',
        'v0.9.9',
        'v1.10.0-rc.1',
      ]),
    ).toBe('v1.10.0');
    expect(latestStableTag(['v2.0.0', 'v10.0.0', 'v9.99.99'])).toBe('v10.0.0');
    expect(latestStableTag(['v1.0.1', 'v1.0.0'])).toBe('v1.0.1');
  });

  it('ignores prereleases and non-release tags', () => {
    expect(
      latestStableTag(['v2.0.0-beta.1', 'v1', 'release-1', '1.0.0', 'v01.0.0']),
    ).toBeUndefined();
    expect(isStableReleaseTag('v1.2.3')).toBe(true);
    expect(isStableReleaseTag('main')).toBe(false);
  });

  it('parses tag names from git ls-remote output', () => {
    expect(
      parseTags(
        'abc\trefs/tags/v1.0.0\ndef\trefs/tags/v1.1.0\nxyz\trefs/heads/main\n',
      ),
    ).toEqual(['v1.0.0', 'v1.1.0']);
  });
});

describe('validateRef', () => {
  it.each(['v1.2.3', 'main', 'release/1.x', '3f2a9c1d'])(
    'accepts %s',
    (ref) => {
      expect(() => {
        validateRef(ref);
      }).not.toThrow();
    },
  );

  it.each(['-upload-pack=x', 'a..b', 'trailing/', 'x.lock', 'with space', ''])(
    'rejects %j',
    (ref) => {
      expect(() => {
        validateRef(ref);
      }).toThrow(CliError);
    },
  );
});

describe('parseSource and displayLocation', () => {
  let root: string;
  beforeEach(() => {
    root = makeTempDir();
  });
  afterEach(() => {
    removeDir(root);
  });

  it('classifies Git URLs as remote and directories as local', async () => {
    for (const url of [
      'https://github.com/o/r.git',
      'ssh://git@host/r.git',
      'git@github.com:o/r.git',
      'file:///srv/r.git',
    ]) {
      expect(await parseSource(url, root)).toEqual({
        kind: 'remote',
        location: url,
      });
    }
    mkdirSync(path.join(root, 'clone'));
    expect(await parseSource('clone', root)).toEqual({
      kind: 'local',
      location: path.join(root, 'clone'),
    });
  });

  it('rejects missing directories, plain HTTP, other transports and option-like values', async () => {
    await expect(parseSource('missing', root)).rejects.toThrow(
      'Source directory not found',
    );
    await expect(parseSource('http://example.com/r.git', root)).rejects.toThrow(
      'Unsupported source URL',
    );
    await expect(parseSource('ext::sh -c id', root)).rejects.toThrow(
      'Source directory not found',
    );
    await expect(parseSource('--upload-pack=x', root)).rejects.toThrow(
      'Invalid --source',
    );
    writeFileSync(path.join(root, 'file'), '');
    await expect(parseSource('file', root)).rejects.toThrow(
      'Source directory not found',
    );
  });

  it('never displays credentials embedded in a URL', () => {
    expect(
      displayLocation({
        kind: 'remote',
        location: 'https://user:secret@github.com/o/r.git',
      }),
    ).toBe('https://github.com/o/r.git');
    expect(
      displayLocation({ kind: 'remote', location: 'git@github.com:o/r.git' }),
    ).toBe('git@github.com:o/r.git');
  });
});

describe('fetching a starter', () => {
  let root: string;
  let env: NodeJS.ProcessEnv;
  let starter: string;
  beforeEach(() => {
    root = makeTempDir();
    env = testEnv(root);
    starter = createFixtureStarter(root, env, {
      tags: ['v1.0.0', 'v1.10.0', 'v1.9.0'],
    });
  });
  afterEach(() => {
    removeDir(root);
  });

  it('resolves the latest release of a local clone and of a URL', async () => {
    expect(
      await resolveLatestRelease({ kind: 'local', location: starter }, env),
    ).toBe('v1.10.0');
    const url = pathToFileURL(starter).href;
    expect(
      await resolveLatestRelease({ kind: 'remote', location: url }, env),
    ).toBe('v1.10.0');
  });

  it('explains a repository without release tags', async () => {
    const untagged = createFixtureStarter(path.join(root, 'u'), env, {
      tags: [],
    });
    await expect(
      resolveLatestRelease({ kind: 'local', location: untagged }, env),
    ).rejects.toMatchObject({
      message: expect.stringContaining('has no release tag') as string,
    });
  });

  it('explains an unreadable repository with an access hint', async () => {
    const missing = pathToFileURL(path.join(root, 'missing.git')).href;
    const error = (await resolveLatestRelease(
      { kind: 'remote', location: missing },
      env,
    ).catch((caught: unknown) => caught)) as CliError;
    expect(error.message).toContain('Cannot read the starter repository');
    expect(error.hint).toContain('your own Git credentials');
  });

  it('extracts only the committed files of the ref, from a clone or a URL', async () => {
    writeFileSync(path.join(starter, 'uncommitted.txt'), 'local change');
    const local = path.join(root, 'local');
    mkdirSync(local);
    const commit = await fetchStarter(
      { kind: 'local', location: starter },
      'v1.9.0',
      local,
      env,
    );
    expect(commit).toBe(git(starter, env, 'rev-parse', 'v1.9.0^{commit}'));
    expect(readFileSync(path.join(local, 'VERSION'), 'utf8')).toBe('v1.9.0\n');
    expect(() => readFileSync(path.join(local, 'uncommitted.txt'))).toThrow();

    const remote = path.join(root, 'remote');
    mkdirSync(remote);
    const url = pathToFileURL(starter).href;
    expect(
      await fetchStarter(
        { kind: 'remote', location: url },
        'main',
        remote,
        env,
      ),
    ).toBe(git(starter, env, 'rev-parse', 'main'));
    expect(readFileSync(path.join(remote, 'VERSION'), 'utf8')).toBe('main\n');
  });

  it('accepts a commit SHA from a local clone', async () => {
    const sha = git(starter, env, 'rev-parse', 'v1.0.0');
    const target = path.join(root, 'sha');
    mkdirSync(target);
    expect(
      await fetchStarter(
        { kind: 'local', location: starter },
        sha,
        target,
        env,
      ),
    ).toBe(sha);
  });

  it('reports a missing ref without leaving files behind', async () => {
    const target = path.join(root, 'none');
    mkdirSync(target);
    await expect(
      fetchStarter({ kind: 'local', location: starter }, 'v9.9.9', target, env),
    ).rejects.toThrow('Cannot fetch "v9.9.9"');
    await expect(
      fetchStarter(
        { kind: 'remote', location: pathToFileURL(starter).href },
        'v9.9.9',
        target,
        env,
      ),
    ).rejects.toThrow('Cannot fetch "v9.9.9"');
    expect(readdirSync(target)).toEqual([]);
  });
});
