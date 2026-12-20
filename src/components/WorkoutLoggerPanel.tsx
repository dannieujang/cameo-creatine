"use client";

import {
  CheckCircle2,
  Dumbbell,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  calculateCalisthenicsE1RM,
  calculateTotalLoadKg,
  formatWeight,
  getActiveWorkouts,
  getActiveWorkingSets,
} from "@/lib/progression-engine";
import type {
  SkillTreeWithStages,
  WeightUnit,
  Workout,
  WorkoutSet,
} from "@/lib/types";
import { createSetSchema, createWorkoutSchema, formatZodError } from "@/lib/validation";
import { RestTimer } from "./RestTimer";

interface WorkoutLoggerPanelProps {
  trees: SkillTreeWithStages[];
  workouts: Workout[];
  sets: WorkoutSet[];
  bodyweightKg: number;
  unit: WeightUnit;
  preselectedTreeId?: number | null;
  preselectedStageId?: number | null;
  onCreateWorkout: (input: {
    title: string;
    bodyweight_kg: number;
    notes?: string | null;
  }) => Promise<Workout>;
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
  onSoftDeleteWorkout: (workout: Workout) => Promise<void>;
}

const RPE_STEPS = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export function WorkoutLoggerPanel({
  trees,
  workouts,
  sets,
  bodyweightKg,
  unit,
  preselectedTreeId,
  preselectedStageId,
  onCreateWorkout,
  onAddSet,
  onSoftDeleteSet,
  onSoftDeleteWorkout,
}: WorkoutLoggerPanelProps) {
  const activeWorkouts = useMemo(() => getActiveWorkouts(workouts), [workouts]);

  const [selectedWorkoutId, setSelectedWorkoutId] = useState<number | null>(
    activeWorkouts[0]?.id ?? null,
  );
  const [newTitle, setNewTitle] = useState("Weighted Calisthenics Session");
  const [newSessionBw, setNewSessionBw] = useState(String(bodyweightKg));
  const [creatingWorkout, setCreatingWorkout] = useState(false);
  const [workoutError, setWorkoutError] = useState<string | null>(null);

  const [treeId, setTreeId] = useState<number>(preselectedTreeId ?? trees[0]?.id ?? 0);
  const selectedTree = useMemo(
    () => trees.find((t) => t.id === treeId) ?? trees[0] ?? null,
    [trees, treeId],
  );
  const [stageId, setStageId] = useState<number>(
    preselectedStageId ?? selectedTree?.stages[0]?.id ?? 0,
  );

  useEffect(() => {
    if (preselectedTreeId) setTreeId(preselectedTreeId);
  }, [preselectedTreeId]);

  useEffect(() => {
    if (preselectedStageId) {
      setStageId(preselectedStageId);
    } else if (selectedTree && !selectedTree.stages.some((s) => s.id === stageId)) {
      setStageId(selectedTree.stages[0]?.id ?? 0);
    }
  }, [preselectedStageId, selectedTree, stageId]);

  useEffect(() => {
    if (!selectedWorkoutId && activeWorkouts[0]) {
      setSelectedWorkoutId(activeWorkouts[0].id);
    }
  }, [activeWorkouts, selectedWorkoutId]);

  const selectedStage = useMemo(
    () => selectedTree?.stages.find((s) => s.id === stageId) ?? selectedTree?.stages[0] ?? null,
    [selectedTree, stageId],
  );

  const [addedWeightKg, setAddedWeightKg] = useState<number>(20);
  const [reps, setReps] = useState<string>("5");
  const [holdSeconds, setHoldSeconds] = useState<string>("12");
  const [rpe, setRpe] = useState<number>(8);
  const [isWarmup, setIsWarmup] = useState<boolean>(false);
  const [setError, setSetError] = useState<string | null>(null);
  const [savingSet, setSavingSet] = useState<boolean>(false);

  // Sync sensible weight defaults when switching between weighted vs bodyweight/static stages
  useEffect(() => {
    if (!selectedStage) return;
    if (selectedStage.metric_type === "weighted_reps") {
      const targetPct = selectedStage.target_added_weight_pct_bw ?? 0;
      const defaultLoad = Math.round(((bodyweightKg * targetPct) / 100) * 2) / 2;
      setAddedWeightKg(defaultLoad);
      setReps(String(selectedStage.target_reps ?? 5));
    } else if (selectedStage.metric_type === "hold_seconds") {
      setAddedWeightKg(0);
      setHoldSeconds(String(selectedStage.target_hold_seconds ?? 12));
    } else {
      setAddedWeightKg(0);
      setReps(String(selectedStage.target_reps ?? 6));
    }
  }, [selectedStage, bodyweightKg]);

  const activeWorkout =
    activeWorkouts.find((w) => w.id === selectedWorkoutId) ?? activeWorkouts[0] ?? null;

  const sessionSets = useMemo(() => {
    if (!activeWorkout) return [];
    return sets
      .filter((s) => s.deleted_at === null && s.workout_id === activeWorkout.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [sets, activeWorkout]);

  // Previous best working set on this exact stage for quick gym reference
  const lastStageSet = useMemo(() => {
    if (!selectedStage) return null;
    return (
      getActiveWorkingSets(sets)
        .filter((s) => s.skill_stage_id === selectedStage.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null
    );
  }, [sets, selectedStage]);

  const stageNameLookup = useMemo(() => {
    const map = new Map<number, { treeName: string; stageName: string }>();
    for (const t of trees) {
      for (const s of t.stages) {
        map.set(s.id, { treeName: t.name, stageName: s.name });
      }
    }
    return map;
  }, [trees]);

  const livePreview = useMemo(() => {
    const bw = activeWorkout?.bodyweight_kg ?? bodyweightKg;
    const totalLoad = calculateTotalLoadKg(bw, addedWeightKg);
    const parsedReps = Number.parseInt(reps, 10);
    if (selectedStage?.metric_type === "hold_seconds") {
      return { totalLoad, e1rmAdded: null };
    }
    if (!Number.isNaN(parsedReps) && parsedReps > 0) {
      const e1rm = calculateCalisthenicsE1RM(bw, addedWeightKg, parsedReps);
      return { totalLoad, e1rmAdded: e1rm.addedE1rmKg };
    }
    return { totalLoad, e1rmAdded: null };
  }, [activeWorkout, bodyweightKg, addedWeightKg, reps, selectedStage]);

  const handleStartNewWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    const bwNum = Number.parseFloat(newSessionBw);
    const parsed = createWorkoutSchema.safeParse({
      title: newTitle,
      bodyweight_kg: Number.isNaN(bwNum) ? bodyweightKg : bwNum,
    });
    if (!parsed.success) {
      setWorkoutError(formatZodError(parsed.error).summary);
      return;
    }

    setCreatingWorkout(true);
    setWorkoutError(null);
    try {
      const created = await onCreateWorkout(parsed.data);
      setSelectedWorkoutId(created.id);
    } catch (err) {
      setWorkoutError(err instanceof Error ? err.message : "Could not start workout.");
    } finally {
      setCreatingWorkout(false);
    }
  };

  const handleLogSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTree || !selectedStage) return;

    setSavingSet(true);
    setSetError(null);
    try {
      let targetWorkout = activeWorkout;
      if (!targetWorkout) {
        targetWorkout = await onCreateWorkout({
          title: `${selectedTree.name} Session`,
          bodyweight_kg: bodyweightKg,
        });
        setSelectedWorkoutId(targetWorkout.id);
      }

      const isHold = selectedStage.metric_type === "hold_seconds";
      const parsedReps = isHold ? null : Number.parseInt(reps, 10);
      const parsedHold = isHold ? Number.parseInt(holdSeconds, 10) : null;

      const nextSetNum =
        sessionSets.filter((s) => s.skill_stage_id === selectedStage.id).length + 1;

      const candidate = {
        workout_id: targetWorkout.id,
        skill_tree_id: selectedTree.id,
        skill_stage_id: selectedStage.id,
        set_number: nextSetNum,
        added_weight_kg: addedWeightKg,
        reps: parsedReps !== null && !Number.isNaN(parsedReps) ? parsedReps : null,
        hold_seconds: parsedHold !== null && !Number.isNaN(parsedHold) ? parsedHold : null,
        rpe,
        is_warmup: isWarmup,
      };

      const validated = createSetSchema.safeParse(candidate);
      if (!validated.success) {
        setSetError(formatZodError(validated.error).summary);
        return;
      }

      await onAddSet(validated.data);
    } catch (err) {
      setSetError(err instanceof Error ? err.message : "Could not log set.");
    } finally {
      setSavingSet(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Fast Mobile Set Logger */}
      <div className="space-y-4 lg:col-span-7">
        <RestTimer />

        <form
          onSubmit={handleLogSet}
          className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-white">Log Working Set</h2>
              <p className="text-xs text-zinc-400">
                Session:{" "}
                <strong className="text-emerald-300">
                  {activeWorkout ? activeWorkout.title : "Auto-creates today's session"}
                </strong>
              </p>
            </div>
            {lastStageSet && (
              <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-[11px] text-zinc-300">
                Last:{" "}
                {lastStageSet.hold_seconds !== null
                  ? `${lastStageSet.hold_seconds}s`
                  : `${lastStageSet.reps ?? 0} reps`}{" "}
                @{" "}
                {lastStageSet.added_weight_kg === 0
                  ? "BW"
                  : formatWeight(lastStageSet.added_weight_kg, unit, { signed: true })}
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Skill Tree / Movement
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
                Progression Stage
              </label>
              <select
                value={selectedStage?.id ?? ""}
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

          {/* Load Stepper (supports +belt kg and -band kg!) */}
          <div className="mt-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300">
                Added Load (kg) — use negative for band assistance
              </label>
              <span className="font-mono text-xs text-emerald-300">
                Total: {formatWeight(livePreview.totalLoad, unit)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddedWeightKg((w) => Math.max(-60, Math.round((w - 2.5) * 4) / 4))}
                className="flex h-11 w-14 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-950 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
              >
                <Minus className="h-3.5 w-3.5" /> 2.5
              </button>
              <input
                type="number"
                step="0.5"
                min={-60}
                max={200}
                value={addedWeightKg}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  setAddedWeightKg(Number.isNaN(val) ? 0 : val);
                }}
                className="h-11 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 text-center font-mono text-lg font-extrabold text-white outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={() => setAddedWeightKg((w) => Math.min(200, Math.round((w + 2.5) * 4) / 4))}
                className="flex h-11 w-14 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-950 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5" /> 2.5
              </button>
            </div>

            {/* Reps OR Hold Seconds */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {selectedStage?.metric_type === "hold_seconds" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">
                    Clean Hold Duration (seconds)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={holdSeconds}
                    onChange={(e) => setHoldSeconds(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 font-mono text-base font-bold text-white outline-none focus:border-emerald-400"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">
                    Completed Reps
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={reps}
                    onChange={(e) => setReps(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 font-mono text-base font-bold text-white outline-none focus:border-emerald-400"
                  />
                </div>
              )}

              <div className="flex flex-col justify-end">
                {livePreview.e1rmAdded !== null ? (
                  <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3.5 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
                      Live Est. 1RM (Added)
                    </p>
                    <p className="font-mono text-base font-extrabold text-emerald-300">
                      {formatWeight(livePreview.e1rmAdded, unit, { signed: true })}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-400">
                    Static isometric hold — prioritize locked arms &amp; clean body line.
                  </div>
                )}
              </div>
            </div>

            {/* RPE Selector */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Effort (RPE — 8 means ~2 reps in reserve)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-400">
                  <input
                    type="checkbox"
                    checked={isWarmup}
                    onChange={(e) => setIsWarmup(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  Warm-up set
                </label>
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                {RPE_STEPS.map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setRpe(step)}
                    className={`rounded-lg py-1.5 font-mono text-xs font-bold transition ${
                      rpe === step
                        ? step >= 9.5
                          ? "bg-rose-500 text-white"
                          : "bg-emerald-400 text-zinc-950"
                        : "bg-zinc-950 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {step}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {setError && (
            <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {setError}
            </p>
          )}

          <button
            type="submit"
            disabled={savingSet}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-300 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {savingSet ? "Saving Set..." : "Log Set"}
          </button>
        </form>
      </div>

      {/* Right: Session Switcher + Logged Sets */}
      <div className="space-y-4 lg:col-span-5">
        <form
          onSubmit={handleStartNewWorkout}
          className="rounded-3xl border border-zinc-800 bg-zinc-900/40 p-5"
        >
          <h3 className="mb-3 text-sm font-bold text-white">Start New Session</h3>
          <div className="space-y-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Weighted Pull + Front Lever"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
            />
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="number"
                  step="0.1"
                  value={newSessionBw}
                  onChange={(e) => setNewSessionBw(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pr-10 pl-3 font-mono text-sm text-white outline-none focus:border-emerald-400"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-zinc-500">
                  kg BW
                </span>
              </div>
              <button
                type="submit"
                disabled={creatingWorkout}
                className="rounded-xl bg-zinc-100 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-white disabled:opacity-50"
              >
                {creatingWorkout ? "Starting..." : "New Session"}
              </button>
            </div>
            {workoutError && <p className="text-xs text-rose-400">{workoutError}</p>}
          </div>
        </form>

        {/* Active Session Sets */}
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Viewing Session
              </label>
              <select
                value={activeWorkout?.id ?? ""}
                onChange={(e) => setSelectedWorkoutId(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-emerald-400"
              >
                {activeWorkouts.map((w) => (
                  <option key={w.id} value={w.id}>
                    {new Date(w.performed_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}{" "}
                    — {w.title} ({w.bodyweight_kg} kg)
                  </option>
                ))}
              </select>
            </div>
            {activeWorkout && (
              <button
                type="button"
                title="Delete session (with Undo)"
                onClick={() => onSoftDeleteWorkout(activeWorkout)}
                className="mt-4 rounded-xl border border-rose-500/30 p-2 text-rose-400 hover:bg-rose-500/15"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {sessionSets.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              <Dumbbell className="mx-auto mb-2 h-7 w-7 text-zinc-700" />
              No sets logged in this session yet.
            </div>
          ) : (
            <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {sessionSets.map((s) => {
                const info = stageNameLookup.get(s.skill_stage_id);
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {info?.stageName ?? "Stage"}{" "}
                        {s.is_warmup && (
                          <span className="ml-1 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                            Warmup
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-emerald-300">
                        {s.hold_seconds !== null
                          ? `${s.hold_seconds}s hold`
                          : `${s.reps ?? 0} reps`}{" "}
                        ·{" "}
                        {s.added_weight_kg === 0
                          ? "BW"
                          : formatWeight(s.added_weight_kg, unit, { signed: true })}
                        {s.rpe !== null ? ` · RPE ${s.rpe}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete set"
                      onClick={() => onSoftDeleteSet(s)}
                      className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
