import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable, Writable } from 'node:stream';

import { helpText, parseCliArgs } from './args.ts';
import type { CliArgs } from './args.ts';
import { checkDestination } from './destination.ts';
import { CliError } from './errors.ts';
import { generate } from './generate.ts';
import { checkGitIdentity } from './git.ts';
import {
  hasConfigChoices,
  parseSetting,
  readConfigFile,
} from './init-config.ts';
import { createReporter } from './output.ts';
import { run } from './process.ts';
import { createPrompter } from './prompt.ts';
import {
  displayLocation,
  isStableReleaseTag,
  parseSource,
  resolveLatestRelease,
  validateRef,
} from './source.ts';
import type { StarterSource } from './source.ts';
import { defaultSource, findStarter, STARTERS } from './starters.ts';
import type { StarterDefinition } from './starters.ts';

export interface Io {
  argv: readonly string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  stdin: Readable;
  stdout: Writable;
  stderr: Writable;
  /** Both standard input and output are terminals. */
  interactive: boolean;
  color: boolean;
  nodeVersion: string;
  interrupted: () => boolean;
}

const MINIMUM_NODE = [26, 15] as const;

export function checkNodeVersion(version: string): void {
  const [major = 0, minor = 0] = version.split('.').map(Number);
  if (major !== MINIMUM_NODE[0] || minor < MINIMUM_NODE[1]) {
    throw new CliError(
      `Node.js >=${MINIMUM_NODE.join('.')}.0 <27 is required (found ${version}).`,
      {
        hint:
          'The starters target the Node.js 26 line. With nvm: "nvm install 26 && nvm use 26"; ' +
          'with fnm: "fnm use --install-if-missing 26"; with Volta: "volta install node@26". ' +
          'Then run create-tamson-app again. Check the generated project’s package.json for its engine range.',
      },
    );
  }
}

async function readVersion(): Promise<string> {
  const pkg = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { version: string };
  return pkg.version;
}

async function checkTools(env: NodeJS.ProcessEnv): Promise<void> {
  for (const tool of ['git', 'npm', 'tar']) {
    await run(tool, ['--version'], { env });
  }
}

const usage = (message: string) =>
  new CliError(message, {
    hint: 'Run "create-tamson-app --help" for usage.',
    usage: true,
  });

function describeInputs(args: CliArgs, useConfig: boolean): string {
  if (!useConfig) return 'asked by the starter';
  const parts: string[] = [];
  if (args.config) parts.push(args.config);
  if (args.set.length > 0) parts.push(`${args.set.length} --set value(s)`);
  if (args.profile) parts.push(`${args.profile} profile`);
  else if (args.modules)
    parts.push(`modules: ${args.modules.join(', ') || 'none'}`);
  else parts.push('modules from the config, or the full profile');
  return parts.join('; ');
}

export async function main(io: Io): Promise<number> {
  let reporter = createReporter(io.stdout, io.stderr, io.color);
  try {
    const args = parseCliArgs(io.argv);
    const plain =
      args.plain === true ||
      io.env.TAMSON_PLAIN === '1' ||
      io.env.TERM === 'dumb';
    reporter = createReporter(io.stdout, io.stderr, io.color && !plain);
    const version = await readVersion();
    if (args.help) {
      io.stdout.write(helpText(version));
      return 0;
    }
    if (args.version) {
      io.stdout.write(`${version}\n`);
      return 0;
    }

    checkNodeVersion(io.nodeVersion);
    reporter.welcome();
    const interactive = io.interactive && !args.yes;
    const choices = {
      configFile: args.config,
      set: args.set,
      profile: args.profile,
      modules: args.modules,
    };
    // Without a terminal, the starter cannot ask, so its inputs come from options.
    const useConfig = hasConfigChoices(choices) || !interactive;
    for (const setting of args.set) parseSetting(setting);
    const base = args.config
      ? await readConfigFile(path.resolve(io.cwd, args.config))
      : {};
    if (args.ref) validateRef(args.ref);

    let starter: StarterDefinition | undefined;
    let directory = args.directory;
    if (args.starter) {
      starter = findStarter(args.starter);
      if (!starter) {
        throw usage(
          `Unknown starter "${args.starter}"; use ${STARTERS.map((s) => s.id).join(', ')}.`,
        );
      }
    }
    if (interactive && (!starter || !directory)) {
      const prompter = createPrompter(io.stdin, io.stdout, plain);
      try {
        starter ??= await prompter.choose(
          'What do you want to create?',
          STARTERS.map((entry) => ({
            label: entry.title,
            description: entry.summary,
            value: entry,
          })),
        );
        directory ??= await prompter.text(
          'Project folder name (created in the current directory)',
          `my-${starter.id}-app`,
        );
      } finally {
        prompter.close();
      }
    }
    if (!starter)
      throw usage('--starter is required when the command cannot prompt.');
    if (!directory)
      throw usage(
        'A project directory is required when the command cannot prompt.',
      );

    const target = await checkDestination(path.resolve(io.cwd, directory));
    // Git must not wait for a password nobody can type.
    const env = {
      ...io.env,
      ...(interactive ? {} : { GIT_TERMINAL_PROMPT: '0' }),
      ...(plain ? { TAMSON_PLAIN: '1', NO_COLOR: '1' } : {}),
      ...(args.verbose ? { TAMSON_VERBOSE: '1' } : {}),
    };
    await checkTools(env);
    await checkGitIdentity(env);
    const source: StarterSource = args.source
      ? await parseSource(args.source, io.cwd)
      : { kind: 'remote', location: defaultSource(starter) };
    const ref = args.ref ?? (await resolveLatestRelease(source, env));

    reporter.line(starter.title);
    if (env.TAMSON_VERBOSE === '1') {
      reporter.detail('Version', `create-tamson-app ${version} / ${ref}`);
      reporter.detail('Source', displayLocation(source));
      reporter.detail('Directory', target);
      reporter.detail('Inputs', describeInputs(args, useConfig));
    }
    if (args.dryRun)
      reporter.detail(
        'Dry run',
        'validates in a temporary copy; creates nothing',
      );
    if (!isStableReleaseTag(ref)) {
      reporter.warn(
        `"${ref}" is not a release tag; the first commit records the exact commit.`,
      );
    }

    const result = await generate(
      {
        starter,
        source,
        ref,
        directory: target,
        config: useConfig ? { base, choices } : undefined,
        dryRun: args.dryRun,
        keepOnFailure: args.keepOnFailure,
        cliVersion: version,
      },
      { env, reporter, interrupted: io.interrupted },
    );

    if (args.dryRun) {
      reporter.success(
        `Dry run passed: ${starter.repository} ${ref} accepts these inputs.`,
      );
      reporter.line('Nothing was created.');
      return 0;
    }
    const shown = path.relative(io.cwd, target) || '.';
    reporter.success(
      result.summary?.title ??
        `Created ${shown} from ${starter.repository} ${ref}`,
    );
    if (result.projectCommit && env.TAMSON_VERBOSE === '1') {
      reporter.detail(
        'Commits',
        'the starter source, then its initialization (git log)',
      );
    }
    const steps =
      result.summary?.steps ??
      '  See the generated README.md for startup commands.';
    let cd = '';
    if (shown !== '.') {
      const safe = /^(?!-)[-\w./]+$/.test(shown)
        ? shown
        : `-- '${shown.replaceAll("'", "'\\''")}'`;
      cd = '  cd ' + safe + '\n';
    }
    const heading = /^Next steps$/m;
    reporter.line(
      heading.test(steps)
        ? steps.replace(heading, () =>
            cd ? 'Next steps\n' + cd.trimEnd() : 'Next steps',
          )
        : 'Next steps\n' + cd + steps,
    );
    return 0;
  } catch (error) {
    if (
      io.interrupted() ||
      (error instanceof Error && error.name === 'AbortError')
    ) {
      reporter.error(new CliError('Cancelled.'));
      return 130;
    }
    reporter.error(error);
    return error instanceof CliError && error.usage ? 2 : 1;
  }
}
