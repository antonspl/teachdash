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

## Mail

The backend sends mail as `mail.send` jobs through SMTP. The variables are optional and read from the environment:

| Variable | Meaning |
| --- | --- |
| `MAIL_HOST` | SMTP host. Empty means mail is not configured. |
| `MAIL_PORT` | SMTP port. Default 587 when unset or empty. |
| `MAIL_USERNAME` | SMTP user. When set, SMTP authentication is on. |
| `MAIL_PASSWORD` | SMTP password. |
| `MAIL_FROM` | Sender address. Empty means mail is not configured. |

When `MAIL_HOST` or `MAIL_FROM` is blank, the backend starts and logs a warning, and every mail job fails at once with the code `MAIL_NOT_CONFIGURED` in `jobs.last_error` and no retry. Production sends through Resend over SMTP; #520 sets that up. Which features send mail, and when, is decided by `TEACHDASH_MAIL_DELIVERY` (#417).

### Local flow

Dev runs in `response` mode (#417), so no mail is queued by default. To see mail in Mailpit (SMTP 1025, web UI http://localhost:8025), export these in the shell that runs `docker compose up`:

```
export TEACHDASH_MAIL_DELIVERY=smtp MAIL_HOST=mailpit MAIL_PORT=1025 MAIL_FROM=dev@localhost
```

A root `.env` does not work for this: `compose.yaml` interpolates the included files from `infra/dev.env` and the shell only, and the dev value of `TEACHDASH_MAIL_DELIVERY` is `${TEACHDASH_MAIL_DELIVERY:-response}`, so a shell value wins.
