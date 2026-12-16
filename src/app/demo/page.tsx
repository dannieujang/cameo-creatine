"use client";

import Link from "next/link";
import { Shield, Sparkles } from "lucide-react";
import { useState } from "react";
import { TrainingWorkspace } from "@/components/TrainingWorkspace";
import {
  DEMO_BODYWEIGHT_LOGS,
  DEMO_PROFILE,
  DEMO_SAVED_RECOMMENDATIONS,
  DEMO_SETS,
  DEMO_USER_ID,
  DEMO_WORKOUTS,
} from "@/lib/demo-fixtures";
import { SEED_SKILL_TREES } from "@/lib/seed-skills";
import type {
  BodyweightLog,
  SavedCoachRecommendation,
  SkillTreeWithStages,
  UserProfile,
  UserRole,
  Workout,
  WorkoutSet,
} from "@/lib/types";

export default function DemoPage() {
  const [profile, setProfile] = useState<UserProfile>(DEMO_PROFILE);
  const [trees, setTrees] = useState<SkillTreeWithStages[]>(SEED_SKILL_TREES);
  const [bodyweightLogs, setBodyweightLogs] =
    useState<BodyweightLog[]>(DEMO_BODYWEIGHT_LOGS);
  const [workouts, setWorkouts] = useState<Workout[]>(DEMO_WORKOUTS);
  const [sets, setSets] = useState<WorkoutSet[]>(DEMO_SETS);
  const [recommendations, setRecommendations] = useState<SavedCoachRecommendation[]>(
    DEMO_SAVED_RECOMMENDATIONS,
  );

  const setRole = (role: UserRole) => setProfile((prev) => ({ ...prev, role }));

  return (
    <TrainingWorkspace
      profile={profile}
      trees={trees}
      bodyweightLogs={bodyweightLogs}
      workouts={workouts}
      sets={sets}
      recommendations={recommendations}
      demoMode
      bannerExtra={
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-100">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong>Interactive 6-Week Portfolio Demo</strong> — changes stay in your
              browser. Switch roles to test <strong>Admin Studio</strong> (add Planche /
              new skills) vs. <strong>Athlete</strong> lock:
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-zinc-950/90 p-0.5">
              <button
                type="button"
                onClick={() => setRole("athlete")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  profile.role === "athlete"
                    ? "bg-emerald-400 text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Athlete
              </button>
              <button
                type="button"
                onClick={() => setRole("admin")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  profile.role === "admin"
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Shield className="h-3 w-3" /> Admin (Coach)
              </button>
            </div>
            <Link
              href="/login"
              className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-zinc-200"
            >
              Sign In
            </Link>
          </div>
        </div>
      }
      onChangeUnit={async (unit) => setProfile((prev) => ({ ...prev, preferred_unit: unit }))}
      onLogBodyweight={async (weightKg, note) => {
        const entry: BodyweightLog = {
          id: Date.now(),
          user_id: DEMO_USER_ID,
          weight_kg: weightKg,
          recorded_at: new Date().toISOString(),
          note: note ?? null,
        };
        setBodyweightLogs((prev) => [entry, ...prev]);
        setProfile((prev) => ({ ...prev, default_bodyweight_kg: weightKg }));
      }}
      onCreateWorkout={async (input) => {
        const created: Workout = {
          id: Date.now(),
          user_id: DEMO_USER_ID,
          title: input.title,
          performed_at: new Date().toISOString(),
          bodyweight_kg: input.bodyweight_kg,
          notes: input.notes ?? null,
          deleted_at: null,
          created_at: new Date().toISOString(),
        };
        setWorkouts((prev) => [created, ...prev]);
        return created;
      }}
      onSoftDeleteWorkout={async (w) => {
        setWorkouts((prev) =>
          prev.map((row) =>
            row.id === w.id ? { ...row, deleted_at: new Date().toISOString() } : row,
          ),
        );
      }}
      onRestoreWorkout={async (w) => {
        setWorkouts((prev) =>
          prev.map((row) => (row.id === w.id ? { ...row, deleted_at: null } : row)),
        );
      }}
      onAddSet={async (input) => {
        const created: WorkoutSet = {
          id: Date.now(),
          user_id: DEMO_USER_ID,
          workout_id: input.workout_id,
          skill_tree_id: input.skill_tree_id,
          skill_stage_id: input.skill_stage_id,
          set_number: input.set_number,
          added_weight_kg: input.added_weight_kg,
          reps: input.reps,
          hold_seconds: input.hold_seconds,
          rpe: input.rpe,
          is_warmup: input.is_warmup,
          deleted_at: null,
          created_at: new Date().toISOString(),
        };
        setSets((prev) => [created, ...prev]);
      }}
      onSoftDeleteSet={async (s) => {
        setSets((prev) =>
          prev.map((row) =>
            row.id === s.id ? { ...row, deleted_at: new Date().toISOString() } : row,
          ),
        );
      }}
      onRestoreSet={async (s) => {
        setSets((prev) =>
          prev.map((row) => (row.id === s.id ? { ...row, deleted_at: null } : row)),
        );
      }}
      onCoachGenerated={(prescription, treeId, stageId) => {
        setRecommendations((prev) => [
          {
            id: Date.now(),
            user_id: DEMO_USER_ID,
            skill_tree_id: treeId,
            focus_stage_id: stageId,
            model_name: prescription.modelName,
            readiness_status: prescription.readinessStatus,
            recommended_sets: prescription.recommendedSets,
            recommended_added_weight_kg: prescription.recommendedAddedWeightKg,
            recommended_reps: prescription.recommendedReps,
            recommended_hold_seconds: prescription.recommendedHoldSeconds,
            target_rpe: prescription.targetRpe,
            next_progression_stage: prescription.nextProgressionStage,
            estimated_weeks_to_next_stage: prescription.estimatedWeeksToNextStage,
            rationale: prescription.rationale,
            cues: prescription.cues,
            deload_warning: prescription.deloadWarning,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }}
      onCreateTree={async (input) => {
        const created: SkillTreeWithStages = {
          id: Date.now(),
          ...input,
          is_official: true,
          created_by: DEMO_USER_ID,
          created_at: new Date().toISOString(),
          stages: [],
        };
        setTrees((prev) => [...prev, created]);
      }}
      onDeleteTree={async (treeId) => {
        setTrees((prev) => prev.filter((t) => t.id !== treeId));
      }}
      onCreateStage={async (input) => {
        setTrees((prev) =>
          prev.map((t) =>
            t.id === input.skill_tree_id
              ? {
                  ...t,
                  stages: [
                    ...t.stages,
                    {
                      id: Date.now(),
                      ...input,
                      prerequisite_note: input.prerequisite_note ?? null,
                    },
                  ],
                }
              : t,
          ),
        );
      }}
      onDeleteStage={async (stageId) => {
        setTrees((prev) =>
          prev.map((t) => ({
            ...t,
            stages: t.stages.filter((s) => s.id !== stageId),
          })),
        );
      }}
    />
  );
}
