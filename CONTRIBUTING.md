# Contributing to OrbitPage

Thanks for helping improve OrbitPage. This guide keeps the local setup, checks, and contribution flow aligned with the current repository structure. By participating, you agree to follow the project [Code of Conduct](./CODE_OF_CONDUCT.md).

## Project Layout

Application code lives under `app/`.

```text
app/
  src/                  React frontend (Vite + TypeScript)
  server/               Express backend (Node.js + SQLite)
  packages/page-schema/ Shared page and block schemas
  e2e/                  Playwright browser tests
  public/               Static assets copied into the frontend build
  dist/                 Generated frontend build output
```

Repository-level files contain Docker, CI, release, and documentation configuration.

## Repository organization

Keep application code under `app/`, contributor and installer automation under
`scripts/`, and guides under their task category in `docs/wiki/`. Development
backlogs belong in `docs/maintainers/`, outside the published user wiki. Use lowercase kebab-case
for new guide/script names; retain the established root contracts, React
component names and published compatibility-guide paths.

Put experiments, diagnostics and disposable source checkouts in `.local/`.
Keep test databases, reports, dependencies and build output ignored. New scripts
are visible to Git by default; add a specific output exclusion instead of hiding
the whole scripts directory. The tracked-file guard rejects local runtime data
and temporary artifacts before push and in CI.

## Requirements

- Node.js `^22.23.4`, `^24.22.1` or `^26.12.1`
- npm
- Git
- Docker, only when testing container builds

## Local Setup

```bash
git clone https://github.com/paoloronco/OrbitPage.git
cd OrbitPage/app
npm ci
npm --prefix server ci
```

For a production-style local run, follow [Run from source](./docs/wiki/administration/from-source.md): create a private environment file and stable secret, build the frontend, then start Express with that file. The example serves the public page, dashboard and `/health` on port `8080`.

The `start`, `server` and `server:dev` npm commands inherit their environment; they do **not** load `app/.env` into Express automatically. Starting without the required secret or with the wrong port is not a complete source setup.

The first dashboard visit asks you to create credentials. The initial username is `admin`.

## Development Mode

Development uses two processes. Follow [Development workflow](./docs/wiki/development/Development.md#run-with-live-reload) to set a stable development secret, isolated data directory and backend port before starting Express and Vite. Keep the same secret when restarting the backend; never use an installed instance's data as development fixtures.

Open:

- Frontend: http://localhost:8080
- Admin panel: http://localhost:8080/dashboard/profile
- Backend health check: http://localhost:3001/health

## Checks

Run these before opening a pull request:

```bash
cd OrbitPage/app
npm run lint
npm run typecheck
npm run test:unit
npm run build
```

For browser coverage:

```bash
npm run test:e2e
```

The repository may contain existing ESLint warnings. New changes should avoid adding warnings or errors.

## Documentation changes

Start at the [documentation map](./docs/README.md) and use the [wiki index](./docs/wiki/README.md) to find the guide that owns the task. Keep one canonical explanation: link to installation, configuration or recovery procedures instead of copying them into another README.

- Put operating procedures in `docs/wiki/administration/`, editing tasks in `dashboard/sections/`, provider setup in `integrations/`, technical contracts in `development/` and practical examples in `use-cases/`.
- State the intended result and prerequisites, give steps in the order readers perform them, and explain how to check the result or diagnose failure.
- Check commands, defaults, routes and permissions against their owning source or configuration. Distinguish the self-hosted application from managed hosting.
- Use relative links within the repository. Preserve existing filenames, path case and section anchors; keep compatibility entry points when a published location must change.
- Link new guides from the wiki index and the relevant section index. Keep screenshots under `docs/screenshots/` and record their provenance there.
- Prefer evergreen wording. Retain technical version requirements and historical evidence when needed; do not add editorial update dates or activity claims.

Run from the repository root before pushing documentation:

```bash
node scripts/check-markdown-links.mjs
node --test scripts/check-markdown-links.test.mjs
```

Application tests are needed when documented behavior changes in code. A documentation correction alone does not require a release tag.

## How to Contribute

1. Search existing issues or discussions before starting larger work.
2. Fork the repository.
3. Create a focused branch from `main`.
4. Keep the change scoped to one bug fix, feature, or documentation improvement.
5. Add or update tests when behavior changes.
6. Update documentation when commands, configuration, or user-visible behavior changes.
7. Run the checks listed above.
8. Open a pull request with a clear summary and verification notes.

Branch examples:

```bash
git checkout -b feat/theme-presets
git checkout -b fix/docker-healthcheck
git checkout -b docs/deployment-guide
```

## Commit Messages

Use this format:

```text
type(scope): description
```

Common types:

- `feat`: new feature
- `fix`: bug fix
- `docs`: documentation only
- `style`: formatting or visual polish
- `refactor`: code restructuring without behavior changes
- `test`: test additions or updates
- `chore`: maintenance
- `ci`: CI/CD and workflow changes

Examples:

```bash
feat(theme): add preset export
fix(auth): handle expired admin sessions
docs(readme): clarify docker deployment
ci(release): publish versioned github releases
```

## Coding Guidelines

- Follow existing patterns before introducing new abstractions.
- Use TypeScript types for new frontend code.
- Avoid `any` unless a boundary genuinely cannot be typed.
- Keep React components functional and hook-based.
- Reuse `app/packages/page-schema` for page-boundary types and validation instead of creating parallel contracts.
- Use existing shadcn/ui and local UI patterns.
- Keep public links as real `<a href="...">` elements where possible.
- Validate input on the server, even when the frontend already validates it.
- Use parameterized database helpers instead of string-built SQL.
- Keep migrations additive and backward compatible.

## Backend and Data

OrbitPage uses SQLite through `app/server/database.js`.

- Local data defaults to `app/server/orbitpage.db`.
- Docker data belongs in `/app/data`.
- Uploads are stored under `DATA_DIR/uploads`.
- Schema changes should be additive so existing installs can start after an upgrade.

## Security Guidelines

- Never commit secrets, tokens, private keys, or real production data.
- Never commit SQLite databases, backups or sidecars, uploaded files, logs, or real user content.
- Do not expose sensitive values to frontend code.
- Keep `OSS_JWT_SECRET` stable and private in production.
- Use `RESET_TOKEN` only when recovery endpoints are needed.
- Report vulnerabilities privately through the process in [SECURITY.md](./SECURITY.md).

## Pull Request Checklist

- [ ] The change is focused and easy to review.
- [ ] Documentation is updated when needed.
- [ ] Tests are added or updated for behavior changes.
- [ ] `npm run lint` has been run from `app/`.
- [ ] `npm run typecheck` has been run from `app/`.
- [ ] `npm run test:unit` has been run from `app/`.
- [ ] `npm run build` has been run from `app/`.
- [ ] E2E tests are run or explicitly called out as not applicable.

## Release Notes

Normal `main` commits run the quality gate, browser checks and native Linux
amd64/arm64 Docker build/smoke tests; they do not publish images or releases.
An exact `vX.Y.Z` tag matching both package versions requires that commit's
complete main CI, then publishes multi-architecture images to Docker Hub and
GHCR as `latest` and the complete version tag and creates the GitHub release.
Runtime, schema, installer and deployment changes require a patch release after
green main CI; documentation-only and test-only changes do not. Never move an
existing version tag. The canonical workflow is
[publish-release.yml](.github/workflows/publish-release.yml).

## License

By contributing to OrbitPage, you agree that your contribution will be licensed under the MIT License in [LICENSE.txt](./LICENSE.txt).
