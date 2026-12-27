# Security Policy

This policy covers the **self-hosted edition of OrbitPage**, including the application, Docker images, installers and updater.

## Reporting a Vulnerability

**[Report a vulnerability privately on GitHub](https://github.com/paoloronco/OrbitPage/security/advisories/new)** or email [contact@orbitpage.com](mailto:contact@orbitpage.com). Keep unpatched vulnerabilities out of public issues, discussions and pull requests.

For an already published issue, check [Security advisories](./docs/wiki/administration/security-advisories.md) for affected releases, fixes and upgrade instructions.

Include the following details when available.

- **Version and environment.** Check **Edition → Instance details** for the running version. Include the installation method and any image tag or commit.
- **Access required.** Describe the account role, sign-in state or token permissions needed to observe the issue.
- **Impact.** Explain what you expected, what happened and which users or data could be affected.
- **Reproduction.** Use fictional data and describe the steps on a test installation. Include a sanitized request, screenshot or log excerpt if useful.
- **Mitigation.** Mention any workaround you have already verified.

**Remove sensitive information before sending a report.** Redact passwords, cookies, authorization headers, API keys, recovery codes, signed links and personal data. Never attach a real database, backup archive or environment file.

## Response Targets

| Step | Target |
| --- | --- |
| Acknowledgement | Within 72 hours |
| Initial triage | Within 7 days |
| Fix or mitigation plan | Within 30 days for confirmed high or critical issues |
| Public disclosure | After a release or documented mitigation is available |

These targets carry no contractual guarantee.

## Supported Versions

| Version | Security status |
| --- | --- |
| [Latest stable 4.x release](https://github.com/paoloronco/OrbitPage/releases/latest) | Supported |
| Older 4.x releases | Best effort. Check the latest stable release before reporting when practical. |
| 3.x and earlier | Unsupported |

Before upgrading, [back up the installation](./docs/wiki/administration/maintenance.md#create-and-verify-an-infrastructure-backup). Follow the [update guide](./docs/wiki/administration/Deployment.md#update-safely) for your deployment method and [verify the running version](./docs/wiki/administration/Deployment.md#verify-the-update).

## In Scope

- Authentication, two-factor verification, session handling and personal API tokens
- Unauthorized access, privilege escalation or exposure of private data
- SQL or command injection, cross-site scripting with practical impact, path traversal, file inclusion or remote code execution
- Upload, backup, restore or Shop delivery behavior that exposes or overwrites protected files or data
- Dependency vulnerabilities with a realistic exploit path in OrbitPage
- Unsafe production defaults in the Docker configuration, installers or updater

## Out of Scope

- Denial-of-service reports without demonstrated practical impact
- Automated scanner output without reproduction steps
- Theoretical issues that do not cross a trust boundary
- Vulnerabilities in browsers, hosting providers or third-party services themselves
- Social engineering or physical attacks
- Public demo content changes made through published demo credentials

## Disclosure

Please keep vulnerability details private until a fix, mitigation, or maintainer-approved disclosure is available.

Safe harbor applies for good-faith research that follows this policy, avoids privacy violations, avoids service disruption, and does not access or modify data beyond what is needed to prove the issue.

## Bug Bounty

OrbitPage has no paid bug bounty program. Researchers may receive credit in release notes when appropriate.

## Current Security Model

### Accounts and sessions

- OrbitPage hashes passwords with bcrypt at cost 12. Signed dashboard session tokens (JWTs) expire after 12 hours. A two-factor sign-in challenge expires after five minutes and cannot authorize dashboard requests.
- With Web Crypto available, the browser encrypts the session token with AES-GCM in `sessionStorage`. Otherwise it keeps the token in memory for the current document. Use HTTPS for remote access.
- A successful logout revokes all dashboard sessions for that account. [Personal API tokens](./docs/wiki/development/api.md#authentication) stay active until they expire or are revoked. Revoke unused or exposed tokens in **Team → Personal API tokens**.
- The server stores hashes of personal API tokens. Each token is limited by its scope and the account's current role. Even a full-access token cannot manage users.
- The server validates input, checks permissions, parameterizes SQLite queries and rate-limits requests. [Restored privacy scripts](./docs/wiki/administration/Security.md#api-and-public-content) stay disabled until an administrator reviews and saves the settings.

### Data handling

- **Public uploads.** OrbitPage serves `DATA_DIR/uploads/` at `/uploads/`. Keep private documents out of this directory.
- **[Shop](./docs/wiki/dashboard/sections/shop.md#storage-backup-and-updates).** Shop administration requires `users:manage`. OrbitPage encrypts saved Stripe and SMTP credentials and verifies Stripe and Cal.com webhook signatures. After verifying payment, it serves purchased files from `DATA_DIR/shop-files/` through expiring links with download limits.
- **[AI Assistant](./docs/wiki/ai-assistant.md#data-sent-to-the-provider).** OrbitPage sends prompts, conversation context and selected page data to OpenAI. Launch Kit also sends the selected screenshot. Remove confidential information first.
- **[Dashboard backups](./docs/wiki/dashboard/sections/backups-and-demo-mode.md#export-a-dashboard-backup).** Keep exports private. Selecting **Admin accounts** includes password hashes. Selecting **Shop** includes customer records, encrypted settings and private files even in JSON. Restoring **Admin accounts** removes existing personal API tokens.

## Deployment Recommendations

1. **Protect initial setup.** The first person to complete setup claims `admin`. Restrict access until setup is complete. Set [`REQUIRE_SETUP_TOKEN=true`](./docs/wiki/administration/Deployment.md#optional-setup-token) to require the one-time token from `DATA_DIR/.setup-token`. Enable [two-factor authentication](./docs/wiki/dashboard/sections/account-and-team.md#password-and-two-factor-authentication) and store recovery codes privately.
2. **Limit network access.** The Docker examples and installers expose port 8080 on all host interfaces by default. For local access only, publish `127.0.0.1:8080:8080` in Docker or set [`ORBITPAGE_BIND_ADDRESS=127.0.0.1`](./docs/wiki/administration/Deployment.md#lan-and-loopback) for the installers. Configure [HTTPS and proxy trust](./docs/wiki/administration/Deployment.md#reverse-proxy-and-https) before public use. `SEO_INDEXING=false` does not restrict access.
3. **Preserve the signing key.** Docker generates `DATA_DIR/.jwt-secret` only when no signing secret is supplied and no saved secret exists. Production source installations require a stable `OSS_JWT_SECRET` of at least 32 characters. [Keep the original value when upgrading](./docs/wiki/administration/Configuration.md#upgrading-an-existing-signing-key) to preserve two-factor credentials, encrypted settings and signed links.
4. **Protect backups.** Back up the entire `DATA_DIR` and host-managed secrets. The [dashboard overrides file](./docs/wiki/administration/Configuration.md#where-dashboard-overrides-are-stored) can contain an OpenAI key in plaintext. Keep runtime data, backups, logs and environment files out of source control and container images.
5. **Limit recovery access.** Leave `RESET_TOKEN` unset outside [administrator recovery](./docs/wiki/administration/recovery.md). Use at least 32 random characters and remove it after recovery. **The same token also authorizes a destructive reset of the entire installation.**
6. **Protect the updater.** In the Docker examples, only `orbitpage-updater` mounts the Docker socket. Restrict [Docker daemon access](https://docs.docker.com/engine/security/) to trusted operators. [Dashboard updates](./docs/wiki/administration/Deployment.md#web-updates) follow the mutable `latest` tag without verifying a signed release attestation. For a fixed deployment, pin an independently reviewed image digest and manage updates manually.
7. **Keep demo data separate.** Use a disposable installation for [demo mode](./docs/wiki/dashboard/sections/backups-and-demo-mode.md#demo-mode). Never reuse demo credentials on a real installation.

## Dependency maintenance

Keep Node.js, host packages and container images updated. Commit changes to the [frontend](./app/package-lock.json) and [server](./app/server/package-lock.json) lockfiles. [CI](./.github/workflows/quality-checks.yml) audits both dependency trees, including development packages, and fails on high or critical advisories.

When changing dependency overrides, review the advisories for [minimatch](https://github.com/isaacs/minimatch/security/advisories/GHSA-g3hv-75wg-m249), [glob](https://github.com/isaacs/node-glob/security/advisories/GHSA-3g3m-2fjr-6pw4) and [cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). Run the [repository checks](./scripts/README.md) before removing a workaround.

The server uses a local [tar adapter](./app/server/tar-build-compat/package.json) for SQLite and node-gyp installation. It delegates extraction to version 8 of the npm `tar` package. Dashboard uploads and backups use separate code. Keep the adapter until SQLite and [node-gyp](https://github.com/nodejs/node-gyp/pull/3396) support the patched library natively.
