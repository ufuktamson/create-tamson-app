import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  buildInitConfig,
  hasConfigChoices,
  parseSetting,
  readConfigFile,
  writeTemporaryConfig,
} from '../src/init-config.ts';
import { makeTempDir, removeDir } from './support/fixture.ts';

const context = {
  directoryName: 'acme-api',
  availableModules: ['users', 'auth'],
};
const none = { set: [], profile: undefined, modules: undefined };

describe('parseSetting', () => {
  it('keeps plain values as strings and parses JSON arrays and objects', () => {
    expect(parseSetting('displayName=Açık Portal')).toEqual([
      'displayName',
      'Açık Portal',
    ]);
    expect(parseSetting('siteUrl=https://a.example/?x=1')).toEqual([
      'siteUrl',
      'https://a.example/?x=1',
    ]);
    expect(parseSetting('locales=["en"]')).toEqual(['locales', ['en']]);
    expect(parseSetting('empty=')).toEqual(['empty', '']);
  });

  it('rejects missing keys, invalid keys and invalid JSON', () => {
    expect(() => parseSetting('displayName')).toThrow(
      'Invalid --set "displayName".',
    );
    expect(() => parseSetting('=value')).toThrow('Invalid --set');
    expect(() => parseSetting('__proto__=x')).toThrow('Invalid --set');
    expect(() => parseSetting('locales=[en]')).toThrow(
      'the value is not valid JSON',
    );
  });
});

describe('buildInitConfig', () => {
  it('keeps the full profile and the directory name by default', () => {
    expect(buildInitConfig({}, none, context)).toEqual({
      packageName: 'acme-api',
      modules: ['users', 'auth'],
    });
  });

  it('keeps the modules and package name a config file chose', () => {
    expect(
      buildInitConfig(
        { packageName: 'acme', modules: ['users'] },
        none,
        context,
      ),
    ).toEqual({ packageName: 'acme', modules: ['users'] });
  });

  it('applies --set over the file, then --profile or --modules over both', () => {
    const base = { displayName: 'From file', modules: ['users'] };
    expect(
      buildInitConfig(
        base,
        {
          set: ['displayName=From flag'],
          profile: 'minimal',
          modules: undefined,
        },
        context,
      ),
    ).toMatchObject({ displayName: 'From flag', modules: [] });
    expect(
      buildInitConfig(
        base,
        { set: [], profile: 'full', modules: undefined },
        context,
      ).modules,
    ).toEqual(['users', 'auth']);
    expect(
      buildInitConfig(
        base,
        { set: [], profile: undefined, modules: ['auth'] },
        context,
      ).modules,
    ).toEqual(['auth']);
  });

  it('keeps the recommended modules, and explains a starter without them', () => {
    const recommended = {
      set: [],
      profile: 'recommended' as const,
      modules: undefined,
    };
    expect(
      buildInitConfig({}, recommended, {
        ...context,
        recommendedModules: ['users'],
      }).modules,
    ).toEqual(['users']);
    expect(() => buildInitConfig({}, recommended, context)).toThrow(
      'This starter version has no recommended profile',
    );
  });

  it('detects whether any non-interactive choice was made', () => {
    expect(hasConfigChoices({ configFile: undefined, ...none })).toBe(false);
    expect(hasConfigChoices({ configFile: 'a.json', ...none })).toBe(true);
    expect(
      hasConfigChoices({ configFile: undefined, ...none, modules: [] }),
    ).toBe(true);
    expect(
      hasConfigChoices({ configFile: undefined, ...none, set: ['a=b'] }),
    ).toBe(true);
    expect(
      hasConfigChoices({ configFile: undefined, ...none, profile: 'full' }),
    ).toBe(true);
  });
});

describe('config files', () => {
  let root: string;
  beforeEach(() => {
    root = makeTempDir();
  });
  afterEach(() => {
    removeDir(root);
  });

  it('reads a JSON object and rejects anything else', async () => {
    const file = path.join(root, 'init.json');
    writeFileSync(file, '{"displayName":"Acme"}');
    expect(await readConfigFile(file)).toEqual({ displayName: 'Acme' });
    writeFileSync(file, '["not", "an", "object"]');
    await expect(readConfigFile(file)).rejects.toThrow(
      'must contain a JSON object',
    );
    writeFileSync(file, '{ broken');
    await expect(readConfigFile(file)).rejects.toThrow('is not valid JSON');
    await expect(
      readConfigFile(path.join(root, 'missing.json')),
    ).rejects.toThrow('Cannot read the config file');
  });

  it('writes the merged config privately and removes it on dispose', async () => {
    const temporary = await writeTemporaryConfig({ packageName: 'acme' });
    expect(JSON.parse(readFileSync(temporary.file, 'utf8'))).toEqual({
      packageName: 'acme',
    });
    expect(statSync(temporary.file).mode & 0o777).toBe(0o600);
    await temporary.dispose();
    expect(() => statSync(path.dirname(temporary.file))).toThrow();
  });
});
