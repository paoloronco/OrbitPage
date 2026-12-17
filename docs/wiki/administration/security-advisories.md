# Security advisories

Check which self-hosted OrbitPage releases are affected by a vulnerability and which version to install. You can find the running version next to **OSS v** in the dashboard.

## CVE-2026-151806

**Two-factor authentication bypass** · High severity (CVSS 3.1 score 8.1/10)

**Affected versions:** 4.8.0 through 4.21.0 inclusive. **Fixed in:** [4.21.1](https://github.com/paoloronco/OrbitPage/releases/tag/v4.21.1).

Someone who knew the password for an account with two-factor authentication (2FA) enabled could access protected functions without entering a second code. The server accepted a temporary sign-in token as a full session. Depending on the account’s permissions, this could allow an attacker to change the password and take over the account.

### What to do

1. If your instance is in the affected range, back it up and [update OrbitPage](./Deployment.md#update-safely) to the latest stable release, at least **4.21.1**.
2. Check the version of the running instance after the update. In a fresh browser session, sign in with a 2FA-enabled account and confirm that you need a second code to open the dashboard.
3. If you suspect unauthorized access, review account changes, reset exposed passwords and revoke any unfamiliar API tokens. See [Account and team](../dashboard/sections/account-and-team.md).

The fix separates the signing keys for challenges and sessions. The server also rejects challenge tokens issued by older versions when checking a session.

Reported by [Onurcan Genç](https://github.com/onurcangnc). See [GitHub advisory GHSA-gfh5-m7w7-f6g2](https://github.com/paoloronco/OrbitPage/security/advisories/GHSA-gfh5-m7w7-f6g2) and the [CVE-2026-151806 record](https://www.cve.org/CVERecord?id=CVE-2026-151806).

## Report a vulnerability

[Send a private report on GitHub](https://github.com/paoloronco/OrbitPage/security/advisories/new) or follow the [security policy](../../../SECURITY.md). Keep details of unpatched vulnerabilities out of public issues.
