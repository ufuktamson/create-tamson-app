# npm release procedure

The first release, [`create-tamson-app@0.1.0`](https://www.npmjs.com/package/create-tamson-app) (MIT), was published on 2026-12-12
([record](#010-2026-12-12), [verification](verification.md#publication-010-2026-12-12)). From
`0.1.1`, releases authenticate only through npm trusted publishing (OIDC). The CLI has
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
- **Publication:** `npm stage publish <tarball> --access public --provenance`, authenticated by
  the trusted publisher (OIDC); the job passes no npm token. Staging needs no 2FA, and the
  provenance statement links the package to this repository, workflow and commit.
  The owner then reviews the staged version and approves it with 2FA. Only approval publishes it.

## Authentication: trusted publishing (OIDC only)

Releases from `0.1.1` on use npm trusted publishing: GitHub Actions proves the job's identity to
npm with a short-lived OIDC token, so no npm token exists in GitHub. The npm CLI detects OIDC and
uses it before any token ([Trusted publishing](https://docs.npmjs.com/trusted-publishers)); the workflow passes none, and the package's
**Publishing access** is **Require two-factor authentication and disallow tokens**, which refuses
tokens but not trusted publishers. Provenance is generated automatically with trusted publishing;
`--provenance` stays explicit.

- **Trusted publisher (owner, once):** in the package's npm settings, add a trusted publisher for
  GitHub Actions: user `ufuktamson`, repository `create-tamson-app`, workflow filename
  `release.yml`, environment `npm`. Fields are case-sensitive. `npm stage publish` is always
  allowed for a trusted publisher; leave direct `npm publish` and `npm dist-tag` **not allowed**,
  so every release goes through staging and the owner's 2FA approval. npm does not verify the
  configuration when it is saved, and a new configuration must complete its first successful
  publish within 2 days. `package.json` `repository.url` must match the repository (it does).
- **Requirements met by the workflow:** a GitHub-hosted runner, `id-token: write`, npm 11.15 or
  newer (staging; trusted publishing needs 11.5.1), and a public repository and package.
- **Approval:** `npm stage list`, `view`, `approve` and `reject` need the owner's interactive
  login and cannot use OIDC.

### History: the first release

npm can configure a trusted publisher only for a package that already exists on the registry
("Package must exist", [`npm trust`](https://docs.npmjs.com/cli/v11/commands/npm-trust/)), so
`0.1.0` could not use OIDC alone.

- **First release (unavoidable token, used for `0.1.0`).** The owner created a granular access token on npmjs.com
  with read and write access to packages, **without** "Bypass two-factor authentication", that
  expires after 1 day. It is stored as the `NPM_BOOTSTRAP_TOKEN` secret of the `npm` environment
  only. The workflow uses it to stage `0.1.0` with provenance, as
  [Generating provenance statements](https://docs.npmjs.com/generating-provenance-statements)
  documents for a token-based publish from GitHub Actions. The token cannot publish without the
  owner's 2FA approval of the stage. Right after staging, the owner deletes the secret and revokes
  the token.
- **After `0.1.0`:** the secret was deleted, the token revoked and tokens disallowed. The
  workflow's token input was removed for `0.1.1`.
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

## Releasing a new version

1. Change the version on a branch (`npm version <x.y.z> --no-git-tag-version` updates
   `package.json` and `package-lock.json`), open a pull request and merge it once every required
   check passes. `main` accepts only squash-merged pull requests.
2. Make sure the trusted publisher exists
   ([Authentication](#authentication-trusted-publishing-oidc-only)).
3. Tag the merge commit on `main` and push the tag:
   `git tag -a vX.Y.Z <merge commit> -m vX.Y.Z && git push origin vX.Y.Z`.
4. Run `gh workflow run release.yml --ref vX.Y.Z -R ufuktamson/create-tamson-app` and approve
   the `npm` environment.
5. `npm login`, `npm stage list create-tamson-app`, review the staged version, then
   `npm stage approve <id>` with 2FA.
6. Check the result as under [After approval](#after-approval).

## Before running the workflow (first release)

The checklist below was followed for `0.1.0`.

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
