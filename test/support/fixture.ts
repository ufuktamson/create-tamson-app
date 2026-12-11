import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';

import type { Io } from '../../src/main.ts';

/**
 * A stand-in for a real starter: a Git repository with the shared manifest format and an
 * `npm run init` that records what it received (arguments, config, working-tree state) in
 * $FIXTURE_RECORD and behaves like the real initializers on success and failure. The real
 * starters are exercised by the generation runs recorded in docs/verification.md.
 */
const INIT_SCRIPT = `import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const git = (...gitArgs) => execFileSync('git', gitArgs, { encoding: 'utf8' });
const record = {
  args,
  cwd: process.cwd(),
  status: git('status', '--porcelain', '--untracked-files=all'),
  commits: Number(git('rev-list', '--count', 'HEAD').trim()),
  version: readFileSync('VERSION', 'utf8').trim(),
};
const configIndex = args.indexOf('--config');
if (configIndex !== -1) {
  record.configPath = args[configIndex + 1];
  record.config = JSON.parse(readFileSync(record.configPath, 'utf8'));
}
writeFileSync(process.env.FIXTURE_RECORD, JSON.stringify(record));
if (record.status !== '') {
  console.error('[init] Failed at step 2: the working tree is not clean');
  process.exit(1);
}
if (record.config?.fail === 'input') {
  console.error('[init] Failed at step 1: Invalid input');
  process.exit(1);
}
if (args.includes('--dry-run')) process.exit(0);
if (process.env.FIXTURE_SUMMARY === '1') {
  writeFileSync(process.env.TAMSON_INIT_RESULT, JSON.stringify({
    title: 'Acme is ready.',
    steps: 'Next steps\\n  npm run start:dev',
  }));
}
writeFileSync('README.md', '# ' + (record.config?.displayName ?? 'Prompted') + '\\n');
if (record.config?.fail !== 'no-marker') {
  writeFileSync('.starter-kit.json', JSON.stringify({ modules: record.config?.modules }) + '\\n');
}
rmSync('scripts/init-project.mjs');
// A held index lock makes only the CLI's final commit fail.
if (record.config?.fail === 'commit') writeFileSync('.git/index.lock', '');
`;

export interface FixtureOptions {
  repository?: string;
  tags?: string[];
  modules?: string[];
}

export function makeTempDir(prefix = 'cta-test-'): string {
  return mkdtempSync(path.join(tmpdir(), prefix));
}

export function removeDir(directory: string): void {
  rmSync(directory, { recursive: true, force: true });
}

/** Git isolated from the developer's configuration (signing, hooks, identity). */
export function testEnv(home: string): NodeJS.ProcessEnv {
  return {
    ...process.env,
    GIT_CONFIG_GLOBAL: path.join(home, 'gitconfig'),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test Author',
    GIT_AUTHOR_EMAIL: 'author@example.com',
    GIT_COMMITTER_NAME: 'Test Author',
    GIT_COMMITTER_EMAIL: 'author@example.com',
    GIT_TERMINAL_PROMPT: '0',
    FIXTURE_RECORD: path.join(home, 'record.json'),
    NO_COLOR: '1',
  };
}

export function git(
  cwd: string,
  env: NodeJS.ProcessEnv,
  ...args: string[]
): string {
  return execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim();
}

/** Creates a fixture starter repository; each tag points at its own commit. */
export function createFixtureStarter(
  root: string,
  env: NodeJS.ProcessEnv,
  {
    repository = 'nestjs-starter',
    tags = ['v1.0.0'],
    modules = ['users', 'auth'],
  }: FixtureOptions = {},
): string {
  const directory = path.join(root, repository);
  mkdirSync(path.join(directory, 'scripts'), { recursive: true });
  const write = (file: string, content: string) => {
    writeFileSync(path.join(directory, file), content);
  };
  write(
    'package.json',
    `${JSON.stringify({ name: repository, private: true, scripts: { init: 'node scripts/init-project.mjs' } }, null, 2)}\n`,
  );
  write(
    'starter.modules.json',
    `${JSON.stringify({ starter: repository, modules: Object.fromEntries(modules.map((name) => [name, {}])) }, null, 2)}\n`,
  );
  write('scripts/init-project.mjs', INIT_SCRIPT);
  write('.gitignore', 'node_modules/\n');
  write('VERSION', 'unreleased\n');
  git(directory, env, 'init', '--quiet', '--initial-branch=main');
  git(directory, env, 'add', '--all');
  git(directory, env, 'commit', '--quiet', '--message', 'initial');
  for (const tag of tags) {
    write('VERSION', `${tag}\n`);
    git(directory, env, 'commit', '--quiet', '--all', '--message', tag);
    git(directory, env, 'tag', tag);
  }
  write('VERSION', 'main\n');
  git(
    directory,
    env,
    'commit',
    '--quiet',
    '--all',
    '--message',
    'after the last release',
  );
  return directory;
}

export interface FixtureRecord {
  args: string[];
  cwd: string;
  status: string;
  commits: number;
  version: string;
  configPath?: string;
  config?: Record<string, unknown>;
}

export function readRecord(env: NodeJS.ProcessEnv): FixtureRecord {
  return JSON.parse(
    readFileSync(env.FIXTURE_RECORD ?? '', 'utf8'),
  ) as FixtureRecord;
}

export interface CapturedIo extends Io {
  output: () => string;
  errors: () => string;
}

export function captureIo(
  argv: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  overrides: Partial<Io> = {},
): CapturedIo {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let out = '';
  let err = '';
  stdout.on('data', (chunk: Buffer) => (out += chunk.toString()));
  stderr.on('data', (chunk: Buffer) => (err += chunk.toString()));
  return {
    argv,
    cwd,
    env,
    stdin: new PassThrough(),
    stdout,
    stderr,
    interactive: false,
    color: false,
    nodeVersion: '26.15.0',
    interrupted: () => false,
    ...overrides,
    output: () => out,
    errors: () => err,
  };
}
