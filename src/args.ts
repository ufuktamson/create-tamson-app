import { parseArgs } from 'node:util';

import { CliError } from './errors.ts';
import type { Profile } from './init-config.ts';
import { DEFAULT_SOURCE_BASE, STARTERS } from './starters.ts';

export interface CliArgs {
  directory: string | undefined;
  starter: string | undefined;
  ref: string | undefined;
  source: string | undefined;
  config: string | undefined;
  set: string[];
  profile: Profile | undefined;
  modules: string[] | undefined;
  yes: boolean;
  dryRun: boolean;
  verbose: boolean | undefined;
  plain: boolean | undefined;
  keepOnFailure: boolean;
  help: boolean;
  version: boolean;
}

const options = {
  starter: { type: 'string', short: 's' },
  ref: { type: 'string', short: 'r' },
  source: { type: 'string' },
  config: { type: 'string', short: 'c' },
  set: { type: 'string', multiple: true },
  profile: { type: 'string' },
  modules: { type: 'string' },
  yes: { type: 'boolean', short: 'y' },
  'dry-run': { type: 'boolean' },
  verbose: { type: 'boolean' },
  plain: { type: 'boolean' },
  'keep-on-failure': { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const;

const usageError = (message: string) =>
  new CliError(message, {
    hint: 'Run "create-tamson-app --help" for usage.',
    usage: true,
  });

export function parseCliArgs(argv: readonly string[]): CliArgs {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      options,
      allowPositionals: true,
      strict: true,
    });
  } catch (error) {
    // Node's message continues with advice about '--' that does not apply here.
    throw usageError(
      (error as Error).message.replace(/\. To specify .*$/s, '.'),
    );
  }
  const { values, positionals } = parsed;
  if (positionals.length > 1) {
    throw usageError(
      `Expected one project directory, got: ${positionals.join(' ')}`,
    );
  }
  const { profile, modules } = values;
  if (
    profile !== undefined &&
    profile !== 'recommended' &&
    profile !== 'full' &&
    profile !== 'minimal'
  ) {
    throw usageError(
      `Unknown --profile "${profile}"; use recommended, full or minimal.`,
    );
  }
  if (profile !== undefined && modules !== undefined) {
    throw usageError('Use either --profile or --modules, not both.');
  }
  return {
    directory: positionals[0],
    starter: values.starter,
    ref: values.ref,
    source: values.source,
    config: values.config,
    set: values.set ?? [],
    profile,
    modules:
      modules === undefined
        ? undefined
        : modules
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean),
    yes: values.yes ?? false,
    dryRun: values['dry-run'] ?? false,
    verbose: values.verbose,
    plain: values.plain,
    keepOnFailure: values['keep-on-failure'] ?? false,
    help: values.help ?? false,
    version: values.version ?? false,
  };
}

export function helpText(version: string): string {
  const starters = STARTERS.map(
    (starter) => `  ${starter.id.padEnd(14)} ${starter.summary}`,
  );
  return `create-tamson-app ${version}

Creates a project from a versioned Tamson starter and initializes it with the starter's own
initializer (npm run init): identity, optional modules, dependencies and quality gates.

Usage
  create-tamson-app [directory] [options]

Starters
${starters.join('\n')}

Options
  -s, --starter <id>       Starter to use (one of the ids above)
  -r, --ref <ref>          Starter version: a release tag; default: the latest vMAJOR.MINOR.PATCH
                           tag. A branch or commit is accepted when chosen explicitly
      --source <location>  Starter repository: a path to a local clone or a Git URL
                           (default: ${DEFAULT_SOURCE_BASE}/<starter repository>.git)
  -c, --config <file>      Initialization inputs as JSON, in the starter's --config format
      --set <key=value>    One initialization input; repeatable; a value starting with [ or {
                           is JSON
      --profile <name>     recommended (the starter's suggested modules), full (every
                           optional module) or minimal (none)
      --modules <list>     Comma-separated optional modules to keep ("" keeps none)
  -y, --yes                Never prompt; inputs come from the options above
      --dry-run            Validate the inputs against the starter in a temporary copy;
                           nothing is created
      --keep-on-failure    Keep the incomplete project directory after a failure
      --verbose            Show source details and initializer diagnostics
      --plain              Use numbered menus and unstyled output
  -h, --help               Show this help
  -v, --version            Show the version

Without --config, --set, --profile or --modules, an interactive run lets the starter ask for
its inputs. Any of them makes initialization non-interactive; packageName defaults to the
directory name and, without a module choice, every optional module is kept.

Examples
  create-tamson-app
  create-tamson-app acme-api --starter nestjs --config acme-api.json --yes
  create-tamson-app acme-portal -s nextjs -r v1.0.0 -c portal.json --profile minimal --yes
  create-tamson-app acme-field -s react-native --source ../react-native-starter --ref main
`;
}
