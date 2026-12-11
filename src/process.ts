import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';

import { CliError } from './errors.ts';

export interface RunOptions {
  cwd?: string;
  env: NodeJS.ProcessEnv;
}

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

const missingTool = (command: string) =>
  new CliError(`${command} was not found on PATH.`, {
    hint: `Install ${command} and run the command again.`,
  });

const isMissing = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** Runs a command without a shell and captures its output. Never rejects on a non-zero exit. */
export function run(
  command: string,
  args: string[],
  options: RunOptions,
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout
      .setEncoding('utf8')
      .on('data', (chunk: string) => (stdout += chunk));
    child.stderr
      .setEncoding('utf8')
      .on('data', (chunk: string) => (stderr += chunk));
    child.on('error', (error) => {
      reject(isMissing(error) ? missingTool(command) : error);
    });
    child.on('close', (code, signal) => {
      resolve({ code: code ?? (signal ? 128 : 1), stdout, stderr });
    });
  });
}

/** Runs a command that shares this terminal (output and prompts) and resolves its exit code. */
export function runAttached(
  command: string,
  args: string[],
  options: RunOptions,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: 'inherit',
    });
    child.on('error', (error) => {
      reject(isMissing(error) ? missingTool(command) : error);
    });
    child.on('close', (code, signal) => {
      resolve(code ?? (signal ? 128 : 1));
    });
  });
}

/** Streams `from`'s standard output into `to` (for example `git archive | tar -x`). */
export function pipeCommands(
  from: { command: string; args: string[]; cwd?: string },
  to: { command: string; args: string[]; cwd?: string },
  env: NodeJS.ProcessEnv,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const producer = spawn(from.command, from.args, {
      cwd: from.cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const consumer = spawn(to.command, to.args, {
      cwd: to.cwd,
      env,
      stdio: ['pipe', 'ignore', 'pipe'],
    });
    producer.stdout.pipe(consumer.stdin);
    let errors = '';
    producer.stderr
      .setEncoding('utf8')
      .on('data', (chunk: string) => (errors += chunk));
    consumer.stderr
      .setEncoding('utf8')
      .on('data', (chunk: string) => (errors += chunk));
    // A consumer that exits early closes its input; the producer's exit code reports that.
    consumer.stdin.on('error', () => undefined);
    let pending = 2;
    let failure: Error | undefined;
    const settle = (command: string, code: number | null) => {
      if (code !== 0 && !failure) {
        failure = new Error(
          `${command} exited with ${String(code)}: ${errors.trim()}`,
        );
      }
      pending -= 1;
      if (pending === 0) {
        if (failure) reject(failure);
        else resolve();
      }
    };
    const watch = (child: ChildProcess, command: string) => {
      child.on('error', (error) => {
        failure ??= isMissing(error) ? missingTool(command) : error;
      });
      child.on('close', (code: number | null) => {
        settle(command, code);
      });
    };
    watch(producer, from.command);
    watch(consumer, to.command);
  });
}
