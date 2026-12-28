# Designer portfolio on Next.js

[![CI](https://github.com/IjdmLoverI/nextjs-designer-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/IjdmLoverI/nextjs-designer-portfolio/actions/workflows/ci.yml)

A portfolio site for a product designer: home page, case studies written in MDX, an about page and a contact form. It is a template you can reuse for your own work. The designer and the case studies are fictional sample content, and this is my own demo project, not client work.

![Home page](docs/home.png)

## Try it

You need only Docker. No keys, no Node.

```bash
docker compose up
```

Open http://localhost:3000. There is no login. The contact form works in demo mode: it checks the message and sends nothing anywhere.

If port 3000 is taken, use `PORT=3300 docker compose up` and open that port.

## What is in it

- Home page with featured work, a grid of case studies and a page for every case study.
- One MDX file per case study in `src/content/projects`; the grid, sitemap and Open Graph image pick it up on the next build.
- Contact form with server-side validation, a spam trap and a limit of 5 messages per address per 10 minutes. With Resend settings it sends mail; without them it runs in demo mode.
- Light and dark theme from the system, motion off when the visitor asks for less motion.
- Works from a 320 px phone to a 1920 px screen. A browser test checks every page at ten widths.
- `/healthz` for load balancers and the container health check.

## How it works

```
browser -> Next.js server (App Router, React 19) -> MDX files in src/content
                                \-> contact server action -> Resend (only if keys are set)
```

No database. The container runs as a non-root user with a read-only file system.

## Tests

CI runs two jobs on every pull request (see `.github/workflows/ci.yml`):

- Lint, types, `npm audit --omit=dev --audit-level=high` and 45 Playwright tests: pages (also with JavaScript off), case studies, contact form, rate limit, accessibility (axe) and the layout test in `tests/layout.spec.ts`. Tests run on desktop and mobile with no retries.
- A Docker job that builds the image, starts it with `docker compose up`, checks `/healthz` and runs the site tests against the running container.

To run them yourself you need Node 24: `npm ci && npx playwright install chromium && npm run e2e`. `npm run lint` and `npm run typecheck` are quick.

## Add a case study

1. Create `src/content/projects/<slug>.mdx`. The file name becomes the URL.
2. Start with the metadata block, then write the story in Markdown:

   ```mdx
   export const metadata = {
     title: "Project title",
     summary: "One or two sentences for the card and search engines.",
     client: "Client name",
     role: "Your role",
     year: 2026,
     tags: ["Mobile app", "Research"],
     cover: "/projects/<slug>/cover.jpg",
     accent: "#2f5d50",
     featured: true,
     order: 4,
   };
   ```

3. Put the cover image in `public/projects/<slug>/`.

## Settings

See `.env.example`. To deliver contact mail set `RESEND_API_KEY`, `CONTACT_TO_EMAIL` and `CONTACT_FROM_EMAIL`. Set `NEXT_PUBLIC_SITE_URL` to your real address for the sitemap and Open Graph links. Hosting notes are in [docs/demo-hosting.md](docs/demo-hosting.md).

## Limits

- The rate limit is kept in memory, so it resets when the container restarts and is per instance. It trusts the `x-forwarded-for` header, so run it behind a proxy you control.
- One language (English).
- Cover images are SVG placeholders.

## License

MIT
