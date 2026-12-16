import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Dumbbell,
  Flame,
  Lock,
  Sparkles,
  TrendingUp,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#080a0f] text-zinc-100">
      {/* Navbar */}
      <header className="border-b border-zinc-800/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 text-zinc-950">
              <Dumbbell className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white">
              CameoCreatine
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/demo"
              className="rounded-xl border border-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-900 sm:text-sm"
            >
              Interactive Demo
            </Link>
            <Link
              href="/login"
              className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-300 sm:text-sm"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Next.js · TypeScript · Supabase RLS · Gemini AI Coach
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Master weighted calisthenics &amp; unlock{" "}
              <span className="text-emerald-400">HSPU, Muscle-Up &amp; Front Lever</span>.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-400">
              CameoCreatine combines total-load calisthenics math (bodyweight + belt/band
              load), structured skill progression ladders, strength charts, and a
              server-side Gemini AI Coach that prescribes your exact working weight and
              next unlock timeline.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/demo"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-300"
              >
                <Flame className="h-4 w-4" />
                Explore 6-Week Interactive Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-zinc-800"
              >
                Start Tracking Free
              </Link>
            </div>
          </div>

          {/* Preview Card */}
          <div className="rounded-3xl border border-zinc-800 bg-gradient-to-b from-zinc-900/90 to-zinc-950 p-6 shadow-2xl lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Sample Gemini Prescription
              </span>
              <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                92% Ready
              </span>
            </div>

            <p className="text-lg font-extrabold text-white">
              Weighted Pull-Up · Intermediate (+35% BW)
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] uppercase text-zinc-500">Target</p>
                <p className="mt-1 font-mono text-base font-extrabold text-white">4×5</p>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] uppercase text-zinc-500">Added Load</p>
                <p className="mt-1 font-mono text-base font-extrabold text-emerald-300">
                  +25.5 kg
                </p>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] uppercase text-zinc-500">Effort</p>
                <p className="mt-1 font-mono text-base font-extrabold text-amber-300">
                  RPE 8.5
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {[
                { label: "Weighted Pull-Up (+35% BW)", pct: 92 },
                { label: "Chest-to-Wall HeSPU", pct: 78 },
                { label: "Adv. Tuck Front Lever", pct: 74 },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-300">{bar.label}</span>
                    <span className="font-mono font-bold text-emerald-300">{bar.pct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Engineering Pillars */}
        <section className="mt-20 grid gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-6">
            <TrendingUp className="mb-3 h-6 w-6 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              Shared TypeScript Progression Engine
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              One unit-tested module (`src/lib/progression-engine.ts`) powers total-load
              e1RM, band-assisted math, stage readiness %, deload detection, and Zod
              validation across client and server.
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-6">
            <Bot className="mb-3 h-6 w-6 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              Server-Side Gemini Structured Coach
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Uses the Vercel AI SDK + Google Gemini with strict Zod JSON output to
              prescribe exact working kg, reps/holds, and next-skill timelines—keeping
              `GEMINI_API_KEY` strictly server-only.
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-6">
            <Lock className="mb-3 h-6 w-6 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              Postgres RLS + Extensible Admin Studio
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Athlete logs are strictly isolated per user in PostgreSQL RLS. Admins can
              add future advanced trees (Planche, One-Arm Pull-Up, 90° HSPU) right from
              Admin Studio with anti-escalation triggers.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
