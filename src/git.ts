import { CliError } from './errors.ts';
import { run } from './process.ts';

/** The line of Git's error output that says what went wrong. */
export function gitErrorSummary(stderr: string): string {
  const lines = stderr.trim().split('\n');
  const reason = lines.find((line) => /^(?:fatal|error): /.test(line));
  return (reason ?? lines.at(-1) ?? '').replace(/^(?:fatal|error): /, '');
}

const failed = (action: string, stderr: string) =>
  new CliError(`git ${action} failed: ${gitErrorSummary(stderr)}`);

/** The starter initializer needs a commit, so Git must know who the author is. */
export async function checkGitIdentity(env: NodeJS.ProcessEnv): Promise<void> {
  for (const variable of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) {
    const result = await run('git', ['var', variable], { env });
    if (result.code !== 0) {
      throw new CliError('Git does not know your name and email address.', {
        hint:
          'Set them once, then run the command again:\n' +
          '  git config --global user.name "Your Name"\n' +
          '  git config --global user.email "you@example.com"',
      });
    }
  }
}

export async function initRepository(
  directory: string,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  const result = await run('git', ['init', '--quiet'], { cwd: directory, env });
  if (result.code !== 0) throw failed('init', result.stderr);
}

/**
 * Commits every non-ignored file. Hooks are skipped: they belong to the new project, whose
 * dependencies are not installed yet when the first commit is made.
 */
export async function commitAll(
  directory: string,
  message: string,
  env: NodeJS.ProcessEnv,
): Promise<string> {
  const added = await run('git', ['add', '--all'], { cwd: directory, env });
  if (added.code !== 0) throw failed('add', added.stderr);
  const committed = await run(
    'git',
    ['commit', '--quiet', '--no-verify', '--message', message],
    {
      cwd: directory,
      env,
    },
  );
  if (committed.code !== 0) throw failed('commit', committed.stderr);
  const head = await run('git', ['rev-parse', 'HEAD'], { cwd: directory, env });
  return head.stdout.trim();
}
