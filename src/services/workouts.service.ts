import type {
  BodyweightLog,
  SavedCoachRecommendation,
  UserProfile,
  WeightUnit,
  Workout,
  WorkoutSet,
} from "@/lib/types";
import {
  bodyweightLogSchema,
  createSetSchema,
  createWorkoutSchema,
  formatZodError,
  profileUpdateSchema,
} from "@/lib/validation";
import { createClient } from "./supabase/client";

function formatError(error: { message: string; code?: string }): Error {
  if (error.code === "42501") {
    if (error.message?.toLowerCase().includes("row-level security")) {
      return new Error("Permission denied by database Row-Level Security policy.");
    }
    return new Error(
      `Database permission error: ${error.message}. Run the GRANT block from 0001_initial_schema.sql in Supabase SQL Editor.`,
    );
  }
  return new Error(error.message || "Database request failed.");
}

export async function loadAthleteWorkspaceData(): Promise<{
  profile: UserProfile;
  bodyweightLogs: BodyweightLog[];
  workouts: Workout[];
  sets: WorkoutSet[];
  recommendations: SavedCoachRecommendation[];
}> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please sign in to access your training dashboard.");
  }

  const [
    { data: profileData, error: profileErr },
    { data: bwData, error: bwErr },
    { data: workoutData, error: workoutErr },
    { data: setsData, error: setsErr },
    { data: recsData, error: recsErr },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("bodyweight_logs")
      .select("*")
      .order("recorded_at", { ascending: false })
      .limit(30),
    supabase
      .from("workouts")
      .select("*")
      .is("deleted_at", null)
      .order("performed_at", { ascending: false })
      .limit(60),
    supabase
      .from("workout_sets")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(400),
    supabase
      .from("coach_recommendations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (profileErr) throw formatError(profileErr);
  if (bwErr) throw formatError(bwErr);
  if (workoutErr) throw formatError(workoutErr);
  if (setsErr) throw formatError(setsErr);
  if (recsErr) throw formatError(recsErr);

  let profile = profileData as UserProfile | null;
  if (!profile) {
    const fallbackName = (user.email ?? "Athlete").split("@")[0].slice(0, 40);
    const { data: created, error: insertErr } = await supabase
      .from("profiles")
      .insert({ user_id: user.id, display_name: fallbackName, role: "athlete" })
      .select("*")
      .single();
    if (insertErr) throw formatError(insertErr);
    profile = created as UserProfile;
  }

  return {
    profile: {
      ...profile,
      default_bodyweight_kg: Number(profile.default_bodyweight_kg),
    },
    bodyweightLogs: ((bwData ?? []) as BodyweightLog[]).map((b) => ({
      ...b,
      weight_kg: Number(b.weight_kg),
    })),
    workouts: ((workoutData ?? []) as Workout[]).map((w) => ({
      ...w,
      bodyweight_kg: Number(w.bodyweight_kg),
    })),
    sets: ((setsData ?? []) as WorkoutSet[]).map((s) => ({
      ...s,
      added_weight_kg: Number(s.added_weight_kg),
      rpe: s.rpe !== null ? Number(s.rpe) : null,
    })),
    recommendations: ((recsData ?? []) as SavedCoachRecommendation[]).map((r) => ({
      ...r,
      recommended_added_weight_kg:
        r.recommended_added_weight_kg !== null
          ? Number(r.recommended_added_weight_kg)
          : null,
      target_rpe: Number(r.target_rpe),
    })),
  };
}

export async function updateProfilePreferences(input: {
  display_name: string;
  preferred_unit: WeightUnit;
  default_bodyweight_kg: number;
}): Promise<UserProfile> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) throw new Error(formatZodError(parsed.error).summary);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in first.");

  const { data, error } = await supabase
    .from("profiles")
    .update(parsed.data)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) throw formatError(error);
  return {
    ...(data as UserProfile),
    default_bodyweight_kg: Number((data as UserProfile).default_bodyweight_kg),
  };
}

export async function logBodyweight(input: {
  weight_kg: number;
  note?: string | null;
}): Promise<BodyweightLog> {
  const parsed = bodyweightLogSchema.safeParse(input);
  if (!parsed.success) throw new Error(formatZodError(parsed.error).summary);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in first.");

  const { data, error } = await supabase
    .from("bodyweight_logs")
    .insert({ user_id: user.id, ...parsed.data })
    .select("*")
    .single();

  if (error) throw formatError(error);

  // Also keep default bodyweight synced on profile
  await supabase
    .from("profiles")
    .update({ default_bodyweight_kg: parsed.data.weight_kg })
    .eq("user_id", user.id);

  return { ...(data as BodyweightLog), weight_kg: Number((data as BodyweightLog).weight_kg) };
}

export async function createWorkout(input: {
  title: string;
  bodyweight_kg: number;
  notes?: string | null;
}): Promise<Workout> {
  const parsed = createWorkoutSchema.safeParse(input);
  if (!parsed.success) throw new Error(formatZodError(parsed.error).summary);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in first.");

  const { data, error } = await supabase
    .from("workouts")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      bodyweight_kg: parsed.data.bodyweight_kg,
      notes: parsed.data.notes ?? null,
    })
    .select("*")
    .single();

  if (error) throw formatError(error);
  return { ...(data as Workout), bodyweight_kg: Number((data as Workout).bodyweight_kg) };
}

export async function softDeleteWorkout(workoutId: number): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("workouts")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", workoutId);
  if (error) throw formatError(error);
}

export async function restoreWorkout(workoutId: number): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("workouts")
    .update({ deleted_at: null })
    .eq("id", workoutId);
  if (error) throw formatError(error);
}

export async function addWorkoutSet(input: {
  workout_id: number;
  skill_tree_id: number;
  skill_stage_id: number;
  set_number: number;
  added_weight_kg: number;
  reps: number | null;
  hold_seconds: number | null;
  rpe: number | null;
  is_warmup?: boolean;
}): Promise<WorkoutSet> {
  const parsed = createSetSchema.safeParse(input);
  if (!parsed.success) throw new Error(formatZodError(parsed.error).summary);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in first.");

  const { data, error } = await supabase
    .from("workout_sets")
    .insert({
      user_id: user.id,
      ...parsed.data,
    })
    .select("*")
    .single();

  if (error) throw formatError(error);
  const row = data as WorkoutSet;
  return {
    ...row,
    added_weight_kg: Number(row.added_weight_kg),
    rpe: row.rpe !== null ? Number(row.rpe) : null,
  };
}

export async function softDeleteSet(setId: number): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("workout_sets")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", setId);
  if (error) throw formatError(error);
}

export async function restoreSet(setId: number): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("workout_sets")
    .update({ deleted_at: null })
    .eq("id", setId);
  if (error) throw formatError(error);
}
