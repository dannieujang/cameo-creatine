"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Dumbbell,
  Flame,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { useMemo, useState } from "react";
import { getSkillTreeProgress } from "@/lib/progression-engine";
import type {
  ReadinessStatus,
  SkillCategory,
  SkillStage,
  SkillTreeWithStages,
  WeightUnit,
  WorkoutSet,
} from "@/lib/types";

interface SkillTreesPanelProps {
  trees: SkillTreeWithStages[];
  sets: WorkoutSet[];
  bodyweightKg: number;
  unit: WeightUnit;
  onQuickLogStage: (treeId: number, stageId: number) => void;
  onAskCoachForTree: (treeId: number, stageId: number | null) => void;
}

const CATEGORY_LABELS: Record<SkillCategory | "all", string> = {
  all: "All Trees",
  strength: "Weighted Strength",
  push: "Push Skills",
  pull: "Pull Skills",
  static: "Static Holds",
};

function statusBadge(status: ReadinessStatus) {
  switch (status) {
    case "ready_to_progress":
      return {
        label: "Ready to Level Up",
        className: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
      };
    case "deload_suggested":
      return {
        label: "Deload Suggested",
        className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      };
    case "close":
      return {
        label: "Almost Unlocked",
        className: "bg-amber-400/15 text-amber-300 border-amber-400/30",
      };
    default:
      return {
        label: "Building",
        className: "bg-zinc-800 text-zinc-300 border-zinc-700",
      };
  }
}

export function SkillTreesPanel({
  trees,
  sets,
  bodyweightKg,
  unit,
  onQuickLogStage,
  onAskCoachForTree,
}: SkillTreesPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<SkillCategory | "all">("all");
  const [selectedTreeId, setSelectedTreeId] = useState<number>(trees[0]?.id ?? 0);

  const visibleTrees = useMemo(() => {
    if (categoryFilter === "all") return trees;
    return trees.filter((t) => t.category === categoryFilter);
  }, [trees, categoryFilter]);

  const progressList = useMemo(
    () =>
      visibleTrees.map((tree) =>
        getSkillTreeProgress(tree, sets, bodyweightKg, unit),
      ),
    [visibleTrees, sets, bodyweightKg, unit],
  );

  const activeProgress =
    progressList.find((p) => p.tree.id === selectedTreeId) ?? progressList[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Category Filter Pills */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {(["all", "strength", "push", "pull", "static"] as Array<SkillCategory | "all">).map(
          (cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                categoryFilter === cat
                  ? "bg-emerald-400 text-zinc-950"
                  : "border border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:text-white"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ),
        )}
      </div>

      {/* Tree Selector Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {progressList.map((prog) => {
          const isSelected = activeProgress?.tree.id === prog.tree.id;
          const badge = prog.activeReadiness
            ? statusBadge(prog.activeReadiness.status)
            : statusBadge("building");

          return (
            <button
              key={prog.tree.id}
              type="button"
              onClick={() => setSelectedTreeId(prog.tree.id)}
              className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                isSelected
                  ? "border-emerald-400/60 bg-emerald-400/10 shadow-lg shadow-emerald-950/40"
                  : "border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700"
              }`}
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    {prog.tree.category}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-white">{prog.tree.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                  {prog.currentStage
                    ? `Current: ${prog.currentStage.name}`
                    : prog.tree.description}
                </p>
              </div>

              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">
                    Stage readiness ({prog.masteredStages}/{prog.totalStages} mastered)
                  </span>
                  <span className="font-bold text-emerald-300">
                    {prog.activeReadiness?.readinessPct ?? 0}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all"
                    style={{ width: `${prog.activeReadiness?.readinessPct ?? 0}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Tree Full Progression Ladder */}
      {activeProgress && (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800/80 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <Dumbbell className="h-5 w-5 text-emerald-400" />
                <h2 className="text-xl font-extrabold text-white">
                  {activeProgress.tree.name} Ladder
                </h2>
              </div>
              <p className="mt-1 max-w-2xl text-sm text-zinc-400">
                {activeProgress.tree.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onAskCoachForTree(
                  activeProgress.tree.id,
                  activeProgress.currentStage?.id ?? null,
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-zinc-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-300 sm:text-sm"
            >
              <Sparkles className="h-4 w-4" />
              Ask Gemini Coach
            </button>
          </div>

          <div className="space-y-3.5">
            {activeProgress.tree.stages.map((stage: SkillStage, idx: number) => {
              const readiness = activeProgress.stageReadiness[idx];
              const isCurrent = activeProgress.currentStage?.id === stage.id;
              const isMastered = readiness.status === "ready_to_progress";
              const isDeload = readiness.status === "deload_suggested";

              return (
                <div
                  key={stage.id}
                  className={`rounded-2xl border p-4 transition ${
                    isCurrent
                      ? "border-emerald-400/50 bg-emerald-400/5"
                      : "border-zinc-800/80 bg-zinc-900/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                          isMastered
                            ? "bg-emerald-400 text-zinc-950"
                            : isCurrent
                              ? "bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/50"
                              : "bg-zinc-800 text-zinc-400"
                        }`}
                      >
                        {isMastered ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          `L${stage.stage_order}`
                        )}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-white sm:text-base">
                            {stage.name}
                          </h3>
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                              <Flame className="h-3 w-3" /> Active Focus
                            </span>
                          )}
                          {isDeload && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                              <AlertTriangle className="h-3 w-3" /> High Fatigue
                            </span>
                          )}
                        </div>

                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300/90">
                          <Target className="h-3.5 w-3.5" />
                          Benchmark: {readiness.targetSummary}
                        </p>

                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                          <strong className="text-zinc-300">Cues:</strong> {stage.form_cues}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onQuickLogStage(activeProgress.tree.id, stage.id)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:border-emerald-400/60 hover:text-emerald-300"
                    >
                      <Plus className="h-3.5 w-3.5" /> Log Set
                    </button>
                  </div>

                  {/* Readiness Progress Bar */}
                  <div className="mt-3.5 grid gap-2 sm:grid-cols-12 sm:items-center">
                    <div className="sm:col-span-7">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isDeload
                              ? "bg-rose-400"
                              : isMastered
                                ? "bg-emerald-400"
                                : "bg-sky-400"
                          }`}
                          style={{ width: `${readiness.readinessPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs sm:col-span-5 sm:justify-end sm:gap-3">
                      <span className="truncate text-zinc-400">
                        Best: <strong className="text-zinc-200">{readiness.bestSetSummary}</strong>
                      </span>
                      <span className="shrink-0 font-mono font-bold text-emerald-300">
                        {readiness.readinessPct}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
