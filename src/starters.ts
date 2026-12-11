/**
 * The starters this CLI can generate. Each entry names a repository whose own
 * `npm run init` owns every project-specific change (engineering-standards ADR-0011), so adding
 * a starter, such as the Phase 8 full-stack starter, means adding an entry here, not code.
 */
export interface StarterDefinition {
  /** Short name used with --starter. */
  readonly id: string;
  /** Repository name; also the `starter` value in its starter.modules.json. */
  readonly repository: string;
  readonly summary: string;
}

export const STARTERS: readonly StarterDefinition[] = [
  {
    id: 'react-native',
    repository: 'react-native-starter',
    summary: 'Mobile app: Expo and React Native for iOS and Android',
  },
  {
    id: 'nextjs',
    repository: 'nextjs-starter',
    summary: 'Web app: Next.js App Router, self-hosted',
  },
  {
    id: 'nestjs',
    repository: 'nestjs-starter',
    summary: 'API: NestJS on PostgreSQL and Prisma',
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
