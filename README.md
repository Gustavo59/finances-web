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

Serves the production build via nginx on `http://localhost:3003`. `VITE_API_URL` is baked in at build time (see `docker-compose.yml`'s `build.args`).

## Lint, format, build

```bash
npm run lint
npm run format:check
npm run build
```
