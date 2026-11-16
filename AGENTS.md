## Project notes

- Use Bun (`bun@1.4.4`) for installs and scripts: `bun install`, `bun run dev`, `bun run lint`, `bun run build`, `bun run start`. Type-check with `bunx tsc --noEmit`; no test script or test suite is configured yet.
- App Router source is under `src/app/`; shared UI components are under `src/components/`, utilities under `src/lib/`. The `@/*` alias resolves to `src/*`.
- shadcn/ui is required as the primary UI component library. It is configured in `components.json` with the `base-nova` style, CSS variables, and Lucide icons. Add components with `bunx shadcn@latest add <component>`, then adapt their tokens and styling to `docs/design-guidelines.md`; do not leave default shadcn styling where it conflicts with the design direction. Build bespoke components only when shadcn/ui does not fit.
- Theme tokens live in `src/app/globals.css`; keep component colors semantic (`bg-background`, `text-foreground`, etc.) and preserve the dark, night-slate / lantern-gold palette in `docs/design-guidelines.md`.
- `docs/SRS.md` and `docs/design-guidelines.md` are intentionally local-only via `.git/info/exclude`; do not force-add them unless asked.
- Better Auth is configured with Convex for email/password and Google sign-in. Tasks support Convex persistence, monthly BS-day recurrence, editing, deletion, and completion. The calendar can import primary Google Calendar events read-only after separate authorization from `/dashboard/settings/integrations`; Google Calendar write/sync and Google Tasks sync are not implemented.
- Auth setup and deployment environment requirements are documented in `docs/auth-setup.md`. Never commit `.env*` files, OAuth client JSON, or secrets.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
