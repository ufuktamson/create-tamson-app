import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { CliError } from './errors.ts';

/**
 * Inputs for the starter's own `npm run init -- --config <file>`. The CLI never interprets
 * starter-specific keys: the starter validates every value and reports what is missing.
 * Only the common inputs of engineering-standards' project-initialization.md are touched here.
 */
export type InitConfig = Record<string, unknown>;

export type Profile = 'recommended' | 'full' | 'minimal';

export interface ConfigChoices {
  configFile: string | undefined;
  set: readonly string[];
  profile: Profile | undefined;
  modules: readonly string[] | undefined;
}

const KEY = /^[A-Za-z][A-Za-z0-9]*$/;

export function hasConfigChoices(choices: ConfigChoices): boolean {
  return (
    choices.configFile !== undefined ||
    choices.set.length > 0 ||
    choices.profile !== undefined ||
    choices.modules !== undefined
  );
}

/** `key=value`; a value starting with `[` or `{` is JSON, anything else a string. */
export function parseSetting(setting: string): [string, unknown] {
  const separator = setting.indexOf('=');
  const key = separator === -1 ? setting : setting.slice(0, separator);
  if (separator === -1 || !KEY.test(key)) {
    throw new CliError(`Invalid --set "${setting}".`, {
      hint: 'Use --set key=value, for example --set displayName="Acme Portal".',
      usage: true,
    });
  }
  const value = setting.slice(separator + 1);
  if (!/^[[{]/.test(value)) return [key, value];
  try {
    return [key, JSON.parse(value) as unknown];
  } catch {
    throw new CliError(`--set ${key}: the value is not valid JSON.`, {
      hint: `Quote it for your shell, for example --set '${key}=["en"]'.`,
      usage: true,
    });
  }
}

export async function readConfigFile(file: string): Promise<InitConfig> {
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    throw new CliError(`Cannot read the config file ${file}.`, { usage: true });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new CliError(
      `${file} is not valid JSON: ${(error as Error).message}`,
      { usage: true },
    );
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new CliError(
      `${file} must contain a JSON object of initialization inputs.`,
      {
        usage: true,
      },
    );
  }
  return parsed as InitConfig;
}

/**
 * Merges, in increasing precedence: the config file, --set values, then --profile or --modules.
 * `packageName` defaults to the project directory's name. Without a module choice the starter's
 * full profile (every optional module) is kept.
 */
export function buildInitConfig(
  base: InitConfig,
  choices: Omit<ConfigChoices, 'configFile'>,
  context: {
    directoryName: string;
    availableModules: readonly string[];
    recommendedModules?: readonly string[] | undefined;
  },
): InitConfig {
  const config: InitConfig = { ...base };
  for (const setting of choices.set) {
    const [key, value] = parseSetting(setting);
    config[key] = value;
  }
  if (choices.modules !== undefined) config.modules = [...choices.modules];
  else if (choices.profile === 'minimal') config.modules = [];
  else if (choices.profile === 'recommended') {
    if (!context.recommendedModules) {
      throw new CliError(
        'This starter version has no recommended profile (no module is marked "recommended").',
        { hint: 'Use --profile full or minimal, or choose with --modules.' },
      );
    }
    config.modules = [...context.recommendedModules];
  } else if (choices.profile === 'full' || config.modules === undefined) {
    config.modules = [...context.availableModules];
  }
  config.packageName ??= context.directoryName;
  return config;
}

/** Writes the config outside the project, so the starter still sees a clean working tree. */
export async function writeTemporaryConfig(
  config: InitConfig,
): Promise<{ file: string; dispose: () => Promise<void> }> {
  const directory = await mkdtemp(
    path.join(tmpdir(), 'create-tamson-app-config-'),
  );
  const file = path.join(directory, 'init.json');
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`, {
    mode: 0o600,
  });
  return {
    file,
    dispose: () => rm(directory, { recursive: true, force: true }),
  };
}
