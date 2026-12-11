import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CliError } from '../src/errors.ts';
import { createReporter } from '../src/output.ts';
import { pipeCommands, run, runAttached } from '../src/process.ts';
import { createPrompter } from '../src/prompt.ts';
import { readStarterModules } from '../src/starter-manifest.ts';
import { findStarter, STARTERS } from '../src/starters.ts';
import { makeTempDir, removeDir } from './support/fixture.ts';

describe('processes', () => {
  let root: string;
  beforeEach(() => {
    root = makeTempDir();
  });
  afterEach(() => {
    removeDir(root);
  });

  it('turns a missing executable into an actionable error', async () => {
    await expect(
      run('cta-no-such-tool', [], { env: process.env }),
    ).rejects.toThrow('cta-no-such-tool was not found on PATH.');
    await expect(
      runAttached('cta-no-such-tool', [], { env: process.env }),
    ).rejects.toThrow(CliError);
    await expect(
      pipeCommands(
        { command: 'cta-no-such-tool', args: [] },
        { command: 'cat', args: [] },
        process.env,
      ),
    ).rejects.toThrow('cta-no-such-tool was not found on PATH.');
  });

  it('reports exit codes and pipes output between commands', async () => {
    const failed = await run(process.execPath, ['-e', 'process.exit(3)'], {
      env: process.env,
    });
    expect(failed.code).toBe(3);
    expect(
      await runAttached(process.execPath, ['-e', ''], { env: process.env }),
    ).toBe(0);
    const target = path.join(root, 'out.txt');
    await pipeCommands(
      {
        command: process.execPath,
        args: ['-e', 'process.stdout.write("piped")'],
      },
      {
        command: process.execPath,
        args: [
          '-e',
          `process.stdin.pipe(require('fs').createWriteStream(${JSON.stringify(target)}))`,
        ],
      },
      process.env,
    );
    expect(readFileSync(target, 'utf8')).toBe('piped');
  });

  it('fails a pipe when either side fails', async () => {
    await expect(
      pipeCommands(
        {
          command: process.execPath,
          args: ['-e', 'console.error("boom"); process.exit(2)'],
        },
        { command: 'cat', args: [] },
        process.env,
      ),
    ).rejects.toThrow(/exited with 2: boom/);
  });
});

describe('reporter', () => {
  const capture = (color: boolean) => {
    let out = '';
    let err = '';
    const reporter = createReporter(
      { write: (text: string) => (out += text) },
      { write: (text: string) => (err += text) },
      color,
    );
    return { reporter, out: () => out, err: () => err };
  };

  it('prints hints for expected errors and a stack for unexpected ones', () => {
    const { reporter, err } = capture(false);
    reporter.error(new CliError('Expected.', { hint: 'line one\nline two' }));
    reporter.error(new Error('Unexpected.'));
    reporter.error('plain');
    expect(err()).toContain('✖ Expected.\n  line one\n  line two\n');
    expect(err()).toMatch(/✖ Unexpected\.\nError: Unexpected\.\n\s+at /);
    expect(err()).toContain('✖ plain');
  });

  it('colors only when asked', () => {
    const plain = capture(false);
    plain.reporter.step(1, 4, 'Fetching');
    expect(plain.out()).toBe('\n[1/4] Fetching\n');
    const colored = capture(true);
    colored.reporter.success('Done');
    expect(colored.out()).toContain('\u001B[32m✔\u001B[0m');
  });
});

describe('prompter', () => {
  it('asks again until a valid choice or a non-empty answer is given', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    // Answer each prompt only once it is shown, as a person at a terminal does.
    const answers = ['9', 'x', '2', '', '  acme  ', ''];
    let shown = '';
    output.on('data', (chunk: Buffer) => {
      shown += chunk.toString();
      if (shown.endsWith(': ')) input.write(`${answers.shift() ?? ''}\n`);
    });
    const prompter = createPrompter(input, output);
    expect(
      await prompter.choose('Which?', [
        { label: 'first', value: 1 },
        { label: 'second', value: 2 },
      ]),
    ).toBe(2);
    expect(await prompter.text('Name')).toBe('acme');
    expect(await prompter.text('Directory', 'my-app')).toBe('my-app');
    prompter.close();
    expect(answers).toEqual([]);
    expect(shown).toContain('  1) first\n  2) second\n');
    expect(shown.match(/Choose 1-2: /g)).toHaveLength(3);
    expect(shown.match(/Name: /g)).toHaveLength(2);
    expect(shown).toContain('Directory (my-app): ');
  });
});

describe('starter registry and manifest', () => {
  let root: string;
  beforeEach(() => {
    root = makeTempDir();
  });
  afterEach(() => {
    removeDir(root);
  });

  const nest = findStarter('nestjs');

  const write = (files: Record<string, unknown>) => {
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), JSON.stringify(content));
    }
  };

  it('finds starters by id or repository name', () => {
    expect(STARTERS.map((starter) => starter.id)).toEqual([
      'react-native',
      'nextjs',
      'nestjs',
      'fullstack',
    ]);
    expect(findStarter('nextjs-starter')?.id).toBe('nextjs');
    expect(findStarter('rails')).toBeUndefined();
  });

  it('returns the optional modules of an uninitialized starter', async () => {
    write({
      'starter.modules.json': {
        starter: 'nestjs-starter',
        modules: { users: {}, auth: {} },
      },
      'package.json': { scripts: { init: 'node scripts/init-project.mjs' } },
    });
    expect(await readStarterModules(root, nest!, 'v1.0.0')).toEqual({
      names: ['users', 'auth'],
      recommended: undefined,
    });
  });

  it('returns the recommended modules when the starter marks them', async () => {
    write({
      'starter.modules.json': {
        starter: 'nestjs-starter',
        modules: {
          users: { recommended: true },
          auth: { recommended: true },
          redis: { recommended: false },
        },
      },
      'package.json': { scripts: { init: 'node scripts/init-project.mjs' } },
    });
    expect(await readStarterModules(root, nest!, 'v1.0.0')).toEqual({
      names: ['users', 'auth', 'redis'],
      recommended: ['users', 'auth'],
    });
  });

  it.each([
    [{}, 'starter.modules.json is missing.'],
    [
      {
        'starter.modules.json': { starter: 'nestjs-starter' },
        'package.json': { scripts: {} },
      },
      'package.json has no "init" script.',
    ],
    [
      {
        'starter.modules.json': { starter: 'nestjs-starter' },
        'package.json': { scripts: { init: 'x' } },
        '.starter-kit.json': { starter: 'nestjs-starter' },
      },
      'it is an already initialized project',
    ],
  ])(
    'rejects files that are not an uninitialized starter',
    async (files, message) => {
      write(files);
      await expect(readStarterModules(root, nest!, 'main')).rejects.toThrow(
        message,
      );
    },
  );
});
