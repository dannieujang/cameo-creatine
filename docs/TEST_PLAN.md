# CameoCreatine — QA Test Plan & Quality Assurance Strategy

## 1. Objective & Scope

This Test Plan defines the automated and manual verification strategy for **CameoCreatine** (`https://cameo-creatine.vercel.app`), a full-stack weighted calisthenics & skill progression web application backed by Next.js, TypeScript, Supabase (PostgreSQL + Auth + RLS), and Google Gemini (`gemini-3.5-flash-lite`).

### In Scope
- Core calisthenics math & validation (`src/lib/`): total system load, Epley e1RM, stage readiness %, high-RPE deload detection, `kg/lb` conversion, and Zod schemas.
- Functional UI workflows across desktop and mobile (`390×844`): navigation, unit toggle, workout set logging, soft-delete + 6-second Undo recovery, Skill Trees, and Admin Studio.
- Backend API contract & exception handling (`POST /api/coach`): Zod validation (`400`), structured Gemini JSON output (`200`), fallback to deterministic Rules Engine, and graceful UI handling on `500` failures.
- Database security & authorization (Supabase Auth + PostgreSQL RLS): per-athlete row isolation, Admin-only Skill Tree mutations, and client role self-escalation prevention.

---

## 2. Test Pyramid & Automation Strategy

| Layer | Tooling | Runs In CI? | What It Catches |
| :--- | :--- | :---: | :--- |
| **Static Analysis** | TypeScript (`tsc --noEmit`) + ESLint | Yes (every push) | Type mismatches, missing null checks, unused code, Next.js anti-patterns |
| **Unit Tests** | Vitest (`src/lib/__tests__/`) | Yes (every push) | Math regressions (e1RM, readiness %, deload signals), schema validation bugs |
| **E2E & API Contract** | Playwright (`e2e/cameo-creatine.spec.ts`) | Yes (every push) | Broken UI flows, Undo failures, console/hydration errors, API 400/500 handling, mobile overflow |
| **Live Production & RLS QA** | Manual Staging / Production Checklist | Pre-release | Real Supabase Auth cookies, two-account Postgres RLS isolation, live Gemini API quota & model availability |

---

## 3. Structured Test Case Matrix

| ID | Area | Preconditions | Test Steps | Expected Result | Mode |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Landing & Demo Load | App running | Visit `/` → click **Explore 6-Week Interactive Demo** | Navigates to `/demo`; displays `72.5 kg` latest BW, SVG progression chart, and **zero** console/hydration errors | Automated (`Playwright`) |
| **TC-02** | Unit Conversion | On `/demo` | Toggle `lb` → verify BW → toggle `kg` | Updates `72.5 kg` → `159.8 lb` → `72.5 kg` cleanly across header & charts | Automated (`Playwright`) |
| **TC-03** | Workout Logger & Undo | On `/demo` → **Log Workout** | Click **Log Set** → click **Delete set** → click **Undo** toast | Set count increases by 1, decreases by 1 on delete with Undo toast, restores cleanly on Undo | Automated (`Playwright`) |
| **TC-04** | Role-Based UI (Admin vs. Athlete) | On `/demo` | Open **Admin Studio** as Athlete → switch to **Admin (Coach)** → add `Planche` tree → check **Skill Trees** | Athlete sees lock screen; Admin creates `Planche` and it renders in Skill Trees | Automated (`Playwright`) |
| **TC-05** | `/api/coach` Contract | Server running | `POST /api/coach` with `bodyweightKg: 10`, then with valid demo payload | Invalid payload returns `400` with Zod error; valid payload returns `200` with typed prescription | Automated (`Playwright`) |
| **TC-06** | AI UI & Exception Handling | On `/demo` → **Gemini Coach** | Intercept `/api/coach` with mocked `gemini-3.5-flash-lite` 200, then mocked `500` | Displays `Gemini · gemini-3.5-flash-lite` badge on 200; displays clean inline error banner on 500 with zero JS crash | Automated (`Playwright`) |
| **TC-07** | Mobile Responsiveness | Viewport `390×844` | Visit `/demo` and **Log Workout** | Zero horizontal document overflow (`scrollWidth <= innerWidth + 2`); primary buttons remain accessible | Automated (`Playwright`) |
| **TC-08** | Calisthenics Math & Edge Cases | Pure module | Run `npm test` (`progression-engine.test.ts`) | Verifies `+belt` and `-band` loads, Epley e1RM, warmup/soft-delete exclusion, RPE `>= 9.2` deload signal | Automated (`Vitest`) |
| **TC-09** | Multi-User Postgres RLS Isolation | 2 real Supabase accounts (Account A & B) | Log workout on Account A → query `workouts` & `workout_sets` from Account B | Account B receives 0 rows from Account A; direct update/delete returns permission error | Manual (Production) |
| **TC-10** | Privilege Escalation Guard | Standard `athlete` account | Attempt `supabase.from('profiles').update({ role: 'admin' })` from browser | Rejected by PostgreSQL trigger `trg_prevent_role_self_escalation` (`Only an Admin can change user roles.`) | Manual (Production) |
| **TC-11** | Admin-Only Skill Tree Mutation | Standard `athlete` vs. `admin` account | Attempt `INSERT` into `skill_trees` as Athlete vs. Admin | Blocked by Postgres RLS (`42501`) for Athlete; succeeds and persists for Admin | Manual (Production) |
| **TC-12** | Live Gemini Production Smoke | Deployed on Vercel with `GEMINI_API_KEY` | Open `/demo` & `/app` → **Gemini Coach** → click Generate | Returns `HTTP 200` with badge `GEMINI · GEMINI-3.5-FLASH-LITE` and tendon-safe kg prescription | Manual (Production) |

---

## 4. Risk & Exception-Handling Register

| Risk | Impact | Mitigation & Verification |
| :--- | :--- | :--- |
| **Timezone Hydration Mismatch (React #418)** | Console errors / broken SSR hydration between UTC servers and UTC+8 browsers | All `toLocaleDateString()` calls explicitly pass `timeZone: "UTC"`; enforced via Playwright console error guard |
| **LLM Model Retirement / API Outage** | Coach feature breaks when provider deprecates a model or hits rate limits | Server logs failure (`console.error`) and falls back gracefully to deterministic Rules Engine (`buildDeterministicCoachPrescription`) |
| **Client-Side Role Spoofing** | Standard user modifies frontend JS to access Admin Studio | Enforced in PostgreSQL RLS (`private.is_admin()`) + `BEFORE UPDATE` trigger blocking self-escalation |
| **Accidental Taps at the Gym** | User accidentally deletes a logged workout or set on a phone | Soft-delete (`deleted_at`) + 6-second **Undo** toast; confirmation modals (`ConfirmDialog`) on destructive Admin actions |
| **Secret Key Leakage** | Exposing `GEMINI_API_KEY` in client bundle or Git history | No `NEXT_PUBLIC_` prefix on `GEMINI_API_KEY`; `.env.local` in `.gitignore`; Vercel stores it as a locked Secret |

---

## 5. Defect Report Template (Bug Tracking Standard)

When logging a defect for developers, use this structure:

```markdown
**Bug ID:** BUG-XXX
**Severity / Priority:** High / Medium / Low
**Environment:** Production (Vercel) | Local | Browser & Viewport (e.g., Chrome 131, 390×844)
**Summary:** Concise 1-line description of the defect

**Steps to Reproduce:**
1. Navigate to ...
2. Click ...
3. Observe ...

**Expected Result:** What should happen per spec/test case
**Actual Result:** Exact observed behavior (include HTTP status / console error / screenshot)
**Root Cause / Notes:** Suspected component, API route, or SQL policy
```

---

## 6. Running the Suite Locally

```powershell
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm test            # Vitest unit tests
npm run build       # Production Next.js build
npm run test:e2e    # Playwright headless Chromium E2E tests
npm run test:e2e:headed # Watch Playwright click through the app live!
```
