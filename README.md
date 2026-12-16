# create-tamson-app

> **Built for developers. Engineered for AI agents.**
> Stop rebuilding foundations. Start building products.

```sh
npm create tamson-app
```

The interactive command for [Tamson Starter Kits](https://ufuktamson.github.io/tamson-starter-kits/). It creates a mobile app, a web app, a
REST API, or all three together from a versioned starter, keeps only the features you choose,
and hands you a project that has already passed its own checks. It runs on macOS and Linux with
Node.js 26.15 or later 26.x, Git and `tar`, and needs no account or token.

## Learn as you build

[**18 educational guides**](https://ufuktamson.github.io/tamson-starter-kits/docs/index.html) explain every technology, decision and
workflow, from your first project to production:

- [Getting Started](https://ufuktamson.github.io/tamson-starter-kits/docs/getting-started.html): install the tools, then create and run a
  first project
- [CLI Guide](https://ufuktamson.github.io/tamson-starter-kits/docs/cli.html): every option, the interactive flow and exit codes
- [Technology Guides](https://ufuktamson.github.io/tamson-starter-kits/docs/technology-guides.html): what each technology is, why it was
  chosen and how it is configured
- [Architecture](https://ufuktamson.github.io/tamson-starter-kits/docs/architecture.html): feature-based layers, module boundaries and how
  the apps connect
- [AI-Assisted Development](https://ufuktamson.github.io/tamson-starter-kits/docs/ai-assisted-development.html): working with coding agents
  through `AGENTS.md`
- [Security](https://ufuktamson.github.io/tamson-starter-kits/docs/security.html), [Testing and CI/CD](https://ufuktamson.github.io/tamson-starter-kits/docs/testing.html) and
  [Deployment](https://ufuktamson.github.io/tamson-starter-kits/docs/deployment.html)
- [Troubleshooting](https://ufuktamson.github.io/tamson-starter-kits/docs/troubleshooting.html): common setup problems and their fixes

Every starter follows the same
[Engineering Standards](https://github.com/ufuktamson/engineering-standards): architecture,
testing, security and release rules with their decision records
([guide](https://ufuktamson.github.io/tamson-starter-kits/docs/engineering-standards.html)).

## Why use it

- **Start from code that runs.** Each starter has its own tests, documentation and pinned,
  compatible versions. Setup runs the project's quality gates before anything is applied.
- **Keep only what you choose.** Unselected modules are removed with their code, packages,
  environment variables, docs and tests.
- **Safe by default.** Setup works in a staging copy and cleans up after a failure. The starters
  are public; for a private fork, Git uses your own credentials. The CLI never asks for, stores or
  prints a token.
- **Ready for coding agents.** Every generated project includes an `AGENTS.md` contract that
  tells any agent what to read, which commands prove a change and when to stop and ask.
- **Small and independent.** No runtime dependencies, no accounts and no hosted services.

## Starters

| `--starter`    | Creates                                                    | Starter repository                                                         |
| -------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| `react-native` | A mobile app: Expo SDK 58, React Native 0.88               | [react-native-starter](https://github.com/ufuktamson/react-native-starter) |
| `nextjs`       | A web app: Next.js 16 App Router, React 19                 | [nextjs-starter](https://github.com/ufuktamson/nextjs-starter)             |
| `nestjs`       | A REST API: NestJS 12, PostgreSQL 18, Prisma 7             | [nestjs-starter](https://github.com/ufuktamson/nestjs-starter)             |
| `fullstack`    | API, web and mobile in one repository, sharing one sign-in | [fullstack-starter](https://github.com/ufuktamson/fullstack-starter)       |

## The interactive experience

Arrow-key menus explain each choice in plain words. A session for an API looks like this (output
shortened):

```text
Tamson Starter Kits
Start with working code. Learn what powers it.

✔ What do you want to create? API (NestJS)
? Project folder name (created in the current directory) (my-nestjs-app): acme-api

[1/3] Get the starter
[2/3] Set up your project
? Project name: Acme Inventory API
? One-sentence description: Inventory service for Acme warehouses.
? Who owns this code?: Acme Ltd
✔ Which features do you want? Recommended
✔ Advanced settings Use development defaults

Review your project
  Name: Acme Inventory API
  Code owner (in the license): Acme Ltd
  Profile: recommended
  Features:
    - User accounts
    - Account sign-in
    - User and administrator permissions
    - Request tracing (OpenTelemetry)
  Services: PostgreSQL
✔ Create the project with this plan? Yes
  [1/3] Prepare project files
  [2/3] Install dependencies and verify the project
  [3/3] Save the verified project
[3/3] Save your project

✔ Acme Inventory API is ready (recommended profile).
Next steps
  cd acme-api
  nvm use
  Start Docker with Compose v2 for PostgreSQL.
  npm run dev                     # http://127.0.0.1:4000/docs
```

With v0.2.0 starters, run `npm run dev` for web, API or full stack. Start Docker with Compose v2 first for the API and full stack. Open the printed URL. For mobile, choose `npm run ios` (macOS, Xcode and CocoaPods) or `npm run android` (JDK 17 and Android SDK 37).

With sign-in selected, standalone web and mobile default to a local demo (`demo@example.com` / `demo-password`). Select another API or pass `localApiUrl` to use your own. In a full stack, register an account and use it in both clients.

## Feature profiles and modules

| Profile     | Keeps                               |
| ----------- | ----------------------------------- |
| Recommended | The starter's suggested modules (★) |
| Full        | Every optional module               |
| Minimal     | No optional modules, only the core  |
| Custom      | The modules you pick from a list    |

| Starter      | Optional modules                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| React Native | `auth` ★                                                                                                            |
| Next.js      | `auth` ★, `query` ★, `state` ★, `uploads`, `telemetry` ★                                                            |
| NestJS       | `users` ★, `auth` ★ (needs `users`), `rbac` ★ (needs `auth`), `redis`, `queue` (needs `redis`), `telemetry` ★       |
| Full stack   | `auth` ★, `rbac` ★ (needs `auth`), `redis`, `queue` (needs `redis`), `telemetry` ★, `query` ★, `state` ★, `uploads` |

## How it works

The CLI makes no project-specific changes itself. It does three things:

1. Fetches the committed files of a starter version into a new directory.
2. Records them as the project's first commit.
3. Runs the starter's `npm run init`, which validates the inputs, removes unselected modules, installs dependencies and runs the project's quality gates in a staging copy before anything is applied.

On success it commits the result. If anything fails before that, it removes everything it created. See the [architecture](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/architecture.md) and [engineering-standards ADR-0011](https://github.com/ufuktamson/engineering-standards/blob/main/docs/adr/0011-project-generation-and-initialization.md).

## Requirements

- macOS or Linux.
- Node.js 26.15 or later 26.x (`.nvmrc`), npm 11, Git and `tar` on `PATH`.
- A Git author identity (`git config user.name` and `user.email`).
- Network access to GitHub. The starter repositories are public, so no account or token is needed. For a private fork, the CLI uses your own Git credentials and never asks for, stores or prints a token.
- The starter's own prerequisites for the generated project, as its README lists them. Initialization runs that project's `npm run validate`.

## Quick start

With npm ([package page](https://www.npmjs.com/package/create-tamson-app)):

```sh
npm create tamson-app
npm create tamson-app -- my-app --starter nextjs
```

The first command prompts for the starter and destination. The second supplies those choices and prompts for the remaining initialization inputs.

### From source

```sh
git clone https://github.com/ufuktamson/create-tamson-app.git
cd create-tamson-app
npm ci && npm run build
node dist/cli.js                          # interactive: choose a starter and directory
```

Without `--ref`, the CLI uses each starter's latest stable `vMAJOR.MINOR.PATCH` tag. Pass `--ref main` to use unreleased commits.

Interactive setup asks for the project name, a short description, the person or company
that owns the code, and a feature profile. You can review technical values under Advanced
settings. Use `--plain` for numbered menus and unstyled output, or `--verbose` for
source and setup diagnostics. The final summary lists the exact startup commands.

Setup creates Git-ignored local settings. The API and web app generate secrets as needed. Mobile settings are public and must never contain secrets. The terminal prints the startup commands, for example `cd acme-api && nvm use && npm run dev`.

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

These are the forms used in the [recorded runs](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/verification.md), which used each starter's `.github/ci/init-minimal.json` as the config file and `--ref main`.

```sh
# NestJS API, minimal profile, from a local clone
create-tamson-app gen-nestjs-minimal --starter nestjs --source ../nestjs-starter --ref main \
  --config ../nestjs-starter/.github/ci/init-minimal.json --profile minimal --yes

# Next.js web app from the public GitHub repository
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

Without `--source` and `--ref`, `create-tamson-app acme-api -s nestjs -c acme-api.json --yes` uses the starter's latest release from GitHub. Release selection is covered by tests with tagged fixture repositories and was verified against the published `v0.1.0` tags.

### Initialization inputs

Each starter defines and validates its own inputs. The common ones are `packageName`, `displayName`, `description`, `copyrightHolder` and `modules`. When something is missing or invalid, the starter's step 1 lists every problem. Its `docs/initialization.md` is the full reference.

| Starter        | Additional inputs                                                            | Example config (in the starter) |
| -------------- | ---------------------------------------------------------------------------- | ------------------------------- |
| `react-native` | `name`, `slug`, `scheme`, `iosBundleIdentifier`, `androidApplicationId`      | `.github/ci/init-minimal.json`  |
| `nextjs`       | `siteUrl`, `locales`, `cookiePrefix`                                         | `.github/ci/init-minimal.json`  |
| `nestjs`       | `databaseName`, `problemTypeBaseUrl`                                         | `.github/ci/init-minimal.json`  |
| `fullstack`    | `domain`, `siteUrl`, `locales`, `problemTypeBaseUrl`, `api`, `web`, `mobile` | `.github/ci/init-minimal.json`  |

`fullstack` composes the three starters at the commits its `stack.json` pins and runs each one's own initializer. It fetches those commits from the public starter repositories. To read them from local clones instead, for example offline or with forks, check the full-stack and app starter repositories out alongside the CLI, build it with the [From source](#from-source) commands and run:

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

[Agent and contributor rules](https://github.com/ufuktamson/create-tamson-app/blob/main/AGENTS.md) · [Dependencies](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/dependencies.md) · [Decisions](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/adr/README.md) · [Release procedure](https://github.com/ufuktamson/create-tamson-app/blob/main/docs/release.md)

## Sponsor

Tamson Starter Kits is free and MIT licensed. You can support its maintenance through
[GitHub Sponsors](https://github.com/sponsors/ufuktamson).

## License

MIT © Niyazi Ufuk Tamson
