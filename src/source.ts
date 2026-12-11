import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { CliError } from './errors.ts';
import { gitErrorSummary } from './git.ts';
import { pipeCommands, run } from './process.ts';

export interface StarterSource {
  kind: 'local' | 'remote';
  /** A local directory (absolute) or a Git URL. */
  location: string;
}

const REMOTE = /^(?:https:\/\/|ssh:\/\/|file:\/\/|[\w.-]+@[\w.-]+:)/;
const STABLE_TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const SAFE_REF = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

/** Removes credentials from a URL before it is printed or recorded. */
export function displayLocation(source: StarterSource): string {
  if (source.kind === 'local') return source.location;
  try {
    const url = new URL(source.location);
    url.username = '';
    url.password = '';
    return url.toString();
  } catch {
    return source.location; // scp-like syntax (git@host:path) carries no password
  }
}

export async function parseSource(
  value: string,
  cwd: string,
): Promise<StarterSource> {
  if (value.startsWith('-')) {
    throw new CliError(`Invalid --source "${value}".`, { usage: true });
  }
  if (REMOTE.test(value)) return { kind: 'remote', location: value };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    throw new CliError(`Unsupported source URL "${value}".`, {
      hint: 'Use an https://, ssh:// or file:// Git URL, or a path to a local clone.',
      usage: true,
    });
  }
  const location = path.resolve(cwd, value);
  const info = await stat(location).catch(() => undefined);
  if (!info?.isDirectory()) {
    throw new CliError(`Source directory not found: ${location}`, {
      hint: 'Pass a path to a local clone of the starter, or a Git URL.',
      usage: true,
    });
  }
  return { kind: 'local', location };
}

export function validateRef(ref: string): void {
  if (
    !SAFE_REF.test(ref) ||
    ref.includes('..') ||
    ref.endsWith('/') ||
    ref.endsWith('.lock')
  ) {
    throw new CliError(`Invalid --ref "${ref}".`, {
      hint: 'Use a release tag (for example v1.2.0), a branch name or a commit SHA.',
      usage: true,
    });
  }
}

export function isStableReleaseTag(ref: string): boolean {
  return STABLE_TAG.test(ref);
}

/** The highest vMAJOR.MINOR.PATCH tag; prerelease and other tags are ignored. */
export function latestStableTag(tags: readonly string[]): string | undefined {
  let best: { tag: string; parts: number[] } | undefined;
  for (const tag of tags) {
    const match = STABLE_TAG.exec(tag);
    if (!match) continue;
    const parts = match.slice(1, 4).map(Number);
    if (!best || compareVersions(parts, best.parts) > 0) best = { tag, parts };
  }
  return best?.tag;
}

function compareVersions(left: number[], right: number[]): number {
  for (let index = 0; index < 3; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** Tag names from `git ls-remote --tags --refs` output. */
export function parseTags(lsRemoteOutput: string): string[] {
  return lsRemoteOutput
    .split('\n')
    .map((line) => /\trefs\/tags\/(.+)$/.exec(line)?.[1])
    .filter((tag): tag is string => tag !== undefined);
}

const accessHint = (source: StarterSource) =>
  source.kind === 'remote'
    ? `Check that "git ls-remote ${displayLocation(source)}" works with your own Git credentials ` +
      '(the starter repositories may be private), or pass --source <path to a local clone>.'
    : 'Check that the directory is a Git repository of the starter.';

export async function resolveLatestRelease(
  source: StarterSource,
  env: NodeJS.ProcessEnv,
): Promise<string> {
  const result = await run(
    'git',
    ['ls-remote', '--tags', '--refs', source.location],
    { env },
  );
  if (result.code !== 0) {
    throw new CliError(
      `Cannot read the starter repository ${displayLocation(source)}: ${gitErrorSummary(result.stderr)}`,
      { hint: accessHint(source) },
    );
  }
  const tag = latestStableTag(parseTags(result.stdout));
  if (!tag) {
    throw new CliError(
      `${displayLocation(source)} has no release tag (vMAJOR.MINOR.PATCH).`,
      {
        hint:
          'Projects are generated from tagged releases by default. Pass --ref <branch, tag or ' +
          'commit> to choose an unreleased version explicitly, for example --ref main.',
      },
    );
  }
  return tag;
}

const extract = (
  gitDir: string,
  commit: string,
  destination: string,
  env: NodeJS.ProcessEnv,
) =>
  pipeCommands(
    { command: 'git', args: ['archive', '--format=tar', commit], cwd: gitDir },
    { command: 'tar', args: ['-x', '-f', '-', '-C', destination] },
    env,
  );

/**
 * Writes the committed files of `ref` into `destination` (which must exist) and returns the
 * full commit SHA. Only committed content is used: a local clone's uncommitted changes are not.
 */
export async function fetchStarter(
  source: StarterSource,
  ref: string,
  destination: string,
  env: NodeJS.ProcessEnv,
): Promise<string> {
  const notFound = (detail: string) =>
    new CliError(
      `Cannot fetch "${ref}" from ${displayLocation(source)}: ${detail}`,
      {
        hint:
          source.kind === 'remote'
            ? `Check that the tag, branch or commit exists. ${accessHint(source)}`
            : 'Check that the tag, branch or commit exists in that clone.',
      },
    );

  if (source.kind === 'local') {
    const resolved = await run(
      'git',
      [
        'rev-parse',
        '--verify',
        '--quiet',
        '--end-of-options',
        `${ref}^{commit}`,
      ],
      { cwd: source.location, env },
    );
    if (resolved.code !== 0)
      throw notFound(gitErrorSummary(resolved.stderr) || 'unknown revision');
    const commit = resolved.stdout.trim();
    await extract(source.location, commit, destination, env);
    return commit;
  }

  const gitDir = await mkdtemp(path.join(tmpdir(), 'create-tamson-app-fetch-'));
  try {
    const init = await run('git', ['init', '--bare', '--quiet', gitDir], {
      env,
    });
    if (init.code !== 0) throw new Error(init.stderr);
    const fetched = await run(
      'git',
      [
        'fetch',
        '--depth=1',
        '--no-tags',
        '--quiet',
        '--end-of-options',
        source.location,
        ref,
      ],
      { cwd: gitDir, env },
    );
    if (fetched.code !== 0) throw notFound(gitErrorSummary(fetched.stderr));
    const resolved = await run(
      'git',
      ['rev-parse', '--verify', 'FETCH_HEAD^{commit}'],
      {
        cwd: gitDir,
        env,
      },
    );
    const commit = resolved.stdout.trim();
    await extract(gitDir, commit, destination, env);
    return commit;
  } finally {
    await rm(gitDir, { recursive: true, force: true });
  }
}
