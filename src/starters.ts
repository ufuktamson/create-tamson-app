/**
 * The starters this CLI can generate. Each entry names a repository whose own
 * `npm run init` owns every project-specific change (engineering-standards ADR-0011), so adding
 * a starter, such as the full-stack starter, means adding an entry here, not code.
 */
export interface StarterDefinition {
  /** Short name used with --starter. */
  readonly id: string;
  /** Repository name; also the `starter` value in its starter.modules.json. */
  readonly repository: string;
  /** Menu label, in plain words. */
  readonly title: string;
  readonly summary: string;
}

export const STARTERS: readonly StarterDefinition[] = [
  {
    id: 'react-native',
    repository: 'react-native-starter',
    title: 'Mobile app (React Native)',
    summary: 'An iOS and Android app built with Expo and React Native.',
  },
  {
    id: 'nextjs',
    repository: 'nextjs-starter',
    title: 'Web app (Next.js)',
    summary:
      'A website or web app with the Next.js App Router, ready to self-host.',
  },
  {
    id: 'nestjs',
    repository: 'nestjs-starter',
    title: 'API (NestJS)',
    summary:
      'A REST API on PostgreSQL that the web and mobile apps can sign in to.',
  },
  {
    id: 'fullstack',
    repository: 'fullstack-starter',
    title: 'Full stack (API, web app and mobile app)',
    summary:
      'All three in one repository, sharing sign-in, with ports, secrets and API addresses set up.',
  },
];

/** Where releases are fetched from unless --source names another location. */
export const DEFAULT_SOURCE_BASE = 'https://github.com/ufuktamson';

export function findStarter(name: string): StarterDefinition | undefined {
  return STARTERS.find(
    (starter) => starter.id === name || starter.repository === name,
  );
}

export function defaultSource(starter: StarterDefinition): string {
  return `${DEFAULT_SOURCE_BASE}/${starter.repository}.git`;
}
