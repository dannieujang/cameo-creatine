"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Dumbbell, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { TrainingWorkspace } from "@/components/TrainingWorkspace";
import type {
  BodyweightLog,
  SavedCoachRecommendation,
  SkillTreeWithStages,
  UserProfile,
  Workout,
  WorkoutSet,
} from "@/lib/types";
import {
  createSkillStage,
  createSkillTree,
  deleteSkillStage,
  deleteSkillTree,
  listSkillTrees,
} from "@/services/skills.service";
import { createClient } from "@/services/supabase/client";
import { getSupabaseConfig } from "@/services/supabase/config";
import {
  addWorkoutSet,
  createWorkout,
  loadAthleteWorkspaceData,
  logBodyweight,
  restoreSet,
  restoreWorkout,
  softDeleteSet,
  softDeleteWorkout,
  updateProfilePreferences,
} from "@/services/workouts.service";

export default function AppDashboardPage() {
  const router = useRouter();
  const { isConfigured } = getSupabaseConfig();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [trees, setTrees] = useState<SkillTreeWithStages[]>([]);
  const [bodyweightLogs, setBodyweightLogs] = useState<BodyweightLog[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [recommendations, setRecommendations] = useState<SavedCoachRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    try {
      const [workspaceData, skillTrees] = await Promise.all([
        loadAthleteWorkspaceData(),
        listSkillTrees(),
      ]);
      setProfile(workspaceData.profile);
      setBodyweightLogs(workspaceData.bodyweightLogs);
      setWorkouts(workspaceData.workouts);
      setSets(workspaceData.sets);
      setRecommendations(workspaceData.recommendations);
      setTrees(skillTrees);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load training data.";
      if (msg.toLowerCase().includes("sign in")) {
        router.replace("/login");
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [isConfigured, router]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  if (!isConfigured) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#080a0f] px-4 text-center text-zinc-100">
        <Dumbbell className="mb-3 h-10 w-10 text-emerald-400" />
        <h1 className="text-xl font-bold">Connect Supabase to unlock live tracking</h1>
        <p className="mt-2 max-w-md text-sm text-zinc-400">
          Add your Supabase URL &amp; anon key in <code className="font-mono">.env.local</code>,
          or try the 6-week interactive demo right now.
        </p>
        <Link
          href="/demo"
          className="mt-5 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-zinc-950 hover:bg-emerald-300"
        >
          Open Interactive Demo
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080a0f] text-sm text-zinc-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-400" />
        Loading CameoCreatine workspace...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#080a0f] px-4 text-center text-zinc-100">
        <AlertCircle className="mb-3 h-10 w-10 text-rose-400" />
        <h1 className="text-lg font-bold">Unable to load training workspace</h1>
        <p className="mt-1 max-w-md text-sm text-zinc-400">{error}</p>
        <button
          type="button"
          onClick={() => void refreshAll()}
          className="mt-5 rounded-xl bg-emerald-400 px-4 py-2 text-sm font-bold text-zinc-950 hover:bg-emerald-300"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <TrainingWorkspace
      profile={profile}
      trees={trees}
      bodyweightLogs={bodyweightLogs}
      workouts={workouts}
      sets={sets}
      recommendations={recommendations}
      onSignOut={async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.push("/");
        router.refresh();
      }}
      onChangeUnit={async (unit) => {
        const updated = await updateProfilePreferences({
          display_name: profile.display_name,
          preferred_unit: unit,
          default_bodyweight_kg: profile.default_bodyweight_kg,
        });
        setProfile(updated);
      }}
      onLogBodyweight={async (weightKg, note) => {
        await logBodyweight({ weight_kg: weightKg, note });
        await refreshAll();
      }}
      onCreateWorkout={async (input) => {
        const created = await createWorkout(input);
        await refreshAll();
        return created;
      }}
      onSoftDeleteWorkout={async (w) => {
        await softDeleteWorkout(w.id);
        await refreshAll();
      }}
      onRestoreWorkout={async (w) => {
        await restoreWorkout(w.id);
        await refreshAll();
      }}
      onAddSet={async (input) => {
        await addWorkoutSet(input);
        await refreshAll();
      }}
      onSoftDeleteSet={async (s) => {
        await softDeleteSet(s.id);
        await refreshAll();
      }}
      onRestoreSet={async (s) => {
        await restoreSet(s.id);
        await refreshAll();
      }}
      onCoachGenerated={() => {
        void refreshAll();
      }}
      onCreateTree={async (input) => {
        await createSkillTree(input);
        await refreshAll();
      }}
      onDeleteTree={async (treeId) => {
        await deleteSkillTree(treeId);
        await refreshAll();
      }}
      onCreateStage={async (input) => {
        await createSkillStage(input);
        await refreshAll();
      }}
      onDeleteStage={async (stageId) => {
        await deleteSkillStage(stageId);
        await refreshAll();
      }}
    />
  );
}
