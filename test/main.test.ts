import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkNodeVersion, main } from '../src/main.ts';
import { createPrompter } from '../src/prompt.ts';
import {
  captureIo,
  createFixtureStarter,
  git,
  makeTempDir,
  readRecord,
  removeDir,
  testEnv,
} from './support/fixture.ts';

it('wraps a long choice without overflowing narrow terminal rows', async () => {
  const input = Object.assign(new PassThrough(), {
    isTTY: true,
    setRawMode: () => undefined,
  });
  const output = Object.assign(new PassThrough(), { isTTY: true, columns: 42 });
  let rendered = '';
  output.on('data', (chunk: Buffer) => {
    rendered += chunk.toString();
  });
  const prompter = createPrompter(input, output);
  const label = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const pick = prompter.choose('A question that fills the available space', [
    { label, value: 1 },
  ]);
  input.write('\r');
  expect(await pick).toBe(1);
  const plain = stripVTControlCharacters(rendered);
  expect(plain).toContain('❯ ' + label.slice(0, 39) + '\n  ' + label.slice(39));
  expect(plain).toContain('? A question that fills the available\n');
  prompter.close();
});

describe('create-tamson-app', () => {
  let root: string;
  let env: NodeJS.ProcessEnv;
  let starter: string;
  let work: string;

  beforeEach(() => {
    root = makeTempDir();
    env = testEnv(root);
    starter = createFixtureStarter(root, env, { tags: ['v1.0.0', 'v1.1.0'] });
    work = path.join(root, 'work');
    mkdirSync(work);
  });
  afterEach(() => {
    removeDir(root);
  });

  const runCli = async (...argv: string[]) => {
    const io = captureIo(argv, work, env);
    const code = await main(io);
    return { code, out: io.output(), err: io.errors() };
  };

  it('creates a committed project from the latest release with the given inputs', async () => {
    writeFileSync(
      path.join(work, 'acme.json'),
      '{"displayName":"Acme API","modules":["users"]}',
    );
    const result = await runCli(
      'acme-api',
      '--starter',
      'nestjs',
      '--source',
      starter,
      '--config',
      'acme.json',
      '--set',
      'databaseName=acme',
      '--verbose',
      '--yes',
    );
    expect(result.err).toBe('');
    expect(result.code).toBe(0);
    const project = path.join(work, 'acme-api');

    const record = readRecord(env);
    expect(record.version).toBe('v1.1.0');
    expect(record.status).toBe('');
    expect(record.commits).toBe(1);
    expect(record.args).toEqual(['--config', record.configPath, '--yes']);
    expect(path.relative(project, record.configPath ?? '')).toMatch(/^\.\./);
    expect(existsSync(record.configPath ?? '')).toBe(false);
    expect(record.config).toEqual({
      displayName: 'Acme API',
      databaseName: 'acme',
      packageName: 'acme-api',
      modules: ['users'],
    });

    expect(readFileSync(path.join(project, 'README.md'), 'utf8')).toBe(
      '# Acme API\n',
    );
    expect(
      git(project, env, 'status', '--porcelain', '--untracked-files=all'),
    ).toBe('');
    expect(git(project, env, 'remote')).toBe('');
    const log = git(project, env, 'log', '--format=%s', '--reverse').split(
      '\n',
    );
    expect(log).toEqual([
      'chore: start from nestjs-starter v1.1.0',
      'chore: initialize the project from nestjs-starter v1.1.0',
    ]);
    const first = git(
      project,
      env,
      'log',
      '--format=%B',
      '--reverse',
      '-1',
      'HEAD~1',
    );
    expect(first).toContain(
      `Commit: ${git(starter, env, 'rev-parse', 'v1.1.0')}`,
    );
    expect(first).toContain('Source: a local clone');
    expect(first).not.toContain(root);

    expect(result.out).toContain('nestjs-starter v1.1.0');
    expect(result.out).toContain('Modules    users');
    expect(result.out).toContain('Created acme-api from nestjs-starter v1.1.0');
    expect(result.out).toContain('cd acme-api');
  });

  it('prints a single starter-owned summary with commands in plain mode', async () => {
    env.FIXTURE_SUMMARY = '1';
    const result = await runCli(
      'acme',
      '-s',
      'nestjs',
      '--source',
      starter,
      '--plain',
    );
    expect(result.code).toBe(0);
    expect(result.out).toContain('Tamson Starter Kits');
    expect(result.out.match(/Acme is ready\./g)).toHaveLength(1);
    expect(result.out).toContain('cd acme');
    expect(result.out).toContain('npm run start:dev');
    expect(result.out).toContain('Next steps\n  cd acme\n  npm run start:dev');
    expect(result.out.match(/^Next steps$/gm)).toHaveLength(1);
    expect(result.out).not.toContain('Created acme from');
    expect(result.out).not.toContain('\u001b');
  });

  it('uses the minimal profile and a branch fetched over a Git URL', async () => {
    const result = await runCli(
      'nested/acme',
      '-s',
      'nestjs-starter',
      '--source',
      pathToFileURL(starter).href,
      '--ref',
      'main',
      '--profile',
      'minimal',
    );
    expect(result.code).toBe(0);
    expect(result.err).toContain('"main" is not a release tag');
    const record = readRecord(env);
    expect(record.version).toBe('main');
    expect(record.config).toEqual({ packageName: 'acme', modules: [] });
    const first = git(
      path.join(work, 'nested/acme'),
      env,
      'log',
      '--format=%B',
      '-1',
      'HEAD~1',
    );
    expect(first).toContain(`Source: ${pathToFileURL(starter).href}`);
  });

  it('lets the starter prompt for its inputs in an interactive run', async () => {
    const io = captureIo(
      ['acme', '-s', 'nestjs', '--source', starter],
      work,
      env,
      {
        interactive: true,
      },
    );
    expect(await main(io)).toBe(0);
    expect(readRecord(env).args).toEqual([]);
    expect(io.output()).toContain('Set up your project');
  });

  it('asks for the starter and directory when they are missing in a terminal', async () => {
    const answers = new PassThrough();
    const io = captureIo(['--source', starter], work, env, {
      interactive: true,
      stdin: answers,
    });
    io.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      if (text.includes('Choose 1-4')) answers.write('3\n');
      if (text.includes('Project folder name')) answers.write('\n');
    });
    expect(await main(io)).toBe(0);
    expect(
      existsSync(path.join(work, 'my-nestjs-app', '.starter-kit.json')),
    ).toBe(true);
  });

  it('validates without creating anything in a dry run', async () => {
    const result = await runCli(
      'acme',
      '-s',
      'nestjs',
      '--source',
      starter,
      '--dry-run',
    );
    expect(result.code).toBe(0);
    expect(readRecord(env).args).toContain('--dry-run');
    expect(readdirSync(work)).toEqual([]);
    expect(result.out).toContain('Nothing was created.');
  });

  it('removes the project when the initializer fails, and reports it', async () => {
    const result = await runCli(
      'acme',
      '-s',
      'nestjs',
      '--source',
      starter,
      '--set',
      'fail=input',
    );
    expect(result.code).toBe(1);
    expect(result.err).toContain(
      "The starter's initializer failed (exit code 1).",
    );
    expect(result.err).toContain('Removed the incomplete project');
    expect(readdirSync(work)).toEqual([]);
  });

  it('keeps an incomplete project on request, and empties a directory it did not create', async () => {
    const kept = await runCli(
      'kept',
      '-s',
      'nestjs',
      '--source',
      starter,
      '--set',
      'fail=no-marker',
      '--keep-on-failure',
    );
    expect(kept.code).toBe(1);
    expect(kept.err).toContain('exited without writing .starter-kit.json');
    expect(kept.err).toContain('Kept the incomplete project');
    expect(existsSync(path.join(work, 'kept', 'package.json'))).toBe(true);

    mkdirSync(path.join(work, 'empty'));
    const emptied = await runCli(
      'empty',
      '-s',
      'nestjs',
      '--source',
      starter,
      '--set',
      'fail=input',
    );
    expect(emptied.code).toBe(1);
    expect(readdirSync(path.join(work, 'empty'))).toEqual([]);
  });

  it('refuses a non-empty directory before fetching anything', async () => {
    mkdirSync(path.join(work, 'used'));
    writeFileSync(path.join(work, 'used', 'notes.txt'), 'mine');
    const result = await runCli('used', '-s', 'nestjs', '--source', starter);
    expect(result.code).toBe(1);
    expect(result.err).toContain('is not empty (notes.txt)');
    expect(readFileSync(path.join(work, 'used', 'notes.txt'), 'utf8')).toBe(
      'mine',
    );
  });

  it('refuses a source that is a different starter, and cleans up', async () => {
    const result = await runCli('acme', '-s', 'nextjs', '--source', starter);
    expect(result.code).toBe(1);
    expect(result.err).toContain('its manifest names "nestjs-starter"');
    expect(readdirSync(work)).toEqual([]);
  });

  it('reports a missing tag and an unreadable source without creating anything', async () => {
    const missing = await runCli(
      'acme',
      '-s',
      'nestjs',
      '--source',
      starter,
      '--ref',
      'v7.0.0',
    );
    expect(missing.code).toBe(1);
    expect(missing.err).toContain('Cannot fetch "v7.0.0"');
    const untagged = createFixtureStarter(path.join(root, 'u'), env, {
      tags: [],
    });
    const none = await runCli('acme', '-s', 'nestjs', '--source', untagged);
    expect(none.err).toContain('has no release tag');
    expect(readdirSync(work)).toEqual([]);
  });

  it.each([
    [['acme'], '--starter is required when the command cannot prompt.'],
    [['-s', 'nestjs'], 'A project directory is required'],
    [
      ['acme', '-s', 'rails'],
      'Unknown starter "rails"; use react-native, nextjs, nestjs, fullstack.',
    ],
    [['acme', '-s', 'nestjs', '--ref=-x'], 'Invalid --ref "-x".'],
    [['acme', '-s', 'nestjs', '--set', 'oops'], 'Invalid --set "oops".'],
    [
      ['acme', '-s', 'nestjs', '-c', 'missing.json'],
      'Cannot read the config file',
    ],
  ])('exits with 2 for usage errors: %j', async (argv, message) => {
    const result = await runCli(...argv);
    expect(result.code).toBe(2);
    expect(result.err).toContain(message);
  });

  it('prints help and version', async () => {
    const help = await runCli('--help');
    expect(help.code).toBe(0);
    expect(help.out).toContain('Usage');
    const version = await runCli('--version');
    expect(version.out).toMatch(/^\d+\.\d+\.\d+\n$/);
  });

  it('stops when Git has no author identity', async () => {
    const io = captureIo(['acme', '-s', 'nestjs', '--source', starter], work, {
      ...env,
      GIT_AUTHOR_NAME: undefined,
      GIT_AUTHOR_EMAIL: undefined,
      GIT_COMMITTER_NAME: undefined,
      GIT_COMMITTER_EMAIL: undefined,
      EMAIL: undefined,
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'user.useConfigOnly',
      GIT_CONFIG_VALUE_0: 'true',
    });
    expect(await main(io)).toBe(1);
    expect(io.errors()).toContain(
      'Git does not know your name and email address.',
    );
    expect(io.errors()).toContain('git config --global user.email');
    expect(readdirSync(work)).toEqual([]);
  });

  it('reports cancellation with exit code 130 and removes the project', async () => {
    let cancelled = false;
    const io = captureIo(
      ['acme', '-s', 'nestjs', '--source', starter, '--yes'],
      work,
      env,
      {
        // Ctrl+C while the initializer runs: the flag stays set, as in src/cli.ts.
        interrupted: () =>
          (cancelled ||= existsSync(path.join(work, 'acme', '.git'))),
      },
    );
    expect(await main(io)).toBe(130);
    expect(io.errors()).toContain('Cancelled.');
    expect(readdirSync(work)).toEqual([]);
  });

  it('keeps a completed project when only the final commit fails', async () => {
    const result = await runCli(
      'acme',
      '-s',
      'nestjs',
      '--source',
      starter,
      '--set',
      'fail=commit',
    );
    expect(result.code).toBe(0);
    expect(result.err).toContain(
      'The project is complete, but committing it failed',
    );
    expect(result.err).toContain('index.lock');
    expect(existsSync(path.join(work, 'acme', '.starter-kit.json'))).toBe(true);
  });
});

describe('checkNodeVersion', () => {
  it('accepts Node.js 26 at or above the engine floor', () => {
    expect(() => {
      checkNodeVersion('26.15.0');
    }).not.toThrow();
    expect(() => {
      checkNodeVersion('26.16.0');
    }).not.toThrow();
  });

  it('rejects versions outside the engine range', () => {
    expect(() => {
      checkNodeVersion('26.13.1');
    }).toThrow('Node.js >=26.15.0 <27 is required (found 26.13.1).');
    expect(() => {
      checkNodeVersion('24.9.0');
    }).toThrow('(found 24.9.0)');
    expect(() => {
      checkNodeVersion('27.1.0');
    }).toThrow('(found 27.1.0)');
  });
});
