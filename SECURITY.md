# Security policy

## Reporting a vulnerability

Report suspected vulnerabilities privately to the repository owner through GitHub's private vulnerability reporting (**Report a vulnerability** on the repository's Security tab). Do not open a public issue. Include the affected version or commit, the steps to reproduce and the impact you expect.

## Supported versions

Only the latest commit on the default branch receives fixes.

## Security design

- **Credentials:** the default starter repositories are public and need no credentials. Access to any other source uses the user's own Git configuration. The CLI never accepts, stores or prints tokens. URLs are displayed and recorded without credentials, and local paths are never recorded in commits. Git's password prompt is disabled when the CLI cannot prompt.
- **Processes:** commands run without a shell, with argument arrays. Sources and refs that look like options are rejected, and Git receives them after `--end-of-options`. Only `https`, `ssh`, `file` and scp-style Git URLs are accepted.
- **Files:** only committed starter content is used. The CLI writes only into a directory it created, or an existing empty one, and removes only that on failure. The temporary config is written with mode 600 outside the project and deleted afterwards.
- **Code executed:** generating a project runs the chosen starter version's own `npm run init` and its npm dependencies, as using the template by hand would. Choose sources you trust.
- **Supply chain:** no runtime dependencies; development dependencies pinned by the lockfile; Gitleaks, `npm audit` and signature verification in CI; Renovate with a minimum release age.
