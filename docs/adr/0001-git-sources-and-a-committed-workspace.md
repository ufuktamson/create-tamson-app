# ADR-0001: Git sources, a committed workspace and cleanup by ownership

- Status: Accepted
- Date: 2026-12-11

## Context

engineering-standards ADR-0011 says the CLI downloads a tagged starter release and runs that starter's own initializer non-interactively, with no starter-specific edits. Each initializer requires a Git repository with a commit and a clean tree. It changes nothing before its apply step, installs dependencies and runs the project's gates. The starter repositories are private until their public release.

## Decision

1. **Sources are Git repositories, read with Git.** The default is `https://github.com/ufuktamson/<repository>.git`. `--source` accepts a local clone or an `https://`, `ssh://`, `file://` or scp-style URL. Remote refs are fetched with `git fetch --depth=1` into a temporary bare repository. A local clone is read with `git archive`, so only committed content is used. Access uses the user's own Git configuration. The CLI never takes or stores credentials, and disables Git's password prompt when it cannot ask.
2. **Versions:** the default is the highest `vMAJOR.MINOR.PATCH` tag. Prerelease tags are never selected. A branch or commit is used only when given with `--ref`, and a warning is printed. With no release tag, the CLI stops and names `--ref`.
3. **Committed workspace:** the fetched files become the new project's first commit, which records the starter, ref and full commit SHA. A URL is recorded without credentials; a local path is not recorded. The initializer then runs in that repository. The CLI commits its result as a second commit, so the starter's changes can be reviewed with `git show`. Hooks are skipped for these two commits. The project has no remote.
4. **Cleanup by ownership:** the CLI only writes into a directory it created, or into an existing empty directory. On any failure before the initializer completes, it removes exactly that: the created directories, or the contents of the empty one. Once `.starter-kit.json` exists, the project is never removed.
5. **Inputs:** the non-interactive config is written outside the project (mode 600) and deleted afterwards, so the initializer sees a clean tree. Interactive runs hand the terminal to the initializer's prompts.

## Alternatives considered

- **GitHub release archives over the REST API:** needs a token for private repositories and a second code path for local development.
- **`git clone` into the destination:** leaves an upstream remote and starter history in the project (ADR-0011: no upstream link).
- **Generating in a temporary directory and moving it:** generated files can contain absolute paths, and a move across file systems is not atomic.

## Consequences

`.starter-kit.json` `starterVersion` records the project's first commit, as each initializer defines it. The starter commit is in that commit's message. The CLI needs Git and `tar`. Windows is not supported (ROADMAP: macOS and Linux).
