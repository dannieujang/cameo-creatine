# CameoCreatine

![CI](https://github.com/dannieujang/cameo-creatine/actions/workflows/ci.yml/badge.svg)

A mobile-friendly **Weighted Calisthenics & Skill Progression Tracker + Gemini AI Coach** built with **Next.js (App Router), TypeScript, Tailwind CSS, Supabase (Postgres + Auth + Row-Level Security), Vercel AI SDK + Google Gemini, and Vercel**.

Track weighted calisthenics (`bodyweight + belt/band load` in kg), climb structured **Skill Progression Trees** (Weighted Pull-Up, Weighted Dip, HSPU, Bar Muscle-Up, Front Lever — plus any advanced movements you add in Admin Studio like Planche or One-Arm Pull-Up), visualize strength & e1RM progression charts, and get structured next-session load & skill prescriptions from a server-side Gemini Coach.

## Engineering Highlights

- **Shared TypeScript Progression Engine (`src/lib/`):** Total-load & Epley calisthenics e1RM math, stage readiness scoring (`0–100%`), high-RPE deload detection, time-series chart aggregation, and Zod validation schemas (including Gemini's structured JSON output schema) live in one pure, unit-tested module used by both frontend and backend.
- **Server-Side Gemini AI Coach (`src/app/api/coach/route.ts`):** Uses the Vercel AI SDK (`ai` + `@ai-sdk/google`) with `generateText` + `Output.object({ schema })` to produce strictly validated coaching prescriptions grounded in the athlete's logged sets. `GEMINI_API_KEY` stays strictly server-only.
- **Database-Enforced Security (`supabase/migrations/0001_initial_schema.sql`):**
  - 7 normalized Postgres tables with `bigint generated always as identity` primary keys and explicit foreign-key indexes.
  - Strictly private per-athlete RLS policies on workouts, sets, bodyweight logs, and AI coaching history.
  - **Admin (Coach) vs. Athlete RLS** on official Skill Trees & Stages, plus a PostgreSQL trigger blocking client-side role self-escalation.
- **Clean Service Layer (`src/services/`):** UI components never query Supabase or external APIs directly.
- **Gym-Ready Mobile UX:** `-2.5 / +2.5 kg` quick load steppers, built-in rest timer (`90s / 120s / 180s`), soft-delete + 6-second **Undo** toasts, destructive confirmation dialogs, and a zero-login `/demo` mode with a live **Athlete ↔ Admin** role switcher.

## Documentation & QA

- **Architecture & Engineering Guide:** [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- **QA Test Plan & Risk Register:** [docs/TEST_PLAN.md](./docs/TEST_PLAN.md)
- **Automated Test Suites:** Vitest unit tests (`src/lib/__tests__/`) + Playwright E2E browser & API tests (`e2e/`) running automatically on every push via GitHub Actions (`.github/workflows/ci.yml`).

## Local Development

```bash
npm install
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and GEMINI_API_KEY
npm run dev
```

## Scripts

```bash
npm test          # Run Vitest unit tests for src/lib/
npm run test:e2e  # Run Playwright E2E browser & API contract tests
npm run typecheck # Run strict TypeScript check (tsc --noEmit)
npm run build     # Verify production Next.js build & ESLint
```
