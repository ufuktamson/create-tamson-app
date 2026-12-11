import { describe, expect, it } from 'vitest';

import { helpText, parseCliArgs } from '../src/args.ts';
import { CliError } from '../src/errors.ts';

describe('parseCliArgs', () => {
  it('reads the directory and every option', () => {
    const args = parseCliArgs([
      'acme-api',
      '-s',
      'nestjs',
      '-r',
      'v1.2.0',
      '--source',
      '../nestjs-starter',
      '-c',
      'init.json',
      '--set',
      'displayName=Acme',
      '--set',
      'databaseName=acme',
      '--modules',
      'users, auth',
      '-y',
      '--dry-run',
      '--keep-on-failure',
    ]);
    expect(args).toEqual({
      directory: 'acme-api',
      starter: 'nestjs',
      ref: 'v1.2.0',
      source: '../nestjs-starter',
      config: 'init.json',
      set: ['displayName=Acme', 'databaseName=acme'],
      profile: undefined,
      modules: ['users', 'auth'],
      yes: true,
      dryRun: true,
      keepOnFailure: true,
      help: false,
      version: false,
    });
  });

  it('treats an empty --modules as keeping no module', () => {
    expect(parseCliArgs(['--modules', '']).modules).toEqual([]);
  });

  it('defaults to an interactive run without choices', () => {
    expect(parseCliArgs([])).toMatchObject({
      directory: undefined,
      set: [],
      modules: undefined,
      yes: false,
    });
  });

  it.each([
    [['--bogus'], "Unknown option '--bogus'."],
    [['a', 'b'], 'Expected one project directory, got: a b'],
    [
      ['--profile', 'tiny'],
      'Unknown --profile "tiny"; use recommended, full or minimal.',
    ],
    [
      ['--profile', 'full', '--modules', 'auth'],
      'Use either --profile or --modules, not both.',
    ],
  ])('rejects %j as a usage error', (argv, message) => {
    try {
      parseCliArgs(argv);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(CliError);
      expect((error as CliError).message).toBe(message);
      expect((error as CliError).usage).toBe(true);
    }
  });
});

describe('helpText', () => {
  it('lists every starter and the version', () => {
    const text = helpText('9.9.9');
    expect(text).toContain('create-tamson-app 9.9.9');
    for (const id of ['react-native', 'nextjs', 'nestjs', 'fullstack']) {
      expect(text).toContain(`  ${id} `);
    }
  });
});
