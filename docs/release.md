# npm release procedure

The first release is `create-tamson-app@0.1.0` (MIT). The release preparation change of
2026-12-12 removes `"private": true`. The tarball is packed and validated
([verification](verification.md#release-candidate-010-2026-12-12)) and not published. The CLI has
zero runtime dependencies. The repository funding link is configured for `ufuktamson` through
`.github/FUNDING.yml`. Receiving sponsorships requires the owner's GitHub Sponsors onboarding.

## Before requesting publication approval

1. Recheck the unscoped name on the public npm registry. The unauthenticated public registry
   returned HTTP 404 on 2026-12-11 and again on 2026-12-12, so no public listing was visible.
   Verify the npm owner account, its ability to claim the name, and account-level 2FA.
2. Close the ecosystem release gates, including G-NX1, current React Native native verification
   and hosted CI for the starters and CLI. On 2026-12-12 all repositories are public and their
   push runs passed; G-NX1 and the native release checks remain open. Complete the separately
   authorized public starter releases (the `v0.1.0` tags). Each default source, including the full-stack starter, must be readable without
   credentials and have a compatible, stable `vMAJOR.MINOR.PATCH` tag. The full-stack release
   must pin reachable app commits. Exercise the packaged CLI with no `--source` or `--ref`
   against all four sources. Phase 6 tested stable-tag resolution with fixtures and generation
   with explicit refs.
3. After the owner's explicit approval, prepare the public CLI repository and a manual,
   protected GitHub-hosted release workflow. Check out the reviewed release commit with credentials
   persistence disabled. Pin action revisions and tool versions, disable dependency caching in the
   release job, and give only that job `id-token: write` and `contents: read`. Keep the existing CI
   checks required. npm provenance requires a public source repository and public package.
4. Remove `private: true` only in the approved release change (done on 2026-12-12). From a clean checkout, use
   Node.js 26.15 or newer in the 26.x line and npm 11.15 or newer in the 11.x line for staged
   publishing. Run `npm ci` and `npm run build`. Inspect `npm pack --dry-run --json`, then pack and
   test the exact release tarball in a temporary project using an offline install. Compare its
   paths to the manifest allowlist plus `LICENSE`, `README.md`, and `package.json`. Check the
   installed executable, help, version, and integrity.

## First release and subsequent releases

- **First release.** A package settings entry is needed to configure a trusted publisher. If the
  name is still unclaimed, confirm the supported bootstrap authentication with npm before
  proceeding. Use a short-lived, least-privilege stage-only token without 2FA bypass for the
  first submission from the approved workflow, if npm permits it for the new name. The workflow
  stages the reviewed tarball with `npm stage publish <tarball> --access public --provenance`.
  Stop if the required scope or provenance cannot be established. Staging a new name itself
  exposes a public placeholder, so it requires owner authorization even before approval.
- **Approval.** The owner reviews the staged name, version, dist-tag, package contents, integrity
  and provenance, then approves with 2FA on npmjs.com or with `npm stage approve <stage-id>`.
  Revoke the bootstrap credential after use. Verify the public npm provenance links to the
  expected GitHub source revision and try `npm create tamson-app@0.1.0` on a clean system.
- **Subsequent releases.** Configure npm Trusted Publishing for
  `ufuktamson/create-tamson-app`, the exact approved workflow filename and protected environment,
  with stage-only permission. Set package publishing access to **Require two-factor
  authentication and disallow tokens**. GitHub OIDC provides short-lived credentials and
  automatic provenance for the public repository. Require owner 2FA approval of the stage.

[Staged publishing](https://docs.npmjs.com/staged-publishing/) ·
[npm stage provenance option](https://docs.npmjs.com/cli/v11/commands/npm-stage/) ·
[Trusted publishing](https://docs.npmjs.com/trusted-publishers/) ·
[Verifying provenance](https://docs.npmjs.com/viewing-package-provenance/)
