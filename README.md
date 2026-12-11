# create-tamson-app

Creates a project from a versioned Tamson starter (React Native, Next.js or NestJS) and initializes it with that starter's own initializer.

The CLI makes no project-specific changes itself. It does three things:

1. Fetches the committed files of a starter version into a new directory.
2. Records them as the project's first commit.
3. Runs the starter's `npm run init`, which validates the inputs, removes unselected modules, installs dependencies and runs the project's quality gates in a staging copy before anything is applied.

On success it commits the result. If anything fails before that, it removes everything it created. See the [architecture](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/architecture.md) and [engineering-standards ADR-0011](https://github.com/ufuktamson/engineering-standards/blob/main/docs/adr/0011-project-generation-and-initialization.md).

> **Private preview.** Use the clone instructions below. The npm package is intentionally blocked from publication until the owner authorizes a release. See the [release procedure](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/release.md).

## Requirements

- macOS or Linux.
- Node.js 26.15 or later 26.x (`.nvmrc`), npm 11, Git and `tar` on `PATH`.
- A Git author identity (`git config user.name` and `user.email`).
- Read access to the starter repository. The repositories are private for now: the CLI uses your own Git credentials and never asks for, stores or prints a token.
- The starter's own prerequisites for the generated project, as its README lists them. Initialization runs that project's `npm run validate`.

## Quick start

```sh
npm ci && npm run build
node dist/cli.js --ref main               # interactive private preview: choose a starter and directory
```

The private starters have no release tags yet. Use `--ref main` for this preview. Once stable starter tags exist, omit `--ref` to use the latest stable release.

### After the public npm release

```sh
npm create tamson-app@0.1.0
npm create tamson-app@0.1.0 -- my-app --starter nextjs
```

The first command prompts for the starter and destination. The second supplies those choices and prompts for the remaining initialization inputs.

Interactive runs use arrow-key menus. After you choose the starter and the folder, the starter asks for a name, a short description, the copyright holder (the legal owner; there is no default) and a feature profile: **Recommended**, **Full**, **Minimal** or **Custom**. Package names, slugs, URL schemes, database names and cookie prefixes are derived from the name; review them under "Technical settings" or accept them. The starter then shows its plan and asks for confirmation.

When it finishes, the project has a local environment file with generated development secrets (ignored by Git) and the terminal prints the commands to start it, for example `cd acme-api && nvm use && docker compose up -d postgres && npm run db:migrate && npm run start:dev`.

## Usage

```text
create-tamson-app [directory] [options]

  -s, --starter <id>       react-native, nextjs, nestjs or fullstack (a repository name also works)
  -r, --ref <ref>          Release tag; default: the latest vMAJOR.MINOR.PATCH tag.
                           A branch or commit is accepted when chosen explicitly
      --source <location>  A local clone or a Git URL; default: github.com/ufuktamson/<repository>
  -c, --config <file>      Initialization inputs (JSON, the starter's --config format)
      --set <key=value>    One input; repeatable; values starting with [ or { are JSON
      --profile <name>     recommended (the starter's suggested modules), full (every
                           optional module) or minimal (none)
      --modules <list>     Optional modules to keep, comma-separated ("" keeps none)
  -y, --yes                Never prompt
      --dry-run            Validate the inputs against the starter in a temporary copy
      --keep-on-failure    Keep the incomplete directory after a failure
```

Without a terminal, or when `--config`, `--set`, `--profile` or `--modules` is given, initialization is non-interactive:

- `packageName` defaults to the directory name. The starter derives its other identifiers (database name, cookie prefix, slug, scheme, the other platform's app ID) when they are missing; given values always win.
- Without a module choice, every optional module is kept (the full profile), as before.
- Precedence, lowest to highest: config file, then `--set`, then `--profile` or `--modules`.

### Examples

These are the forms used in the [recorded runs](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/verification.md), which used each starter's `.github/ci/init-minimal.json` as the config file. No release tag exists yet, so they pass `--ref main`.

```sh
# NestJS API, minimal profile, from a local clone
create-tamson-app gen-nestjs-minimal --starter nestjs --source ../nestjs-starter --ref main \
  --config ../nestjs-starter/.github/ci/init-minimal.json --profile minimal --yes

# Next.js web app from the private GitHub repository, using your own Git credentials
create-tamson-app gen-nextjs-minimal -s nextjs \
  --source https://github.com/ufuktamson/nextjs-starter.git --ref main \
  -c ../nextjs-starter/.github/ci/init-minimal.json --profile minimal --yes

# Recommended modules, inputs given on the command line, everything else derived
create-tamson-app acme-web -s nextjs --source ../nextjs-starter --ref main --profile recommended \
  --set displayName="Acme Web" --set description="Acme's public site." \
  --set copyrightHolder="Acme Ltd." --set siteUrl=https://acme.example --yes

# Check inputs against the starter without creating anything
create-tamson-app acme-dry -s nestjs --source ../nestjs-starter --ref main \
  -c ../nestjs-starter/.github/ci/init-minimal.json --dry-run

# Interactive: choose the starter and directory, then answer the starter's own questions
create-tamson-app --source ../nestjs-starter --ref main
```

Once release tags exist, `--source` and `--ref` can be left out: `create-tamson-app acme-api -s nestjs -c acme-api.json --yes` uses the latest release from GitHub. Release selection is covered by tests with tagged fixture repositories; the starters have no release tag yet.

### Initialization inputs

Each starter defines and validates its own inputs. The common ones are `packageName`, `displayName`, `description`, `copyrightHolder` and `modules`. When something is missing or invalid, the starter's step 1 lists every problem. Its `docs/initialization.md` is the full reference.

| Starter        | Additional inputs                                                            | Example config (in the starter) |
| -------------- | ---------------------------------------------------------------------------- | ------------------------------- |
| `react-native` | `name`, `slug`, `scheme`, `iosBundleIdentifier`, `androidApplicationId`      | `.github/ci/init-minimal.json`  |
| `nextjs`       | `siteUrl`, `locales`, `cookiePrefix`                                         | `.github/ci/init-minimal.json`  |
| `nestjs`       | `databaseName`, `problemTypeBaseUrl`                                         | `.github/ci/init-minimal.json`  |
| `fullstack`    | `domain`, `siteUrl`, `locales`, `problemTypeBaseUrl`, `api`, `web`, `mobile` | `.github/ci/init-minimal.json`  |

`fullstack` composes the three starters at the commits its `stack.json` pins and runs each one's own initializer. From the local CLI checkout, with the full-stack and app starter repositories checked out alongside it, build the CLI with the Quick Start commands and run:

```sh
TAMSON_STARTERS_SOURCE=.. node dist/cli.js acme-field -s fullstack --source ../fullstack-starter --ref main \
  --profile recommended --set displayName="Acme Field" --set description="Field service for Acme." \
  --set copyrightHolder="Acme Ltd" --set domain=acme.com
```

```json
{
  "displayName": "Acme Inventory API",
  "description": "Inventory service for Acme warehouses.",
  "copyrightHolder": "Acme Ltd.",
  "databaseName": "acme_inventory",
  "problemTypeBaseUrl": "https://errors.acme.example/problems"
}
```

### Known limitations

- Every valid module selection passes each starter's `npm run check:modules`: 24 for NestJS, 64 for Next.js (with and without Turkish) and 2 for React Native. That matrix stages each selection and runs the static gates, the script tests and the residue check. It does not install dependencies or regenerate migrations and native projects. Those steps ran end to end only for the full and minimal profiles and the [recorded custom selections](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/verification.md#module-selections-b6-1).
- A selection that drops a module's dependency (for example NestJS `auth` without `users`) is rejected at the starter's step 1. The message names the fix, and the CLI removes the project.
- Windows is not supported.

## What happens on failure

| When                                   | Result                                                                                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Before anything is created             | Usage errors exit with 2; a non-empty directory, missing tools, a missing Git identity, an unreadable source or a missing tag exit with 1 |
| Fetching, or the starter's initializer | The directory is removed (or emptied, if it already existed empty); exit 1. `--keep-on-failure` keeps it for inspection                   |
| Ctrl+C                                 | The running command stops, the directory is removed; exit 130                                                                             |
| Only the final commit fails            | The project is complete and kept; commit it yourself                                                                                      |

The initializer's own output names the failing step and its cause.

## Development

| Command            | Verifies                                                                         |
| ------------------ | -------------------------------------------------------------------------------- |
| `npm ci`           | Clean install from the lockfile                                                  |
| `npm run validate` | Format, lint (zero warnings), typecheck, Knip, build, Vitest with coverage (80%) |
| `npm run dev`      | Runs the CLI from source (`node src/cli.ts`)                                     |

[Agent and contributor rules](https://github.com/ufuktamson/create-tamson-app/blob/main/AGENTS.md) · [Dependencies](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/dependencies.md) · [Decisions](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/adr/README.md)

## License

MIT © Niyazi Ufuk Tamson
