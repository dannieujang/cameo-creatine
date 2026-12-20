"use client";

import Link from "next/link";
import {
  Activity,
  Bot,
  Dumbbell,
  Flame,
  LogOut,
  Scale,
  Shield,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildProgressionSeries,
  formatWeight,
  getActiveWorkingSets,
  getActiveWorkouts,
  getSkillTreeProgress,
} from "@/lib/progression-engine";
import type {
  BodyweightLog,
  CoachPrescription,
  MetricType,
  SavedCoachRecommendation,
  SkillCategory,
  SkillTreeWithStages,
  UserProfile,
  WeightUnit,
  Workout,
  WorkoutSet,
} from "@/lib/types";
import { bodyweightLogSchema, formatZodError } from "@/lib/validation";
import { AdminStudioPanel } from "./AdminStudioPanel";
import { CoachPanel } from "./CoachPanel";
import { ProgressionChart } from "./ProgressionChart";
import { SkillTreesPanel } from "./SkillTreesPanel";
import { ToastBanner, type ToastMessage } from "./ToastBanner";
import { WorkoutLoggerPanel } from "./WorkoutLoggerPanel";

type ActiveTab = "overview" | "log" | "skills" | "coach" | "admin";

interface TrainingWorkspaceProps {
  profile: UserProfile;
  trees: SkillTreeWithStages[];
  bodyweightLogs: BodyweightLog[];
  workouts: Workout[];
  sets: WorkoutSet[];
  recommendations: SavedCoachRecommendation[];
  demoMode?: boolean;
  bannerExtra?: React.ReactNode;
  onSignOut?: () => Promise<void>;
  onChangeUnit: (unit: WeightUnit) => Promise<void>;
  onLogBodyweight: (weightKg: number, note?: string | null) => Promise<void>;
  onCreateWorkout: (input: {
    title: string;
    bodyweight_kg: number;
    notes?: string | null;
  }) => Promise<Workout>;
  onSoftDeleteWorkout: (workout: Workout) => Promise<void>;
  onRestoreWorkout: (workout: Workout) => Promise<void>;
  onAddSet: (input: {
    workout_id: number;
    skill_tree_id: number;
    skill_stage_id: number;
    set_number: number;
    added_weight_kg: number;
    reps: number | null;
    hold_seconds: number | null;
    rpe: number | null;
    is_warmup: boolean;
  }) => Promise<void>;
  onSoftDeleteSet: (set: WorkoutSet) => Promise<void>;
  onRestoreSet: (set: WorkoutSet) => Promise<void>;
  onCoachGenerated?: (
    prescription: CoachPrescription,
    treeId: number,
    stageId: number | null,
  ) => void;
  onCreateTree: (input: {
    name: string;
    slug: string;
    category: SkillCategory;
    description: string;
  }) => Promise<void>;
  onDeleteTree: (treeId: number) => Promise<void>;
  onCreateStage: (input: {
    skill_tree_id: number;
    stage_order: number;
    name: string;
    metric_type: MetricType;
    target_sets: number;
    target_reps: number | null;
    target_hold_seconds: number | null;
    target_added_weight_pct_bw: number | null;
    max_rpe: number;
    form_cues: string;
    prerequisite_note?: string | null;
  }) => Promise<void>;
  onDeleteStage: (stageId: number) => Promise<void>;
}

export function TrainingWorkspace({
  profile,
  trees,
  bodyweightLogs,
  workouts,
  sets,
  recommendations,
  demoMode = false,
  bannerExtra,
  onSignOut,
  onChangeUnit,
  onLogBodyweight,
  onCreateWorkout,
  onSoftDeleteWorkout,
  onRestoreWorkout,
  onAddSet,
  onSoftDeleteSet,
  onRestoreSet,
  onCoachGenerated,
  onCreateTree,
  onDeleteTree,
  onCreateStage,
  onDeleteStage,
}: TrainingWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [chartTreeId, setChartTreeId] = useState<number>(trees[0]?.id ?? 0);
  const [loggerTarget, setLoggerTarget] = useState<{
    treeId: number | null;
    stageId: number | null;
  }>({ treeId: null, stageId: null });
  const [coachTarget, setCoachTarget] = useState<{
    treeId: number | null;
    stageId: number | null;
  }>({ treeId: null, stageId: null });

  const latestBw = bodyweightLogs[0]?.weight_kg ?? profile.default_bodyweight_kg ?? 72.5;
  const [bwInput, setBwInput] = useState<string>(String(latestBw));
  const [bwError, setBwError] = useState<string | null>(null);
  const [savingBw, setSavingBw] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (next: Omit<ToastMessage, "id">) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ ...next, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  };

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const unit = profile.preferred_unit;
  const activeWorkouts = useMemo(() => getActiveWorkouts(workouts), [workouts]);
  const workingSets = useMemo(() => getActiveWorkingSets(sets), [sets]);

  const allProgress = useMemo(
    () => trees.map((t) => getSkillTreeProgress(t, sets, latestBw, unit)),
    [trees, sets, latestBw, unit],
  );

  const readyToLevelUpCount = useMemo(
    () =>
      allProgress.filter((p) => p.activeReadiness?.status === "ready_to_progress").length,
    [allProgress],
  );

  const chartTree = useMemo(
    () => trees.find((t) => t.id === chartTreeId) ?? trees[0] ?? null,
    [trees, chartTreeId],
  );

  const chartSeries = useMemo(() => {
    if (!chartTree) return [];
    return buildProgressionSeries(sets, workouts, chartTree.id);
  }, [chartTree, sets, workouts]);

  const chartMetricType: MetricType =
    chartTree?.stages[0]?.metric_type ?? "weighted_reps";

  const handleBwSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number.parseFloat(bwInput);
    const parsed = bodyweightLogSchema.safeParse({ weight_kg: val });
    if (!parsed.success) {
      setBwError(formatZodError(parsed.error).summary);
      return;
    }

    setSavingBw(true);
    setBwError(null);
    try {
      await onLogBodyweight(parsed.data.weight_kg);
      showToast({
        text: `Logged bodyweight: ${formatWeight(parsed.data.weight_kg, unit)}`,
        tone: "success",
      });
    } catch (err) {
      setBwError(err instanceof Error ? err.message : "Could not log bodyweight.");
    } finally {
      setSavingBw(false);
    }
  };

  const tabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <TrendingUp className="h-4 w-4" /> },
    { id: "log", label: "Log Workout", icon: <Dumbbell className="h-4 w-4" /> },
    { id: "skills", label: "Skill Trees", icon: <Flame className="h-4 w-4" /> },
    { id: "coach", label: "Gemini Coach", icon: <Bot className="h-4 w-4" /> },
    { id: "admin", label: "Admin Studio", icon: <Shield className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#080a0f] pb-20 text-zinc-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#080a0f]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 text-zinc-950">
                <Dumbbell className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold tracking-tight text-white">
                    CameoCreatine
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      profile.role === "admin"
                        ? "bg-amber-400/15 text-amber-300"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    <Shield className="h-2.5 w-2.5" />
                    {profile.role}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  {profile.display_name} · BW {formatWeight(latestBw, unit)}
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              {/* kg / lb Toggle (defaults to kg) */}
              <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-900 p-0.5">
                {(["kg", "lb"] as WeightUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onChangeUnit(u)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold uppercase transition ${
                      unit === u
                        ? "bg-emerald-400 text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>

              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              )}
            </div>
          </div>

          {bannerExtra && <div className="mt-3">{bannerExtra}</div>}

          {/* Primary Navigation Tabs */}
          <nav className="no-scrollbar mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                  activeTab === tab.id
                    ? "bg-emerald-400 text-zinc-950 shadow"
                    : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Active Tab Content */}
      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* KPI Row */}
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                <p className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                  <Scale className="h-3.5 w-3.5 text-emerald-400" /> Bodyweight
                </p>
                <p className="mt-2 font-mono text-2xl font-extrabold text-white">
                  {formatWeight(latestBw, unit)}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Powers %BW &amp; total-load e1RM
                </p>
              </div>

              <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                <p className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                  <Activity className="h-3.5 w-3.5 text-emerald-400" /> Sessions Logged
                </p>
                <p className="mt-2 font-mono text-2xl font-extrabold text-white">
                  {activeWorkouts.length}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {workingSets.length} working sets total
                </p>
              </div>

              <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                <p className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                  <Flame className="h-3.5 w-3.5 text-amber-400" /> Skill Trees
                </p>
                <p className="mt-2 font-mono text-2xl font-extrabold text-white">
                  {trees.length}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {readyToLevelUpCount} ready to level up
                </p>
              </div>

              <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                <p className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" /> AI Coaching
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("coach")}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-zinc-950 hover:bg-emerald-300"
                >
                  Ask Gemini Coach →
                </button>
                <p className="mt-1.5 text-[11px] text-zinc-500">
                  {recommendations.length} saved prescriptions
                </p>
              </div>
            </div>

            {/* Chart + Bodyweight Quick Log */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="min-w-0 space-y-3 lg:col-span-8">
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                  {trees.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setChartTreeId(t.id)}
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                        chartTree?.id === t.id
                          ? "bg-white text-zinc-950"
                          : "border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-white"
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>

                {chartTree && (
                  <ProgressionChart
                    title={chartTree.name}
                    points={chartSeries}
                    metricType={chartMetricType}
                    unit={unit}
                  />
                )}
              </div>

              {/* Right Column: Bodyweight Logger + Top Skill Snapshots */}
              <div className="min-w-0 space-y-4 lg:col-span-4">
                <form
                  onSubmit={handleBwSubmit}
                  className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5"
                >
                  <h2 className="text-sm font-bold text-white">Log Morning Bodyweight</h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Keeps your weighted %BW and e1RM math accurate.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        step="0.1"
                        min={30}
                        max={250}
                        value={bwInput}
                        onChange={(e) => setBwInput(e.target.value)}
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pr-9 pl-3 font-mono text-sm font-bold text-white outline-none focus:border-emerald-400"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-zinc-500">
                        kg
                      </span>
                    </div>
                    <button
                      type="submit"
                      disabled={savingBw}
                      className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-300 disabled:opacity-50"
                    >
                      {savingBw ? "..." : "Save"}
                    </button>
                  </div>
                  {bwError && <p className="mt-2 text-xs text-rose-400">{bwError}</p>}
                </form>

                <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-white">Skill Readiness</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("skills")}
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                    >
                      View all →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {allProgress.slice(0, 5).map((prog) => (
                      <div key={prog.tree.id}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate font-semibold text-zinc-200">
                            {prog.tree.name}
                          </span>
                          <span className="font-mono font-bold text-emerald-300">
                            {prog.activeReadiness?.readinessPct ?? 0}%
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-zinc-500">
                          {prog.currentStage?.name ?? "No stages"}
                        </p>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${prog.activeReadiness?.readinessPct ?? 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "log" && (
          <WorkoutLoggerPanel
            trees={trees}
            workouts={workouts}
            sets={sets}
            bodyweightKg={latestBw}
            unit={unit}
            preselectedTreeId={loggerTarget.treeId}
            preselectedStageId={loggerTarget.stageId}
            onCreateWorkout={async (input) => {
              const created = await onCreateWorkout(input);
              showToast({ text: `Started "${created.title}"`, tone: "success" });
              return created;
            }}
            onAddSet={async (input) => {
              await onAddSet(input);
              showToast({ text: "Set logged!", tone: "success" });
            }}
            onSoftDeleteSet={async (s) => {
              await onSoftDeleteSet(s);
              showToast({
                text: "Removed set",
                onUndo: () => onRestoreSet(s),
              });
            }}
            onSoftDeleteWorkout={async (w) => {
              await onSoftDeleteWorkout(w);
              showToast({
                text: `Removed session "${w.title}"`,
                onUndo: () => onRestoreWorkout(w),
              });
            }}
          />
        )}

        {activeTab === "skills" && (
          <SkillTreesPanel
            trees={trees}
            sets={sets}
            bodyweightKg={latestBw}
            unit={unit}
            onQuickLogStage={(tId, sId) => {
              setLoggerTarget({ treeId: tId, stageId: sId });
              setActiveTab("log");
            }}
            onAskCoachForTree={(tId, sId) => {
              setCoachTarget({ treeId: tId, stageId: sId });
              setActiveTab("coach");
            }}
          />
        )}

        {activeTab === "coach" && (
          <CoachPanel
            trees={trees}
            sets={sets}
            recommendations={recommendations}
            bodyweightKg={latestBw}
            unit={unit}
            demoMode={demoMode}
            initialTreeId={coachTarget.treeId}
            initialStageId={coachTarget.stageId}
            onRecommendationGenerated={(prescription, tId, sId) => {
              onCoachGenerated?.(prescription, tId, sId);
              showToast({
                text:
                  prescription.source === "gemini"
                    ? "Gemini Coach prescription generated!"
                    : "Rules Engine prescription ready!",
                tone: "success",
              });
            }}
          />
        )}

        {activeTab === "admin" && (
          <AdminStudioPanel
            role={profile.role}
            trees={trees}
            onCreateTree={async (input) => {
              await onCreateTree(input);
              showToast({ text: `Created skill tree "${input.name}"`, tone: "success" });
            }}
            onDeleteTree={async (id) => {
              await onDeleteTree(id);
              showToast({ text: "Deleted skill tree" });
            }}
            onCreateStage={async (input) => {
              await onCreateStage(input);
              showToast({ text: `Added stage "${input.name}"`, tone: "success" });
            }}
            onDeleteStage={async (id) => {
              await onDeleteStage(id);
              showToast({ text: "Removed progression stage" });
            }}
          />
        )}
      </main>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
