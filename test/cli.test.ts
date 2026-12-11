import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createFixtureStarter,
  makeTempDir,
  removeDir,
  testEnv,
} from './support/fixture.ts';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { version: string };

const exec = promisify(execFile);

describe('the create-tamson-app command', () => {
  let root: string;
  let env: NodeJS.ProcessEnv;
  beforeEach(() => {
    root = makeTempDir();
    env = testEnv(root);
  });
  afterEach(() => {
    removeDir(root);
  });

  it('prints its version', async () => {
    const { stdout } = await exec(process.execPath, [cli, '--version'], {
      env,
    });
    expect(stdout).toBe(`${pkg.version}\n`);
  });

  it('generates a project without a terminal and exits with 0', async () => {
    const starter = createFixtureStarter(root, env);
    const work = path.join(root, 'work');
    mkdirSync(work);
    const { stdout } = await exec(
      process.execPath,
      [
        cli,
        'acme',
        '--starter',
        'nestjs',
        '--source',
        starter,
        '--profile',
        'minimal',
      ],
      { cwd: work, env },
    );
    expect(stdout).toContain('Created acme from nestjs-starter v1.0.0');
    expect(existsSync(path.join(work, 'acme', '.starter-kit.json'))).toBe(true);
  });

  it('exits with 2 and a hint on a usage error', async () => {
    const failure = await exec(process.execPath, [cli, '--profile', 'tiny'], {
      env,
    }).catch((error: unknown) => error as { code: number; stderr: string });
    expect(failure).toMatchObject({ code: 2 });
    expect((failure as { stderr: string }).stderr).toContain(
      'Unknown --profile "tiny"',
    );
  });
});
