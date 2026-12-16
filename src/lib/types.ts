export type UserRole = "admin" | "athlete";
export type WeightUnit = "kg" | "lb";
export type SkillCategory = "push" | "pull" | "static" | "strength";
export type MetricType = "weighted_reps" | "reps" | "hold_seconds";
export type ReadinessStatus =
  | "building"
  | "close"
  | "ready_to_progress"
  | "deload_suggested";

export interface UserProfile {
  user_id: string;
  display_name: string;
  role: UserRole;
  preferred_unit: WeightUnit;
  default_bodyweight_kg: number;
  created_at: string;
}

export interface SkillTree {
  id: number;
  slug: string;
  name: string;
  category: SkillCategory;
  description: string;
  is_official: boolean;
  created_by: string | null;
  created_at: string;
}

export interface SkillStage {
  id: number;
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
  prerequisite_note: string | null;
}

export interface SkillTreeWithStages extends SkillTree {
  stages: SkillStage[];
}

export interface BodyweightLog {
  id: number;
  user_id: string;
  weight_kg: number;
  recorded_at: string;
  note: string | null;
}

export interface Workout {
  id: number;
  user_id: string;
  title: string;
  performed_at: string;
  bodyweight_kg: number;
  notes: string | null;
  deleted_at: string | null;
  created_at: string;
}

export interface WorkoutSet {
  id: number;
  workout_id: number;
  user_id: string;
  skill_tree_id: number;
  skill_stage_id: number;
  set_number: number;
  added_weight_kg: number;
  reps: number | null;
  hold_seconds: number | null;
  rpe: number | null;
  is_warmup: boolean;
  deleted_at: string | null;
  created_at: string;
}

export interface StageReadiness {
  stageId: number;
  readinessPct: number;
  status: ReadinessStatus;
  loggedWorkingSets: number;
  achievedTargetSets: number;
  bestSetSummary: string;
  targetSummary: string;
  targetAddedWeightKg: number | null;
  bestAddedWeightKg: number | null;
  bestE1rmAddedKg: number | null;
  bestReps: number | null;
  bestHoldSeconds: number | null;
  avgRpe: number | null;
  deloadSignal: boolean;
}

export interface SkillTreeProgress {
  tree: SkillTreeWithStages;
  stageReadiness: StageReadiness[];
  masteredStages: number;
  totalStages: number;
  currentStage: SkillStage | null;
  nextStage: SkillStage | null;
  activeReadiness: StageReadiness | null;
}

export interface ProgressionPoint {
  workoutId: number;
  date: string;
  label: string;
  bodyweightKg: number;
  topAddedWeightKg: number;
  totalE1rmKg: number;
  addedE1rmKg: number;
  bestReps: number;
  bestHoldSeconds: number;
  avgRpe: number | null;
  volumeKg: number;
}

export interface CoachPrescription {
  readinessStatus: ReadinessStatus;
  focusStageName: string;
  recommendedSets: number;
  recommendedAddedWeightKg: number | null;
  recommendedReps: number | null;
  recommendedHoldSeconds: number | null;
  targetRpe: number;
  nextProgressionStage: string | null;
  estimatedWeeksToNextStage: string;
  rationale: string;
  cues: string[];
  deloadWarning: boolean;
  source: "gemini" | "rules_engine";
  modelName: string;
}

export interface SavedCoachRecommendation {
  id: number;
  user_id: string;
  skill_tree_id: number;
  focus_stage_id: number | null;
  model_name: string;
  readiness_status: ReadinessStatus;
  recommended_sets: number;
  recommended_added_weight_kg: number | null;
  recommended_reps: number | null;
  recommended_hold_seconds: number | null;
  target_rpe: number;
  next_progression_stage: string | null;
  estimated_weeks_to_next_stage: string | null;
  rationale: string;
  cues: string[];
  deload_warning: boolean;
  created_at: string;
}
