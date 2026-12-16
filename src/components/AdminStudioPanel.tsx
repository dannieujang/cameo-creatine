"use client";

import { Lock, Plus, Shield, Trash2 } from "lucide-react";
import { useState } from "react";
import type {
  MetricType,
  SkillCategory,
  SkillTreeWithStages,
  UserRole,
} from "@/lib/types";
import {
  createSkillTreeSchema,
  formatZodError,
  upsertSkillStageSchema,
} from "@/lib/validation";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminStudioPanelProps {
  role: UserRole;
  trees: SkillTreeWithStages[];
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

export function AdminStudioPanel({
  role,
  trees,
  onCreateTree,
  onDeleteTree,
  onCreateStage,
  onDeleteStage,
}: AdminStudioPanelProps) {
  const isAdmin = role === "admin";

  // New Skill Tree Form (e.g., Planche, One-Arm Pull-Up, 90° HSPU, Human Flag)
  const [treeName, setTreeName] = useState("");
  const [treeCategory, setTreeCategory] = useState<SkillCategory>("static");
  const [treeDesc, setTreeDesc] = useState("");
  const [treeError, setTreeError] = useState<string | null>(null);
  const [savingTree, setSavingTree] = useState(false);

  // Add Stage Form
  const [targetTreeId, setTargetTreeId] = useState<number>(trees[0]?.id ?? 0);
  const [stageName, setStageName] = useState("");
  const [metricType, setMetricType] = useState<MetricType>("hold_seconds");
  const [targetSets, setTargetSets] = useState("4");
  const [targetReps, setTargetReps] = useState("5");
  const [targetHold, setTargetHold] = useState("12");
  const [targetPctBw, setTargetPctBw] = useState("40");
  const [maxRpe, setMaxRpe] = useState("8.5");
  const [formCues, setFormCues] = useState("");
  const [stageError, setStageError] = useState<string | null>(null);
  const [savingStage, setSavingStage] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    action: () => Promise<void>;
  } | null>(null);
  const [busyConfirm, setBusyConfirm] = useState(false);

  if (!isAdmin) {
    return (
      <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-amber-400">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-extrabold text-white">Admin Studio (Coach Only)</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
          Your account currently has the <strong className="text-zinc-200">Athlete</strong>{" "}
          role. Official Skill Trees (like Planche, One-Arm Pull-Up, or advanced HSPU
          stages) can only be added or edited by an <strong className="text-amber-300">Admin</strong>,
          enforced directly in PostgreSQL Row-Level Security (RLS).
        </p>
      </div>
    );
  }

  const handleTreeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = treeName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const parsed = createSkillTreeSchema.safeParse({
      name: treeName,
      slug,
      category: treeCategory,
      description: treeDesc,
    });
    if (!parsed.success) {
      setTreeError(formatZodError(parsed.error).summary);
      return;
    }

    setSavingTree(true);
    setTreeError(null);
    try {
      await onCreateTree(parsed.data);
      setTreeName("");
      setTreeDesc("");
    } catch (err) {
      setTreeError(err instanceof Error ? err.message : "Could not create skill tree.");
    } finally {
      setSavingTree(false);
    }
  };

  const handleStageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parentTree = trees.find((t) => t.id === targetTreeId);
    if (!parentTree) {
      setStageError("Select a skill tree first.");
      return;
    }

    const nextOrder =
      parentTree.stages.reduce((max, s) => Math.max(max, s.stage_order), 0) + 1;

    const parsed = upsertSkillStageSchema.safeParse({
      skill_tree_id: parentTree.id,
      stage_order: nextOrder,
      name: stageName,
      metric_type: metricType,
      target_sets: Number.parseInt(targetSets, 10) || 3,
      target_reps: metricType === "hold_seconds" ? null : Number.parseInt(targetReps, 10) || 5,
      target_hold_seconds:
        metricType === "hold_seconds" ? Number.parseInt(targetHold, 10) || 12 : null,
      target_added_weight_pct_bw:
        metricType === "weighted_reps" ? Number.parseFloat(targetPctBw) || 0 : null,
      max_rpe: Number.parseFloat(maxRpe) || 8.5,
      form_cues: formCues,
    });

    if (!parsed.success) {
      setStageError(formatZodError(parsed.error).summary);
      return;
    }

    setSavingStage(true);
    setStageError(null);
    try {
      await onCreateStage(parsed.data);
      setStageName("");
      setFormCues("");
    } catch (err) {
      setStageError(err instanceof Error ? err.message : "Could not add stage.");
    } finally {
      setSavingStage(false);
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-xs text-amber-100">
          <Shield className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>Admin Studio Active:</strong> Add future advanced movements anytime
            (e.g., <em>Planche</em>, <em>One-Arm Pull-Up</em>, <em>90° HSPU</em>,{" "}
            <em>Human Flag</em>) — all mutations are protected by Supabase Postgres RLS.
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Create New Skill Tree */}
          <form
            onSubmit={handleTreeSubmit}
            className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6"
          >
            <h2 className="mb-4 text-base font-extrabold text-white">
              Add New Skill Tree
            </h2>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Skill Name
                </label>
                <input
                  type="text"
                  value={treeName}
                  onChange={(e) => setTreeName(e.target.value)}
                  placeholder="e.g., Planche or One-Arm Pull-Up"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Category
                </label>
                <select
                  value={treeCategory}
                  onChange={(e) => setTreeCategory(e.target.value as SkillCategory)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
                >
                  <option value="static">Static Hold</option>
                  <option value="push">Push Skill</option>
                  <option value="pull">Pull Skill</option>
                  <option value="strength">Weighted Strength</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={treeDesc}
                  onChange={(e) => setTreeDesc(e.target.value)}
                  placeholder="Straight-arm protraction strength from tuck to full planche."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-400"
                />
              </div>

              {treeError && <p className="text-xs text-rose-400">{treeError}</p>}

              <button
                type="submit"
                disabled={savingTree}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 py-2.5 text-sm font-bold text-zinc-950 hover:bg-emerald-300 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {savingTree ? "Creating..." : "Create Skill Tree"}
              </button>
            </div>
          </form>

          {/* Append Advanced Stage to Existing Tree */}
          <form
            onSubmit={handleStageSubmit}
            className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6"
          >
            <h2 className="mb-4 text-base font-extrabold text-white">
              Add Progression Stage
            </h2>
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">
                    Target Tree
                  </label>
                  <select
                    value={targetTreeId}
                    onChange={(e) => setTargetTreeId(Number(e.target.value))}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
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
                    Metric Type
                  </label>
                  <select
                    value={metricType}
                    onChange={(e) => setMetricType(e.target.value as MetricType)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                  >
                    <option value="hold_seconds">Static Hold (seconds)</option>
                    <option value="reps">Bodyweight Reps</option>
                    <option value="weighted_reps">Weighted Reps (% BW)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Stage Name
                </label>
                <input
                  type="text"
                  value={stageName}
                  onChange={(e) => setStageName(e.target.value)}
                  placeholder="e.g., 90° Handstand Push-Up or Straddle Planche"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Target Sets</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={targetSets}
                    onChange={(e) => setTargetSets(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 font-mono text-sm text-white"
                  />
                </div>

                {metricType === "hold_seconds" ? (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Target Sec</label>
                    <input
                      type="number"
                      min={3}
                      max={180}
                      value={targetHold}
                      onChange={(e) => setTargetHold(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 font-mono text-sm text-white"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Target Reps</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={targetReps}
                      onChange={(e) => setTargetReps(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 font-mono text-sm text-white"
                    />
                  </div>
                )}

                {metricType === "weighted_reps" ? (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">% BW Load</label>
                    <input
                      type="number"
                      step="5"
                      value={targetPctBw}
                      onChange={(e) => setTargetPctBw(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 font-mono text-sm text-white"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Max RPE</label>
                    <input
                      type="number"
                      step="0.5"
                      min={6}
                      max={10}
                      value={maxRpe}
                      onChange={(e) => setMaxRpe(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 font-mono text-sm text-white"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Form Cues
                </label>
                <input
                  type="text"
                  value={formCues}
                  onChange={(e) => setFormCues(e.target.value)}
                  placeholder="Protract scapulae, locked elbows, posterior pelvic tilt."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-400"
                />
              </div>

              {stageError && <p className="text-xs text-rose-400">{stageError}</p>}

              <button
                type="submit"
                disabled={savingStage}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-100 py-2.5 text-sm font-bold text-zinc-950 hover:bg-white disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {savingStage ? "Adding Stage..." : "Append Stage"}
              </button>
            </div>
          </form>
        </div>

        {/* Existing Library Management */}
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6">
          <h3 className="mb-4 text-sm font-bold text-white">
            Manage Official Skill Trees ({trees.length})
          </h3>
          <div className="space-y-3">
            {trees.map((tree) => (
              <div
                key={tree.id}
                className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-white">{tree.name}</p>
                    <p className="text-xs text-zinc-500">
                      {tree.stages.length} stages · /{tree.slug}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: `Delete "${tree.name}"?`,
                        description:
                          "This permanently removes this skill tree and all of its stages.",
                        action: () => onDeleteTree(tree.id),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Tree
                  </button>
                </div>

                {tree.stages.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tree.stages.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300"
                      >
                        L{s.stage_order} {s.name}
                        <button
                          type="button"
                          aria-label={`Delete ${s.name}`}
                          onClick={() =>
                            setConfirmState({
                              title: `Remove stage "${s.name}"?`,
                              description: "This removes the stage from the skill ladder.",
                              action: () => onDeleteStage(s.id),
                            })
                          }
                          className="text-zinc-500 hover:text-rose-400"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel="Delete"
        destructive
        busy={busyConfirm}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setBusyConfirm(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } finally {
            setBusyConfirm(false);
          }
        }}
      />
    </>
  );
}
