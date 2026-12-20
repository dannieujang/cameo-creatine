# CameoCreatine — Complete Engineering & Architecture Documentation

> **Purpose of this document:** A plain-English, section-by-section deep dive into everything inside **CameoCreatine**—what each technology does, *why* we chose it, how every layer talks to the next, how database security (RLS) actually works, and how the live cloud pipeline operates. Read this at your own pace so you understand every part of the codebase you shipped.

---

## 1. What We Built (High-Level Overview)

**CameoCreatine** is a mobile-first, full-stack **Weighted Calisthenics & Skill Progression Tracker + Gemini AI Coach**.

- **Live Production App:** https://cameo-creatine.vercel.app
- **Zero-Login Interactive Demo:** https://cameo-creatine.vercel.app/demo
- **GitHub Repository:** https://github.com/dannieujang/cameo-creatine
- **Portfolio Showcase:** https://dannieujang.github.io

### Core Features Built
1. **Overview Dashboard & Interactive Progression Charts (`/app`, `/demo`):**
   - Tracks morning bodyweight (`kg` default, with a live `kg / lb` display toggle), total sessions/working sets, skill readiness summaries, and interactive SVG trend charts showing **Top Added Weight** and **Estimated 1RM (Added)** over time.
2. **Mobile-First Gym Workout Logger:**
   - Start named training sessions with your session bodyweight.
   - Fast `-2.5 / +2.5 kg` load steppers supporting **both** dip-belt weight (`+25 kg`) and resistance-band assistance (`-10 kg`).
   - Inputs automatically adapt to the chosen movement: **Added Weight + Reps** for weighted lifts, **Reps** for bodyweight skills, or **Hold Seconds** for static holds (like Front Lever).
   - Live **Total Load** and **Estimated 1RM** calculation as you type, quick **RPE (6–10)** buttons, warm-up set exclusion, a built-in **Rest Timer (`90s / 120s / 180s`)**, and a 6-second **Undo toast** if you accidentally delete a set or session.
3. **Structured Skill Progression Trees:**
   - Ships with 5 starter trees (21 total stages): **Weighted Pull-Up**, **Weighted Dip**, **Handstand Push-Up (HSPU)**, **Bar Muscle-Up**, and **Front Lever**.
   - Every stage tracks a live **Readiness % bar (`0–100%`)**, target benchmarks scaled to your bodyweight (`% BW`), form cues, and fatigue warnings.
4. **Server-Side Gemini AI Coach (`POST /api/coach`):**
   - Reads your recent logged working sets and calculated readiness score, calls **Google Gemini (`gemini-3.5-flash-lite`)** on the server with a strict Zod output schema, and returns an actionable next-session prescription (exact sets, reps/hold seconds, added weight in `kg`, target RPE, expected weeks to next skill stage, form cues, and deload alerts).
   - Persists every prescription in PostgreSQL for historical reference, and falls back gracefully to our deterministic Rules Engine if no API key is present.
5. **Extensible Admin Studio (Database-Enforced Roles):**
   - **Admins** can add new advanced Skill Trees (e.g., *Planche*, *One-Arm Pull-Up*, *90° HSPU*, *Human Flag*) and append custom progression stages directly from the UI—no code deploys required.
   - **Standard Athletes** can read official trees and manage their own private training logs, but are blocked from editing official trees or viewing anyone else's logs by **PostgreSQL Row-Level Security (RLS)**.
6. **Zero-Login Portfolio Demo (`/demo`):**
   - Pre-loaded with 6 weeks of realistic weighted calisthenics & skill data plus an **Athlete ↔ Admin (Coach)** role toggle so recruiters can test charts, skill ladders, the logger, Admin Studio, and the AI Coach in 10 seconds without creating an account.

---

## 2. Tech Stack Explained (*What* & *Why*)

| Layer | Technology | What It Does | Why We Chose It |
| :--- | :--- | :--- | :--- |
| **Framework** | **Next.js 15 (App Router)** + **React 19** | Renders UI pages (`src/app/`) AND runs server-side backend endpoints (`src/app/api/`) in one codebase. | Eliminates maintaining two separate repos (frontend + backend). Gives us server-only routes so secret API keys never touch the browser. |
| **Language** | **TypeScript (`strict: true`)** | Adds compile-time type checking to JavaScript. | Catches bugs (missing fields, wrong units, `null` crashes) *before* deployment. Allows sharing exact types between UI, services, and API routes. |
| **Styling** | **Tailwind CSS v4** | Utility-first CSS framework (`flex`, `grid`, `sm:`, `lg:`). | Fast to build clean, mobile-first responsive layouts without fighting cascading stylesheet bugs. |
| **Validation** | **Zod** | Runtime schema validation (`src/lib/validation.ts`). | TypeScript disappears at runtime—Zod validates real user form inputs, API request JSON, AND Gemini AI responses at runtime so bad data never enters Postgres. |
| **Database & Auth** | **Supabase (PostgreSQL + Auth + RLS)** | Hosted relational SQL database, email/password authentication, and row-level authorization. | Industry-standard managed Postgres. Unlike SQLite on a single machine, Supabase works with serverless apps (Vercel) and enforces multi-user security directly inside the database. |
| **AI Integration** | **Vercel AI SDK (`ai` v7 + `@ai-sdk/google`)** + **Gemini 3.5 Flash Lite** | Typed server-side SDK calling Google's Gemini API with structured JSON outputs (`Output.object`). | Guarantees Gemini returns exact typed fields (`recommendedAddedWeightKg`, `cues[]`, etc.) instead of fragile markdown text that breaks parsers. |
| **Testing** | **Vitest** | Fast TypeScript unit test runner (`npm test`). | Verifies our pure calisthenics math, readiness percentages, deload detection, and Zod schemas automatically in ~3 seconds. |
| **Hosting / CI-CD** | **GitHub → Vercel** | GitHub stores versioned code; Vercel builds and hosts the live Next.js app globally. | Every `git push` to `main` automatically builds, runs TypeScript/ESLint checks, and deploys zero-downtime updates to `https://cameo-creatine.vercel.app`. |

---

## 3. System Architecture & Folder Map

We organized the codebase into **3 strict layers** so responsibilities never tangle together:

```mermaid
flowchart LR
    subgraph Client ["Browser (Phone & Desktop)"]
        Pages["Pages\nsrc/app/*"]
        UI["Components\nsrc/components/*"]
    end

    subgraph Shared ["Shared Pure Core (Client + Server)"]
        Lib["src/lib/\nTypes, Zod Schemas,\nProgression & e1RM Engine"]
    end

    subgraph Boundary ["Data & Integration Layer"]
        Services["Client Services\nsrc/services/*.service.ts"]
        MW["Auth Middleware\nsrc/middleware.ts"]
        API["Server Route Handler\nPOST /api/coach"]
    end

    subgraph Cloud ["Managed Cloud Services"]
        Supabase["Supabase Cloud\nAuth + PostgreSQL + RLS"]
        Gemini["Google Gemini API\n(gemini-3.5-flash-lite)"]
    end

    Pages --> UI
    UI --> Lib
    UI --> Services
    Services --> Supabase
    Services --> API
    MW --> Supabase
    API --> Lib
    API --> Supabase
    API --> Gemini
```

### Why This 3-Layer Separation Matters
- **`src/lib/` (Pure Core — Single Source of Truth):** Contains **zero** React components, **zero** Supabase imports, and **zero** `fetch()` calls. Because it's 100% pure TypeScript, both the browser (for instant live previews) and the server (for authoritative API calculations) import the exact same code—business rules can never drift out of sync, and Vitest can unit-test it in milliseconds.
- **`src/services/` (Data Access Layer):** Every Supabase query and `fetch('/api/coach')` call lives here. React components never construct SQL/Supabase queries directly—if we ever change a table name or error format, we update one service file instead of hunting through 10 UI files.
- **`src/components/` & `src/app/` (Presentation Layer):** Focused strictly on user experience, layout, validation feedback, and calling clean typed callbacks.

### Complete File-by-File Map

#### Configuration & Repo Hygiene (Root)
- `package.json` & `package-lock.json` — Dependencies and npm scripts (`dev`, `build`, `lint`, `typecheck`, `test`). Lockfile pins exact dependency versions.
- `tsconfig.json` — TypeScript strict mode (`"strict": true`, `@/*` path alias to `./src/*`).
- `.gitignore` — Excludes `node_modules/`, `.next/`, and `.env.local` so secrets and heavy caches are never committed.
- `.env.example` — Committed template showing required environment variable names with empty placeholder values.
- `.env.local` *(local only, gitignored)* — Holds your real `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and server-only `GEMINI_API_KEY`.
- `vitest.config.ts` — Configures Vitest to run `src/**/*.test.ts` with `@/*` path aliases.

#### Layer 1: Shared Core (`src/lib/`)
- `src/lib/types.ts` — All TypeScript interfaces (`UserProfile`, `SkillTreeWithStages`, `Workout`, `WorkoutSet`, `StageReadiness`, `ProgressionPoint`, `CoachPrescription`, etc.).
- `src/lib/validation.ts` — All Zod schemas (workouts, sets, bodyweight logs, Admin trees/stages, `/api/coach` request, and `coachOutputSchema` for Gemini structured output) + `formatZodError()`.
- `src/lib/progression-engine.ts` — Core calisthenics math: total load, e1RM, stage readiness %, deload detection, time-series chart builder, unit conversions (`kg`/`lb`), and deterministic fallback coach.
- `src/lib/seed-skills.ts` — TypeScript copy of the 5 starter skill trees (used in `/demo` and unit tests).
- `src/lib/demo-fixtures.ts` — Realistic 6-week sample workouts, sets, bodyweight history, and sample AI recommendation powering `/demo`.
- `src/lib/__tests__/progression-engine.test.ts` — Automated Vitest suite (6 test groups verifying math, readiness, soft-delete/warmup exclusion, deload triggers, chart ordering, and Zod schemas).

#### Layer 2: Database, Auth & Services (`supabase/`, `src/services/`, `src/app/api/`)
- `supabase/migrations/0001_initial_schema.sql` — Complete, idempotent SQL migration creating all 7 tables, indexes, `private.is_admin()`, triggers, `GRANT`s, RLS policies, and starter skill seeds.
- `src/middleware.ts` & `src/services/supabase/middleware.ts` — Runs before protected requests, refreshes Supabase Auth cookies via `@supabase/ssr`, and redirects unauthenticated visitors on `/app` to `/login`.
- `src/services/supabase/config.ts`, `client.ts`, `server.ts` — Safe config check + browser and server Supabase clients (using async `cookies()` in Next.js 15).
- `src/services/workouts.service.ts` — Typed CRUD for profiles, bodyweight logs, workouts, sets (including soft-delete + restore for Undo), and coaching history.
- `src/services/skills.service.ts` — Typed CRUD for reading official Skill Trees and performing Admin-only tree/stage mutations.
- `src/services/coach.service.ts` — Client wrapper calling `POST /api/coach`.
- `src/app/api/coach/route.ts` — Server-only Next.js Route Handler running Gemini 3.5 Flash Lite structured output and saving results to Postgres.

#### Layer 3: Pages & UI Components (`src/app/` & `src/components/`)
- `src/app/layout.tsx` & `src/app/globals.css` — Root HTML layout, dark cinema/athletic theme (`#080a0f`), Tailwind v4 setup.
- `src/app/page.tsx` — Marketing/portfolio landing page with CTAs to `/demo` and `/login`.
- `src/app/demo/page.tsx` — Zero-login 6-week interactive sandbox with in-memory state + live **Athlete ↔ Admin** role switcher.
- `src/app/login/page.tsx` — Supabase Auth Sign In / Create Account form.
- `src/app/app/page.tsx` — Authenticated live dashboard connecting `TrainingWorkspace` to real Supabase services.
- `src/components/TrainingWorkspace.tsx` — Unified shell housing navigation tabs, KPI cards, bodyweight logger, unit toggle, and Undo toast manager.
- `src/components/ProgressionChart.tsx` — Zero-dependency responsive SVG area/line chart with hover/tap tooltips and `Top Added` vs `Est. 1RM` toggle.
- `src/components/WorkoutLoggerPanel.tsx` & `RestTimer.tsx` — Fast mobile gym set logger + `90s / 120s / 180s` countdown timer.
- `src/components/SkillTreesPanel.tsx` — Visual progression ladders with readiness bars, benchmarks, cues, and quick-log / coach shortcuts.
- `src/components/CoachPanel.tsx` — Gemini AI Coach request form, structured prescription card, and saved coaching log.
- `src/components/AdminStudioPanel.tsx` — Admin-only Skill Tree & Stage builder (locked with clear explanation for standard Athletes).
- `src/components/ToastBanner.tsx` & `ConfirmDialog.tsx` — Safety nets (6-second Undo toast + confirmation modal for destructive Admin deletes).

---

## 4. How the Progression Engine Math Works (`src/lib/progression-engine.ts`)

Why standard gym apps break for weighted calisthenics: if you weigh **72.5 kg** and do a pull-up with **+25 kg**, you are lifting **97.5 kg**, not 25 kg! Standard barbell e1RM calculators ignore bodyweight and produce wildly inaccurate numbers.

### 1. Total System Load
$$\text{Total Load} = \max\left(5,\ \text{Bodyweight} + \text{Added Weight}\right)$$
- Positive `added_weight_kg` = dip belt / weighted vest (e.g., `+25 kg` → `97.5 kg` total).
- Negative `added_weight_kg` = resistance band assistance (e.g., `-10 kg` on Band-Assisted Muscle-Ups → `62.5 kg` total).

### 2. Calisthenics Epley Estimated 1RM
$$\text{Total e1RM} = \text{Total Load} \times \left(1 + \frac{\text{Reps}}{30}\right)$$
$$\text{Added-Weight e1RM} = \text{Total e1RM} - \text{Bodyweight}$$
- *Example:* At `75 kg` bodyweight, `5 reps` at `+25 kg` = `100 kg` total load → `Total e1RM = 100 × (1 + 5/30) = 116.7 kg` → **`+41.7 kg` estimated 1RM added weight** (`55.6%` of bodyweight).

### 3. Stage Readiness Score (`0–100%`)
For any skill stage (evaluating the last 12 active non-warmup, non-deleted working sets):
- **70% Best-Set Performance:**
  - `hold_seconds`: `actual_hold / target_hold`
  - `reps`: `actual_reps / target_reps`
  - `weighted_reps`: `65% × (actual_total_load / target_total_load) + 35% × (actual_reps / target_reps)`
- **30% Volume Consistency:** Fraction of `target_sets` where you met the load/rep/hold target **at or below `max_rpe`** (so grinding 1 ugly RPE 10 rep doesn't falsely unlock the next skill!).
- **Status Classification:**
  - `deload_suggested` if **Deload Signal** fires (`>= 4` recent working sets averaging **`RPE >= 9.2`**).
  - `ready_to_progress` if you achieved `>= target_sets` clean sets AND `readinessPct >= 95%`.
  - `close` if `readinessPct >= 75%`.
  - `building` otherwise.

---

## 5. Database Design & PostgreSQL Row-Level Security (RLS)

### Entity-Relationship Diagram

```mermaid
erDiagram
    profiles ||--o{ bodyweight_logs : "logs"
    profiles ||--o{ workouts : "records"
    workouts ||--o{ workout_sets : "contains"
    skill_trees ||--o{ skill_stages : "defines ladder"
    skill_trees ||--o{ workout_sets : "categorizes"
    skill_stages ||--o{ workout_sets : "targets stage"
    profiles ||--o{ coach_recommendations : "receives"
    skill_trees ||--o{ coach_recommendations : "analyzes"

    profiles {
        uuid user_id PK
        text display_name
        text role "admin | athlete"
        text preferred_unit "kg | lb"
        numeric default_bodyweight_kg
    }
    skill_trees {
        bigint id PK
        text slug UK
        text name
        text category "push | pull | static | strength"
    }
    skill_stages {
        bigint id PK
        bigint skill_tree_id FK
        smallint stage_order
        text name
        text metric_type "weighted_reps | reps | hold_seconds"
        smallint target_sets
        smallint target_reps
        smallint target_hold_seconds
        numeric target_added_weight_pct_bw
        numeric max_rpe
    }
    workouts {
        bigint id PK
        uuid user_id
        text title
        timestamptz performed_at
        numeric bodyweight_kg
        timestamptz deleted_at "nullable for Undo"
    }
    workout_sets {
        bigint id PK
        bigint workout_id FK
        uuid user_id
        bigint skill_tree_id FK
        bigint skill_stage_id FK
        numeric added_weight_kg
        smallint reps
        smallint hold_seconds
        numeric rpe
        boolean is_warmup
        timestamptz deleted_at "nullable for Undo"
    }
    coach_recommendations {
        bigint id PK
        uuid user_id
        bigint skill_tree_id FK
        text model_name
        text readiness_status
        numeric recommended_added_weight_kg
        smallint recommended_reps
        smallint recommended_hold_seconds
        text rationale
        text[] cues
        boolean deload_warning
    }
```

### Key Database Best Practices Used
1. **Sequential Primary Keys (`bigint generated always as identity`):** Faster B-tree inserts and smaller indexes than random UUIDv4 primary keys.
2. **Explicit Foreign-Key & Partial Indexes:** PostgreSQL doesn't auto-index foreign keys—we indexed every FK (`workout_id`, `skill_tree_id`, `skill_stage_id`, `user_id`) and used partial indexes (`where deleted_at is null`) so active queries stay fast.
3. **Soft Deletes (`deleted_at timestamptz`):** Clicking delete on a set or workout sets `deleted_at = now()` instead of immediately erasing the row. Clicking **Undo** in the 6-second toast simply sets `deleted_at = null`—zero accidental data loss at the gym!
4. **Auto-Profile Trigger (`on_auth_user_created`):** Whenever someone signs up via Supabase Auth, PostgreSQL automatically inserts their `public.profiles` row with `role = 'athlete'`.

### How Security Actually Works (3 Layers of Defense)

1. **Table Privileges (`GRANT ... TO authenticated`):**
   - Controls *which Postgres roles can talk to a table at all*.
   - We granted table access **only** to `authenticated` (signed-in users) and **never** to `anon` (logged-out public visitors).
2. **Row-Level Security (`ENABLE ROW LEVEL SECURITY` + Policies):**
   - Controls *which specific rows* a signed-in user can read or write:
     - On `workouts`, `workout_sets`, `bodyweight_logs`, and `coach_recommendations`: `user_id = (select auth.uid())` — User A can **never** read, edit, or delete User B's rows, even if someone manually crafts an HTTP request with browser DevTools!
     - On `skill_trees` and `skill_stages`: `SELECT` is allowed for all signed-in users (`to authenticated using (true)`), while `INSERT / UPDATE / DELETE` require `(select private.is_admin())`!
   - *Performance note:* Wrapping `auth.uid()` and `private.is_admin()` inside `(select ...)` tells PostgreSQL to evaluate the check **once per query** instead of repeating it on every row.
   - *Non-exposed `private` schema:* Helper functions live in `private` (not exposed over Supabase's REST API) with `set search_path = ''` to prevent search-path injection.
3. **Anti-Privilege-Escalation Trigger (`trg_prevent_role_self_escalation`):**
   - Users are allowed to `UPDATE` their own `profiles` row (e.g., switching `kg` ↔ `lb` or updating bodyweight).
   - Without a safeguard, a clever attacker could send `UPDATE profiles SET role = 'admin'` from the browser console!
   - Our `BEFORE UPDATE` trigger inspects `new.role is distinct from old.role`: if the caller is a logged-in non-admin (`auth.uid() is not null and not private.is_admin()`), PostgreSQL **rejects the transaction**. Only direct SQL Editor superuser access (where `auth.uid() is null`) or an existing Admin can promote a user!

---

## 6. How the Gemini AI Coach Works End-to-End (`POST /api/coach`)

```mermaid
sequenceDiagram
    actor User as Athlete (Browser)
    participant UI as CoachPanel.tsx
    participant API as Next.js /api/coach (Server)
    participant DB as Supabase Postgres (RLS)
    participant Engine as src/lib/progression-engine
    participant Gemini as Google Gemini 3.5 Flash Lite

    User->>UI: Picks Skill Tree + Clicks Generate
    UI->>API: POST /api/coach (JSON + Auth Cookie)
    API->>API: Validate input with coachRequestSchema (Zod)
    API->>DB: Verify auth.getUser() & fetch skill stages + recent sets
    API->>Engine: Compute readinessPct, best sets & deloadSignal
    API->>Gemini: generateText() + Output.object(coachOutputSchema)
    alt Gemini API succeeds
        Gemini-->>API: Strictly typed JSON prescription
    else Key missing or API error
        API->>Engine: buildDeterministicCoachPrescription() fallback
    end
    API->>DB: INSERT into coach_recommendations (RLS: own user_id)
    API-->>UI: Typed CoachPrescription JSON
    UI-->>User: Renders Next-Session Target Card + Cues
```

### Why Grounding + Structured Output Is Production-Grade AI Engineering
- **Never trust an LLM to do raw database math:** First, our deterministic `src/lib/progression-engine.ts` computes the exact readiness %, recent best sets, and RPE fatigue signal. We feed those verified facts into Gemini's prompt so Gemini acts as a *coach interpreting real data*, not guessing numbers.
- **Never parse raw LLM markdown with regex:** Using Vercel AI SDK's `Output.object({ schema: coachOutputSchema })` forces Gemini to return valid JSON matching our exact Zod types (`recommendedSets`, `recommendedAddedWeightKg`, `targetRpe`, `cues[]`, `deloadWarning`).
- **Graceful Degradation:** If `GEMINI_API_KEY` is missing or hits a free-tier rate limit, the route seamlessly falls back to `buildDeterministicCoachPrescription()` and transparently labels the card (`Gemini · gemini-3.5-flash-lite` vs `Rules Engine Preview`).

---

## 7. Security, Secrets & Cloud Deployment Pipeline

### Environment Variables: Public Config vs. Server-Only Secrets

| Variable | Prefix | Visible to Browser? | Where It Lives | Security Boundary |
| :--- | :--- | :---: | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `NEXT_PUBLIC_` | Yes (Config) | `.env.local` & Vercel (unlocked) | Public project endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `NEXT_PUBLIC_` | Yes (Config) | `.env.local` & Vercel (unlocked) | Publishable key — strictly guarded by Postgres RLS! |
| `GEMINI_API_KEY` | *(none)* | **NEVER** (Secret) | `.env.local` & Vercel (**locked Secret**) | Read strictly inside server-side `/api/coach` |

### Continuous Deployment Flow (`GitHub → Vercel`)
1. You edit code locally → run `npm test`, `npm run typecheck`, `npm run build`.
2. You run `git add`, `git commit`, `git push origin main`.
3. GitHub notifies Vercel automatically via webhook.
4. Vercel clones your repo, injects your Vercel Environment Variables, runs `next build`, and atomically swaps live traffic to the new deployment at `https://cameo-creatine.vercel.app` (zero downtime, instant rollback available!).

### Real Production Gotchas We Solved Together (Great to Remember!)
1. **Supabase Dashboard URL vs. Project API URL:** The browser URL (`https://supabase.com/dashboard/project/<ref>`) is only the admin website. Your app must talk to `https://<ref>.supabase.co`.
2. **Model Deprecation & New `AQ.` AI Studio Keys:** In 2026 Google migrated Google AI Studio keys from legacy `AIza...` to `AQ.` authorization keys and retired `gemini-2.5-flash` for new projects in favor of `gemini-3.5-flash-lite`. Testing the live endpoint directly caught the exact `404` model retirement error!
3. **Table `GRANT`s vs. RLS in Modern Supabase:** Creating a table in Supabase SQL Editor does not always auto-grant `SELECT/INSERT/UPDATE/DELETE` to `authenticated`—you need **both** `GRANT` (table-level door) and `RLS` (row-level lock).
4. **Vercel Environment Variable Rules:** Env var keys cannot contain spaces (`GEMINI_API_KEY`, not `Gemini API Key`), and `NEXT_PUBLIC_*` variables are Config (unlocked) while server keys should be Secrets (locked).
5. **Production Auth Redirect URLs:** Supabase Auth requires your production Vercel domain in **Authentication → URL Configuration** (`Site URL` + `Redirect URLs`) so production auth callbacks work securely.

---

## 8. Maintaining, Extending & Explaining This Project in Interviews

### Daily Dev Commands
```powershell
cd "C:\Users\dujang\Desktop\Personal Projects\cameo-creatine"
npm run dev        # Start local dev server at http://localhost:3000
npm test           # Run Vitest unit tests (src/lib/)
npm run typecheck  # Verify strict TypeScript types (tsc --noEmit)
npm run build      # Simulate exact Vercel production build + ESLint
```

### Adding More Advanced Calisthenics Skills (Zero Code Needed!)
Sign in as your **`ADMIN`** account → open **Admin Studio**:
- **Add New Skill Tree:** e.g., `Planche` (*Static Hold*), `One-Arm Pull-Up` (*Pull Skill*), or `Human Flag` (*Static Hold*).
- **Append Progression Stages:** e.g., `Tuck Planche` (`4×15s`), `Adv. Tuck Planche` (`4×12s`), `Straddle Planche` (`4×10s`), `Full Planche` (`3×8s`).
- Because everything lives in PostgreSQL (`skill_trees` + `skill_stages`), the Overview charts, Workout Logger, Readiness Engine, and Gemini AI Coach automatically support any new movement you create!

### How to Explain CameoCreatine in a Technical Interview (Cheat Sheet)
If an interviewer asks *"Walk me through a full-stack project you built"*, hit these 5 points:
1. **Problem & Domain:** *"I train weighted calisthenics and wanted to transition into skills like HSPU, Muscle-Ups, and Front Lever—standard gym apps ignore bodyweight in e1RM math and don't track isometric skill ladders."*
2. **Shared TypeScript Architecture:** *"I put all domain math—total-load e1RM, readiness percentages, deload detection, and Zod validation—into one pure `src/lib/` module shared by both React forms and Next.js server routes, backed by Vitest unit tests so frontend and backend rules never drift."*
3. **Database-Enforced Security:** *"Instead of frontend-only role checks, I modeled 7 relational Postgres tables in Supabase with Row-Level Security isolating athlete logs per `auth.uid()`, restricting official skill-tree authoring to Admins via a non-exposed `private.is_admin()` helper, and adding a Postgres trigger to block role self-escalation."*
4. **Structured AI Integration:** *"I built a server-only `/api/coach` endpoint using the Vercel AI SDK and Gemini 3.5 Flash Lite. Rather than trusting an LLM with raw math or parsing free text, I ground the prompt in my deterministic progression engine and enforce a strict Zod schema with `Output.object()`, keeping `GEMINI_API_KEY` off the client and falling back cleanly to the rules engine if unavailable."*
5. **UX & Cloud Hygiene:** *"I designed it mobile-first with a rest timer, soft-delete Undo toasts for accidental gym taps, a zero-login `/demo` mode with a role switcher for portfolio visitors, and automated GitHub → Vercel deployments with strict secret scoping."*
