# Architecture

`create-tamson-app` turns a starter version into a new, committed project by handing every project-specific decision to the starter's own initializer ([engineering-standards ADR-0011](https://github.com/ufuktamson/engineering-standards/blob/main/docs/adr/0011-project-generation-and-initialization.md)). Decisions specific to this CLI: [ADR-0001](adr/0001-git-sources-and-a-committed-workspace.md).

## Flow

```text
parse options ─► prompt (terminal only: starter, directory)
  ─► preflight: Node.js 26.15+, git/npm/tar, Git identity, destination new or empty
  ─► resolve the version (latest vX.Y.Z tag unless --ref)
  ─► [1] fetch the committed files of that version into the destination
         check starter.modules.json names the chosen starter and the project is uninitialized
  ─► [2] git init; first commit records starter, ref and commit SHA
  ─► [3] npm run init -- [--config <temp file> --yes] [--dry-run]
         (the starter validates, stages, installs, runs its gates, applies, cleans up)
  ─► [4] second commit with the initialized project
failure before [4] completes the initializer ─► remove what this run created
```

`--dry-run` runs steps 1–3 in a temporary directory and passes `--dry-run` to the initializer (its steps 1–2), then deletes the directory.

## Modules

| File                             | Responsibility                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| `src/cli.ts`                     | Entry point: wires the real process (arguments, streams, environment, Ctrl+C) into `main`    |
| `src/main.ts`                    | Option handling, prompts, preflight checks, the printed plan and summary, exit codes         |
| `src/args.ts`                    | Option parsing (`node:util` `parseArgs`) and help text                                       |
| `src/starters.ts`                | Starter registry: id, repository, summary; the default source                                |
| `src/source.ts`                  | Source parsing, ref validation, latest release tag, fetching committed files (`git archive`) |
| `src/starter-manifest.ts`        | Confirms the fetched files are the chosen, uninitialized starter; lists its optional modules |
| `src/init-config.ts`             | Merges `--config`, `--set`, `--profile` and `--modules`; writes the temporary config         |
| `src/generate.ts`                | The four steps and cleanup on failure                                                        |
| `src/destination.ts`             | Destination checks and removal of only what this run created                                 |
| `src/git.ts`                     | Git identity check, repository creation and commits                                          |
| `src/process.ts`                 | Shell-free process execution: captured, attached to the terminal, or piped                   |
| `src/prompt.ts`, `src/output.ts` | Terminal prompts (Ctrl+C cancels) and output (colors only on a terminal without `NO_COLOR`)  |

## Contract with a starter

A starter is generated when, at the chosen ref:

- `starter.modules.json` has `"starter": "<repository>"` and an optional `modules` object;
- `package.json` has an `init` script accepting `--config <file>`, `--yes` and `--dry-run`;
- the initializer runs in a clean Git repository with one commit, exits 0 only after writing `.starter-kit.json`, and prompts for its inputs when run without `--config`.

All three starters satisfy this today. Nothing else about a starter is known to the CLI.

## Extension: the Phase 8 full-stack starter

Phase 8 decides by ADR whether `fullstack-starter` is one repository or a composition of the three. As one repository with its own initializer that meets the contract above, it is a new entry in `src/starters.ts`. As a composition, the generation in `src/generate.ts` already takes one starter, source, ref and directory per call, so it can run once per part into sibling directories. The ADR at that phase decides how inputs are shared. Nothing is built for Phase 8 yet.
