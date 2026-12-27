# OrbitPage server

This directory contains the Express backend used by the bundled self-hosted dashboard and public page.

## Main modules

- `server.js`: application bootstrap, middleware, public routes, and internal dashboard API routes.
- `database.js`: SQLite connection, additive migrations, and database helpers.
- `auth.js`: password hashing, JWT creation, and permission checks.
- [dashboard-routes.ts](../packages/dashboard-routes.ts) defines the dashboard paths that Express serves on direct visits and reloads. The frontend shares the same definitions.
- `schemas/`: request validation schemas.
- `routes/consent-config.js` and `services/consent-config.js`: consent endpoints,
  legal-policy projection and executable-CMP permission checks.
- [backup-service.js](./services/backup-service.js) handles section selection, media staging and rollback for [page imports and selective restore](../../docs/wiki/dashboard/sections/backups-and-demo-mode.md).
- [theme-library.js](./services/theme-library.js) reads and validates the optional public template catalog for the editor and AI assistant.
- `services/` also contains AI planning, uploads, media cleanup, two-factor authentication, sign-in history and audit logging.
- `*.test.js` and `services/*.test.js`: Vitest backend coverage.
- `tar-build-compat/`: extraction adapter for SQLite/node-gyp installation,
  backed by patched registry tar 8; see [Dependency maintenance](../../SECURITY.md#dependency-maintenance).

The server is one Express application. Add domain logic to an existing schema or service; extract routes without changing their paths or middleware order.

## Runtime data

Keep these files in the persistent `DATA_DIR` alongside any installation-specific files. Back up host-managed configuration and secrets separately.

```text
orbitpage.db
uploads/
shop-files/  # Private purchased files; never mounted as public static files
.jwt-secret  # Docker only, when OSS_JWT_SECRET is generated automatically
.instance-env.json  # Saved dashboard environment overrides
```

Local development falls back to this directory only when `DATA_DIR` is not set. Prefer an isolated directory such as `app/.orbitpage-data` for development and tests.

Never commit SQLite databases, backups, WAL/SHM sidecars, uploaded files, logs, tokens, or real user content. Back up the full data directory and signing/encryption configuration together. [Shop](../../docs/wiki/dashboard/sections/shop.md) documents owner Stripe, private files, SMTP, migrations and recovery.

## Run and test

From `app/`:

```bash
npm ci
npm --prefix server ci
npm run test:unit
```

From this directory, `npm test -- --run` runs only backend tests. Follow [Development](../../docs/wiki/development/Development.md#run-with-live-reload) to configure an isolated data directory and stable secret before running the server.

## Compatibility and security

- Keep migrations additive and safe for existing installations.
- Use parameterized queries and the existing validation and permission helpers.
- Keep authentication, setup, reset, AI, upload, restore, and destructive routes rate-limited and fail-closed.
- Keep `OSS_JWT_SECRET` stable in production. It signs sessions and protects encrypted server-side secrets.
- The frontend sends the session token in the `Authorization` header. The internal API is not a stable external SDK contract.
- Uploaded media is public when referenced by the public page; do not store private documents under `uploads/`.
- Shop HTML uses a fresh CSP script nonce and `private, no-store` responses.
  Markdown retains its public revalidation policy. Private Shop uploads accept
  only binary bodies matching a signed size, MIME type and file signature.

The complete runtime-variable reference is in [Configuration](../../docs/wiki/administration/Configuration.md), and the supported security model is in [SECURITY.md](../../SECURITY.md).
