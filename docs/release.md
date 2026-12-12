# npm release procedure

The first release is `create-tamson-app@0.1.0` (MIT). The release preparation change of
2026-12-12 removes `"private": true`. The tarball is packed and validated
([verification](verification.md#release-candidate-010-2026-12-12)) and not published. The CLI has
zero runtime dependencies. The repository funding link is configured for `ufuktamson` through
`.github/FUNDING.yml`. Receiving sponsorships requires the owner's GitHub Sponsors onboarding.

## Release workflow

[`.github/workflows/release.yml`](../.github/workflows/release.yml) stages a release on npm. It
never makes a version public by itself.

- **Trigger:** manual only, on a tag: `gh workflow run release.yml --ref vX.Y.Z`. The job stops
  unless the ref is a stable `vMAJOR.MINOR.PATCH` tag, the tagged commit is on `main`, and the tag
  equals `v` plus the `package.json` version.
- **Protection:** the job runs in the `npm` environment, which accepts only `v*` tags and waits
  for the owner's approval. Workflow permissions are empty by default; the job gets only
  `contents: read` and `id-token: write`.
- **Build:** a GitHub-hosted `ubuntu-24.04` runner, actions pinned to commit SHAs, checkout
  without persisted credentials, Node.js from `.nvmrc`, npm 11.15 or newer, and no dependency
  cache. `npm ci` and `npm run validate` run the same gates as CI. `npm pack` must produce the
  allowlisted files plus `LICENSE`, `README.md` and `package.json`. The job summary shows the
  integrity.
- **Publication:** `npm stage publish <tarball> --access public --provenance`. Staging needs no
  2FA, and the provenance statement links the package to this repository, workflow and commit.
  The owner then reviews the staged version and approves it with 2FA. Only approval publishes it.

## Authentication: first release and later releases

npm trusted publishing (GitHub OIDC, no stored secret) is the target. npm can configure a
trusted publisher only for a package that already exists on the registry ("Package must exist",
[`npm trust`](https://docs.npmjs.com/cli/v11/commands/npm-trust/)). `create-tamson-app` has never
been published, so the first release cannot use OIDC alone.

- **First release (unavoidable token).** The owner creates a granular access token on npmjs.com
  with read and write access to packages, **without** "Bypass two-factor authentication", that
  expires after 1 day. It is stored as the `NPM_BOOTSTRAP_TOKEN` secret of the `npm` environment
  only. The workflow uses it to stage `0.1.0` with provenance, as
  [Generating provenance statements](https://docs.npmjs.com/generating-provenance-statements)
  documents for a token-based publish from GitHub Actions. The token cannot publish without the
  owner's 2FA approval of the stage. Right after staging, the owner deletes the secret and revokes
  the token.
- **Later releases (OIDC).** Once `0.1.0` exists, configure a trusted publisher in the package's
  npm settings: GitHub Actions, repository `ufuktamson/create-tamson-app`, workflow `release.yml`,
  environment `npm`, with staged publishing allowed. Then set **Publishing access** to
  **Require two-factor authentication and disallow tokens**. That setting blocks tokens but not
  trusted publishing ([Trusted publishing](https://docs.npmjs.com/trusted-publishers)). With no
  `NPM_BOOTSTRAP_TOKEN` secret, npm authenticates the same workflow through OIDC.
- **Not used:** a local `npm publish`, because it cannot produce provenance. An undocumented route,
  staging a placeholder from a laptop to create the name before configuring OIDC, was rejected.

## Before running the workflow

1. Recheck the unscoped name on the public npm registry. The unauthenticated public registry
   returned HTTP 404 on 2026-12-11 and again on 2026-12-12, so no public listing was visible.
   Verify the npm owner account and account-level 2FA.
2. Close the ecosystem release gates, or accept them explicitly. On 2026-12-12 all repositories
   are public and their push runs passed; G-NX1 and the native release checks remain open. Every
   default source must be readable without credentials (verified with dry runs) and carry a
   compatible, stable `v0.1.0` tag. The full-stack release must pin reachable app commits.
3. Create and push the `v0.1.0` tags, then check the default source once more with the packaged
   CLI and no `--ref`.

## After approval

Verify that `npm view create-tamson-app version` prints the new version and that the npm page shows
provenance for the expected commit and `release.yml`. Try `npm create tamson-app@<version>` on a
clean system. Then update the release status on the website and in the READMEs.

[Staged publishing](https://docs.npmjs.com/staged-publishing/) ·
[npm stage](https://docs.npmjs.com/cli/v11/commands/npm-stage/) ·
[Trusted publishing](https://docs.npmjs.com/trusted-publishers) ·
[Verifying provenance](https://docs.npmjs.com/viewing-package-provenance/)
