# Deployment

Details moved from `openspec/constitution.md` §4 and §6. The rules that stay there:
no plaintext secrets, config from environment variables, Flyway on start, local and
prod environments only.

## Production secrets

- Production: SOPS + age encrypted file in `infra/`, decrypted by CI at deploy time
  into `.env` on the server (mode 600). The age key lives only with the owner and
  in GitHub Actions secrets.

## Server and pipeline

- One VPS, Docker Compose, Caddy (automatic HTTPS).
- GitHub Actions on push to `main`: tests → build images → push to GHCR → SSH to
  server → `docker compose pull && docker compose up -d`.
- Production never loads the root `compose.yaml` or `infra/docker-compose.dev.yml`:
  the dev file lifts the login rate limits for e2e.

## Backups

- Nightly `pg_dump` to off-server storage; restore is tested before real users join.
