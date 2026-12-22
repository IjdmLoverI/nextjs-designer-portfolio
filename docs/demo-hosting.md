# Hosting the public demo

## Run

```bash
docker compose up -d
```

Any host with Docker works. Put a reverse proxy with HTTPS in front and let it set `x-forwarded-for`; the contact rate limit uses that header.

## Measured numbers

From the CI run 51009759979 (Docker job, GitHub runner, 20 seconds after start):

| | |
| --- | --- |
| Image size | 77 MB |
| Idle memory | 37.5 MiB |
| Memory limit in `docker-compose.yml` | 512 MiB |
| Runs as | user `node`, read-only file system |

## Variables

| Variable | Needed | Meaning |
| --- | --- | --- |
| `PORT` | no | Host port, default 3000 |
| `NEXT_PUBLIC_SITE_URL` | no | Public address, used in the sitemap and Open Graph links. Build-time default is http://localhost:3000 |
| `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | no | Without them the contact form only validates and sends nothing |

## Why it is safe for strangers

- No keys and no login. Nothing is stored: there is no database and the contact form keeps no messages.
- Contact form limits: 5 messages per address per 10 minutes, 100 per hour for the site, 4000 characters per message. A hidden field catches simple bots.
- With no Resend key the form cannot send mail, so it cannot cost anything.
- `/healthz` answers `{"status":"ok"}` for health checks.
