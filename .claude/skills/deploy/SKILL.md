---
name: deploy
description: Rebuild and redeploy the finances-web Docker container after a code change, and confirm it's healthy. Use whenever a change to this repo is finished — this project's standing convention is to deploy immediately, without being asked.
---

# Deploying finances-web

This is a local-only Docker Compose stack — no remote push involved, so this is a low-risk, reversible action appropriate to do proactively right after finishing a change, without waiting to be asked.

First `node scripts/check.mjs`: format, lint, types and tests (it skips code that already passed). Never deploy what fails it.

```bash
docker compose up -d --build web
```

`VITE_API_URL` is baked into the static bundle at build time (see `Dockerfile`'s `ARG`/`ENV` and `docker-compose.yml`'s `build.args`) — there's no runtime env var to set separately, and the value there already points at `finances-api` on `127.0.0.1:8093` (not `localhost`: see `src/api/client.ts`).

## Confirm it's healthy

```bash
docker ps --filter "name=finances-web"
```

`finances-web-web-1` should show `Up`. Then check the page actually renders:

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3003
```

A `200` means nginx is serving the built SPA. If it's not, check `docker logs finances-web-web-1 --tail 50` — a failed `npm run build` during the image build is the usual cause (check the build output itself, not just the running container's logs, in that case).
