# AGENTS.md — create-tamson-app

Primary contract for AI agents and humans in this repository. `CLAUDE.md` imports it.

- **Purpose:** a TypeScript CLI (Node.js 26, no runtime dependencies) that creates a project from a versioned Tamson starter and runs that starter's own `npm run init`.
- **Follows:** engineering-standards `2026-12-baseline`, especially ADR-0011 (each starter owns its initialization).
- **Architecture:** [docs/architecture.md](docs/architecture.md). **Decisions:** [docs/adr/](docs/adr/README.md).

## Read first

`AGENTS.md` → `README.md` → `docs/architecture.md` → `package.json` scripts → the module you change and its tests. Never scan `node_modules/`, `dist/` or `coverage/`.

## Commands

| Command            | Verifies                                                                         | Requires                       |
| ------------------ | -------------------------------------------------------------------------------- | ------------------------------ |
| `npm ci`           | Clean install from the lockfile                                                  | Node 26.15+ (`.nvmrc`), npm 11 |
| `npm run validate` | Format, lint (zero warnings), typecheck, Knip, build, Vitest with coverage (80%) | Git and `tar` on `PATH`        |
| `npm run dev`      | Runs the CLI from source                                                         | Nothing else                   |

## Rules

- **No starter-specific logic.** The CLI never edits project files, never interprets starter-specific inputs and never duplicates an initializer step. If a starter needs something, change that starter's `scripts/init-project.mjs`. The CLI only reads the shared manifest format (`starter.modules.json` `starter` and `modules` keys) and the `init` script's `--config`, `--yes` and `--dry-run` interface.
- **A new starter is a registry entry** in `src/starters.ts` (the Phase 8 full-stack starter included), not a code path.
- **Never touch what the user owns.** Write only inside a directory this run created, or an empty directory the user named. Clean up only those. Never run `git reset`, `git clean` or `git checkout` on user files.
- **Credentials:** Git handles access with the user's own configuration. Never read, accept, store, print or record tokens. URLs are shown and recorded with credentials removed, and local paths are never recorded in commits.
- **Processes** run without a shell (`spawn` with argument arrays). Option-like values are rejected or placed after `--end-of-options`.
- **Output** goes through the reporter (`src/output.ts`), and environment variables through `main`'s `io`. ESLint enforces both.
- Zero runtime dependencies: Node.js built-ins only.

## Tests

Cover the success and main failure paths; bug fixes get a failing-first test. Tests use real Git, npm and file systems. The only stand-in is the fixture starter in `test/support/fixture.ts`, whose `npm run init` records what it received. Changes to the hand-off to real starters are verified by generating real projects ([docs/verification.md](docs/verification.md)). No snapshot-only tests, no committed `.only`, no `.skip` without an issue link. Coverage thresholds (80% lines and branches) are not lowered. Report the commands you ran and their real results.

## Dependencies

Dev dependencies only, on the versions the starters use. Never `--force` or `--legacy-peer-deps`; stable releases only. Record each direct dependency in [docs/dependencies.md](docs/dependencies.md).

## Boundaries

- Local checkpoint commits only when the task asks for them. Never push, tag, publish (releases follow [docs/release.md](docs/release.md)), create remotes, install global tools or run destructive Git commands.
- Stop and ask before: adding a runtime dependency; changing how sources are fetched or credentials are handled; changing what is removed on failure; weakening any test, lint rule, type check or threshold; retrying a gate that failed twice.

## Definition of Done

`npm run validate` passes; for changes to fetching, initialization hand-off or cleanup, at least one real starter generation was run and recorded; docs are updated in the same change; the commit message is a Conventional Commit; evidence is reported.
