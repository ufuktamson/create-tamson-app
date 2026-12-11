import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { prepareDestination, removeCreated } from './destination.ts';
import type { PreparedDestination } from './destination.ts';
import { CliError } from './errors.ts';
import { commitAll, initRepository } from './git.ts';
import { buildInitConfig, writeTemporaryConfig } from './init-config.ts';
import type { ConfigChoices, InitConfig } from './init-config.ts';
import type { Reporter } from './output.ts';
import { runAttached } from './process.ts';
import { displayLocation, fetchStarter } from './source.ts';
import type { StarterSource } from './source.ts';
import { readStarterModules } from './starter-manifest.ts';
import type { StarterDefinition } from './starters.ts';

export interface GenerateRequest {
  starter: StarterDefinition;
  source: StarterSource;
  ref: string;
  /** Absolute path of the project directory. */
  directory: string;
  /** Inputs for a non-interactive initializer run; undefined lets the starter prompt. */
  config:
    | { base: InitConfig; choices: Omit<ConfigChoices, 'configFile'> }
    | undefined;
  dryRun: boolean;
  keepOnFailure: boolean;
  cliVersion: string;
}

export interface GenerateContext {
  env: NodeJS.ProcessEnv;
  reporter: Reporter;
  interrupted: () => boolean;
}

export interface GenerateResult {
  /** The starter commit the project was created from. */
  starterCommit: string;
  /** The project's initialization commit; undefined for a dry run or a failed final commit. */
  projectCommit: string | undefined;
  summary?: { title: string; steps: string };
}

const MARKER = '.starter-kit.json';

/**
 * Fetches the starter at `ref`, commits it as the project's first commit, runs the starter's own
 * `npm run init` and commits the result. The initializer validates inputs, removes modules,
 * installs dependencies and runs the project's gates (engineering-standards ADR-0011); this
 * function contains no starter-specific step. On failure, everything it created is removed.
 */
export async function generate(
  request: GenerateRequest,
  context: GenerateContext,
): Promise<GenerateResult> {
  const { reporter, env } = context;
  const { starter, ref, dryRun } = request;
  const total = dryRun ? 2 : 3;
  let destination: PreparedDestination | undefined;
  let dryRunRoot: string | undefined;
  let disposeConfig: (() => Promise<void>) | undefined;
  let resultRoot: string | undefined;
  let completed = false;

  try {
    let workdir: string;
    if (dryRun) {
      dryRunRoot = await mkdtemp(
        path.join(tmpdir(), 'create-tamson-app-dry-run-'),
      );
      workdir = path.join(dryRunRoot, path.basename(request.directory));
      destination = await prepareDestination(workdir);
    } else {
      destination = await prepareDestination(request.directory);
      workdir = destination.path;
    }

    reporter.step(1, total, 'Get the starter');
    const starterCommit = await fetchStarter(request.source, ref, workdir, env);
    const modules = await readStarterModules(workdir, starter, ref);
    if (env.TAMSON_VERBOSE === '1') reporter.detail('Commit', starterCommit);

    await initRepository(workdir, env);
    const source =
      request.source.kind === 'remote'
        ? displayLocation(request.source)
        : 'a local clone';
    await commitAll(
      workdir,
      `chore: start from ${starter.repository} ${ref}\n\n` +
        `Source: ${source}\nCommit: ${starterCommit}\n` +
        `Created by create-tamson-app ${request.cliVersion}.`,
      env,
    );

    reporter.step(
      2,
      total,
      dryRun ? 'Check project settings' : 'Set up your project',
    );
    const initArgs = ['run', '--silent', 'init', '--'];
    if (request.config) {
      const config = buildInitConfig(
        request.config.base,
        request.config.choices,
        {
          directoryName: path.basename(request.directory),
          availableModules: modules.names,
          recommendedModules: modules.recommended,
        },
      );
      const kept = Array.isArray(config.modules)
        ? config.modules.map(String)
        : [];
      if (env.TAMSON_VERBOSE === '1')
        reporter.detail('Modules', kept.length > 0 ? kept.join(', ') : 'none');
      const temporary = await writeTemporaryConfig(config);
      disposeConfig = temporary.dispose;
      initArgs.push('--config', temporary.file, '--yes');
    }
    if (dryRun) initArgs.push('--dry-run');
    reporter.line();
    resultRoot = await mkdtemp(
      path.join(tmpdir(), 'create-tamson-app-result-'),
    );
    const resultFile = path.join(resultRoot, 'summary.json');
    const code = await runAttached('npm', initArgs, {
      cwd: workdir,
      env: { ...env, TAMSON_INIT_RESULT: resultFile },
    });
    if (context.interrupted()) throw new CliError('Cancelled.');
    if (code !== 0) {
      throw new CliError(
        `The starter's initializer failed (exit code ${code}).`,
        {
          hint: 'Its output above names the failing step and the cause. Fix it and run again.',
        },
      );
    }
    if (dryRun) return { starterCommit, projectCommit: undefined };
    const marker = path.join(workdir, MARKER);
    if (
      !(await access(marker).then(
        () => true,
        () => false,
      ))
    ) {
      throw new CliError(
        `The starter's initializer exited without writing ${MARKER}.`,
        {
          hint: 'Initialization did not complete. Check the initializer output above.',
        },
      );
    }
    completed = true;
    const reported = await readFile(resultFile, 'utf8').then(
      (contents) => {
        try {
          const value = JSON.parse(contents) as Partial<
            NonNullable<GenerateResult['summary']>
          > | null;
          if (
            typeof value?.title === 'string' &&
            typeof value.steps === 'string'
          )
            return { summary: { title: value.title, steps: value.steps } };
        } catch {
          // Older starters do not use this channel.
        }
        return {};
      },
      () => ({}),
    );

    reporter.step(3, total, 'Save your project');
    try {
      const projectCommit = await commitAll(
        workdir,
        `chore: initialize the project from ${starter.repository} ${ref}`,
        env,
      );
      return { starterCommit, projectCommit, ...reported };
    } catch (error) {
      reporter.warn(
        `The project is complete, but committing it failed: ${(error as Error).message}\n` +
          '  Review it with "git status" and commit it yourself.',
      );
      return { starterCommit, projectCommit: undefined, ...reported };
    }
  } catch (error) {
    if (destination && !completed && !dryRun) {
      if (request.keepOnFailure) {
        reporter.warn(
          `Kept the incomplete project at ${destination.path} (--keep-on-failure).`,
        );
      } else {
        await removeCreated(destination);
        reporter.warn(`Removed the incomplete project at ${destination.path}.`);
      }
    }
    throw error;
  } finally {
    await disposeConfig?.();
    if (resultRoot) await rm(resultRoot, { recursive: true, force: true });
    if (dryRunRoot) await rm(dryRunRoot, { recursive: true, force: true });
  }
}
