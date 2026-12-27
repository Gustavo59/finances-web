# Finances Web

Frontend for Finances — a personal wallet manager. React + Vite + TypeScript + Ant Design.

Sibling backend: [`../finances-api`](../finances-api).

## Running locally

```bash
cp .env.example .env
npm install
npm run dev
```

App comes up on `http://localhost:3003`. Needs `../finances-api` running (`docker compose up -d` there) for data.

## Docker

```bash
docker compose up -d --build
```

Serves the production build via nginx on `http://localhost:3003`. `VITE_API_URL` is baked in at build time (see `docker-compose.yml`'s `build.args`); changing it also means changing `connect-src` in `security-headers.conf`, or the browser blocks the calls.

## What is where

- `src/pages/` one file per screen, `src/components/` what they share, `src/api/` one file per API resource (types in `types.ts`).
- Every number that needs a rule (balances, projections, limits, goals, trips) comes computed from the API: the pages only show it.
- `CLAUDE.md` has the conventions: how data refreshes after a write, forms, select fields and links between screens.

## Lint, format, build

```bash
npm run lint
npm run format:check
npm run build
```

## Going back to an earlier release

The images of the last three releases are kept on this computer (`release.mjs` names them):

```sh
node scripts/images.mjs                  # which there are
node scripts/images.mjs rollback 1.2.0   # run that one again
```

It changes the code only: the database stays as it is.
