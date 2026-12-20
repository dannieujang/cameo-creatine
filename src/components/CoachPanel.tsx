"use client";

import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatWeight, getSkillTreeProgress } from "@/lib/progression-engine";
import type {
  CoachPrescription,
  SavedCoachRecommendation,
  SkillTreeWithStages,
  WeightUnit,
  WorkoutSet,
} from "@/lib/types";
import { requestCoachPrescription } from "@/services/coach.service";

interface CoachPanelProps {
  trees: SkillTreeWithStages[];
  sets: WorkoutSet[];
  recommendations: SavedCoachRecommendation[];
  bodyweightKg: number;
  unit: WeightUnit;
  demoMode?: boolean;
  initialTreeId?: number | null;
  initialStageId?: number | null;
  onRecommendationGenerated?: (prescription: CoachPrescription, treeId: number, stageId: number | null) => void;
}

export function CoachPanel({
  trees,
  sets,
  recommendations,
  bodyweightKg,
  unit,
  demoMode = false,
  initialTreeId,
  initialStageId,
  onRecommendationGenerated,
}: CoachPanelProps) {
  const [treeId, setTreeId] = useState<number>(initialTreeId ?? trees[0]?.id ?? 0);
  const selectedTree = useMemo(
    () => trees.find((t) => t.id === treeId) ?? trees[0] ?? null,
    [trees, treeId],
  );

  const treeProgress = useMemo(() => {
    if (!selectedTree) return null;
    return getSkillTreeProgress(selectedTree, sets, bodyweightKg, unit);
  }, [selectedTree, sets, bodyweightKg, unit]);

  const [stageId, setStageId] = useState<number>(
    initialStageId ?? treeProgress?.currentStage?.id ?? selectedTree?.stages[0]?.id ?? 0,
  );
  const [goalNote, setGoalNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<CoachPrescription | null>(null);

  useEffect(() => {
    if (initialTreeId) setTreeId(initialTreeId);
  }, [initialTreeId]);

  useEffect(() => {
    if (initialStageId) {
      setStageId(initialStageId);
    } else if (treeProgress?.currentStage) {
      setStageId(treeProgress.currentStage.id);
    }
  }, [initialStageId, treeProgress]);

  const activeStage =
    selectedTree?.stages.find((s) => s.id === stageId) ??
    treeProgress?.currentStage ??
    selectedTree?.stages[0] ??
    null;

  const activeReadiness =
    treeProgress?.stageReadiness.find((r) => r.stageId === activeStage?.id) ??
    treeProgress?.activeReadiness ??
    null;

  const nextStage = useMemo(() => {
    if (!selectedTree || !activeStage) return null;
    const idx = selectedTree.stages.findIndex((s) => s.id === activeStage.id);
    return idx >= 0 && idx + 1 < selectedTree.stages.length
      ? selectedTree.stages[idx + 1]
      : null;
  }, [selectedTree, activeStage]);

  const handleAskCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTree || !activeStage || !activeReadiness) return;

    setLoading(true);
    setError(null);
    try {
      const stageSets = sets
        .filter((s) => s.deleted_at === null && !s.is_warmup && s.skill_stage_id === activeStage.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 12);

      const prescription = await requestCoachPrescription({
        skillTreeId: selectedTree.id,
        focusStageId: activeStage.id,
        bodyweightKg,
        goalNote,
        demoPayload: demoMode
          ? {
              treeName: selectedTree.name,
              category: selectedTree.category,
              stageName: activeStage.name,
              metricType: activeStage.metric_type,
              targetSummary: activeReadiness.targetSummary,
              nextStageName: nextStage?.name ?? null,
              readinessPct: activeReadiness.readinessPct,
              deloadSignal: activeReadiness.deloadSignal,
              recentSets: stageSets.map((s) => ({
                date: s.created_at.slice(0, 10),
                addedWeightKg: s.added_weight_kg,
                reps: s.reps,
                holdSeconds: s.hold_seconds,
                rpe: s.rpe,
              })),
            }
          : undefined,
      });

      setLatest(prescription);
      onRecommendationGenerated?.(prescription, selectedTree.id, activeStage.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach AI Coach.");
    } finally {
      setLoading(false);
    }
  };

  const treeNameById = useMemo(
    () => new Map(trees.map((t) => [t.id, t.name])),
    [trees],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Request Form + Live Prescription */}
      <div className="space-y-5 lg:col-span-7">
        <form
          onSubmit={handleAskCoach}
          className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-400">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">Gemini Progression Coach</h2>
              <p className="text-xs text-zinc-400">
                Analyzes your recent sets + readiness math to prescribe your next working
                weight &amp; skill timeline
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Skill Tree
              </label>
              <select
                value={selectedTree?.id ?? ""}
                onChange={(e) => setTreeId(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm font-semibold text-white outline-none focus:border-emerald-400"
              >
                {trees.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Focus Stage
              </label>
              <select
                value={activeStage?.id ?? ""}
                onChange={(e) => setStageId(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm font-semibold text-white outline-none focus:border-emerald-400"
              >
                {(selectedTree?.stages ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    L{s.stage_order}: {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeReadiness && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-2.5 text-xs">
              <span className="text-zinc-400">
                Current best:{" "}
                <strong className="text-zinc-200">{activeReadiness.bestSetSummary}</strong>
              </span>
              <span className="font-mono font-bold text-emerald-300">
                Readiness: {activeReadiness.readinessPct}%
              </span>
            </div>
          )}

          <div className="mt-3">
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Optional context for Coach (joint feel, goals, equipment)
            </label>
            <input
              type="text"
              maxLength={240}
              value={goalNote}
              onChange={(e) => setGoalNote(e.target.value)}
              placeholder="e.g., Elbows felt fresh; aiming for first strict muscle-up this quarter"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-400"
            />
          </div>

          {error && (
            <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !activeStage}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-300 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing sets with Gemini...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Next-Session Prescription
              </>
            )}
          </button>
        </form>

        {/* Live Structured Prescription Result */}
        {latest && (
          <div className="rounded-3xl border border-emerald-400/35 bg-gradient-to-b from-emerald-950/30 via-zinc-950 to-zinc-950 p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h3 className="text-base font-extrabold text-white">
                  Next Session: {latest.focusStageName}
                </h3>
              </div>
              <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                {latest.source === "gemini"
                  ? `Gemini · ${latest.modelName}`
                  : "Rules Engine Preview (Add GEMINI_API_KEY for Live AI)"}
              </span>
            </div>

            {latest.deloadWarning && (
              <div className="mb-4 flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                Deload alert triggered — scale intensity back this week to protect tendons.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                <p className="text-[10px] font-semibold uppercase text-zinc-400">
                  Target Sets × Work
                </p>
                <p className="mt-1 font-mono text-lg font-extrabold text-white">
                  {latest.recommendedSets}×
                  {latest.recommendedHoldSeconds !== null
                    ? `${latest.recommendedHoldSeconds}s`
                    : `${latest.recommendedReps ?? 5} reps`}
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                <p className="text-[10px] font-semibold uppercase text-zinc-400">
                  Target Load
                </p>
                <p className="mt-1 font-mono text-lg font-extrabold text-emerald-300">
                  {latest.recommendedAddedWeightKg === null ||
                  latest.recommendedAddedWeightKg === 0
                    ? "Bodyweight"
                    : formatWeight(latest.recommendedAddedWeightKg, unit, { signed: true })}
                </p>
              </div>

              <div className="col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 sm:col-span-1">
                <p className="text-[10px] font-semibold uppercase text-zinc-400">
                  Target RPE
                </p>
                <p className="mt-1 font-mono text-lg font-extrabold text-amber-300">
                  RPE {latest.targetRpe}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <TrendingUp className="h-3.5 w-3.5" />
                Expected Next Progression:{" "}
                {latest.nextProgressionStage ?? "Mastery Refinement"} ({latest.estimatedWeeksToNextStage})
              </p>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                {latest.rationale}
              </p>

              <ul className="mt-3 space-y-1.5">
                {latest.cues.map((cue, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-zinc-400">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{cue}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Saved Coaching History */}
      <div className="lg:col-span-5">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5">
          <h3 className="mb-3 text-sm font-bold text-white">Recent Coach Prescriptions</h3>
          {recommendations.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              Generated prescriptions are saved privately to your Supabase coaching log.
            </p>
          ) : (
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      {treeNameById.get(rec.skill_tree_id) ?? "Skill"}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      {new Date(rec.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold text-emerald-300">
                    {rec.recommended_sets}×
                    {rec.recommended_hold_seconds !== null
                      ? `${rec.recommended_hold_seconds}s`
                      : `${rec.recommended_reps ?? 5}`}{" "}
                    @{" "}
                    {rec.recommended_added_weight_kg === null ||
                    rec.recommended_added_weight_kg === 0
                      ? "BW"
                      : formatWeight(rec.recommended_added_weight_kg, unit, {
                          signed: true,
                        })}{" "}
                    · RPE {rec.target_rpe}
                  </p>
                  <p className="mt-1.5 line-clamp-3 text-xs text-zinc-400">
                    {rec.rationale}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
