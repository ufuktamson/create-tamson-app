# npm release procedure

The first release, [`create-tamson-app@0.1.0`](https://www.npmjs.com/package/create-tamson-app) (MIT), was published on 2026-12-12
([record](#010-2026-12-12), [verification](verification.md#publication-010-2026-12-12)). The CLI has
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
[`npm trust`](https://docs.npmjs.com/cli/v11/commands/npm-trust/)), so the first release could not
use OIDC alone.

- **First release (unavoidable token, used for `0.1.0`).** The owner creates a granular access token on npmjs.com
  with read and write access to packages, **without** "Bypass two-factor authentication", that
  expires after 1 day. It is stored as the `NPM_BOOTSTRAP_TOKEN` secret of the `npm` environment
  only. The workflow uses it to stage `0.1.0` with provenance, as
  [Generating provenance statements](https://docs.npmjs.com/generating-provenance-statements)
  documents for a token-based publish from GitHub Actions. The token cannot publish without the
  owner's 2FA approval of the stage. Right after staging, the owner deletes the secret and revokes
  the token.
- **Later releases (OIDC).** **Publishing access** is already set to **Require two-factor
  authentication and disallow tokens**, so a token can no longer publish. Before the next release,
  configure a trusted publisher in the package's npm settings: GitHub Actions, repository
  `ufuktamson/create-tamson-app`, workflow `release.yml`, environment `npm`, with staged
  publishing allowed. The owner deferred this step to the next release. The setting above blocks
  tokens but not trusted publishing ([Trusted publishing](https://docs.npmjs.com/trusted-publishers)).
  With no `NPM_BOOTSTRAP_TOKEN` secret, npm authenticates the same workflow through OIDC.
- **Not used:** a local `npm publish`, because it cannot produce provenance. An undocumented route,
  staging a placeholder from a laptop to create the name before configuring OIDC, was rejected.

## 0.1.0 (2026-12-12)

- Tag `v0.1.0` on `2b5e38e`. The [release run](https://github.com/ufuktamson/create-tamson-app/actions/runs/48962366465) (`workflow_dispatch` on the tag, owner
  approval of the `npm` environment) passed every gate and staged the tarball with provenance;
  the owner approved the stage with 2FA. npm published it at 10:24 UTC.
- The registry tarball has the same integrity as the one packed locally from the tag
  (`sha512-HFivqiYD…`, 17 files). Its SLSA provenance names `.github/workflows/release.yml`,
  `refs/tags/v0.1.0`, commit `2b5e38e`, a GitHub-hosted runner and the run above.
  `npm audit signatures` reported a verified registry signature and a verified attestation.
- Staging the new name created npm's placeholder version `0.0.0-stage` ("Temporary package
  placeholder for staged publishing"). It stays in the version list; `latest` is `0.1.0`.
- The owner deleted `NPM_BOOTSTRAP_TOKEN` from the `npm` environment, revoked the token and set
  publishing access to require 2FA and disallow tokens. The trusted publisher is deferred to the
  next release.

## Before running the workflow

The checklist below was followed for `0.1.0`. For a later release, also configure the trusted
publisher first ([Authentication](#authentication-first-release-and-later-releases)).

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
