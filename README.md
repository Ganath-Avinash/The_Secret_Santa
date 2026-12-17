# The Secret Santa

Private gift draws with quiet dropout repair.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Stack: Vite + React + React Router, plain CSS with design tokens. See [design.md](design.md) for the design system, sections, and seasonal theme hooks.

## Backend (Phase 0)
- `api/` Vercel serverless functions, `db/migrations/` plain SQL, `scripts/migrate.mjs` runner.
- Setup: copy `.env.example` to `.env.local`, set `DATABASE_URL`, run `npm run migrate`.
- Local full stack: `npm run dev:api` (Vercel CLI). UI only: `npm run dev`.
- Checks: `npm run verify` (tests + build).

## Local full stack (Phase 1)
Two terminals: `npm run api` (functions on :3001, reads `.env.local`) and `npm run dev` (UI on :5173, proxies `/api`). With `RESEND_API_KEY` empty, sign-in codes print in the API terminal instead of being emailed.
