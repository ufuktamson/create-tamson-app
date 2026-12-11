# Dependency ledger

Every direct dependency and why it is here. There are no runtime dependencies: the CLI uses Node.js built-ins only. Development tools use the versions the three starters already use (checked with `npm ls` in `nestjs-starter` on 2026-12-11). Renovate keeps them current (`renovate.json`). Nothing is installed with `--force` or `--legacy-peer-deps`, and no package has an install script.

## Runtime and platform

| Component       | Version                             | Notes                                                                          |
| --------------- | ----------------------------------- | ------------------------------------------------------------------------------ |
| Node.js         | 26.15.0 (`.nvmrc`), `>=26.15.0 <27` | Same line as the starters; runs the TypeScript sources directly in development |
| Git, `tar`, npm | System                              | Fetching sources, the project repository, the starter's initializer            |

## Development dependencies

| Package                                                | Version                          | Purpose                                                              |
| ------------------------------------------------------ | -------------------------------- | -------------------------------------------------------------------- |
| `typescript`                                           | 6.0.3 (`~6.0.3`)                 | Type checking and the `dist/` build (engineering-standards ADR-0004) |
| `@types/node`                                          | 26.6.12                          | Node.js types                                                        |
| `vitest`, `@vitest/coverage-v8`                        | 5.1.2                            | Tests and coverage thresholds                                        |
| `eslint`, `@eslint/js`, `typescript-eslint`, `globals` | 10.16.0, 10.0.1, 8.75.0, 17.15.0 | Linting with type information                                        |
| `eslint-config-prettier`, `prettier`                   | 10.2.0, 3.10.2                   | Formatting                                                           |
| `knip`                                                 | 6.55.0                           | Unused files, exports and dependencies                               |
