import type {
  BodyweightLog,
  SavedCoachRecommendation,
  UserProfile,
  Workout,
  WorkoutSet,
} from "./types";

export const DEMO_USER_ID = "demo-athlete-dan";

export const DEMO_PROFILE: UserProfile = {
  user_id: DEMO_USER_ID,
  display_name: "Dan",
  role: "athlete",
  preferred_unit: "kg",
  default_bodyweight_kg: 72.5,
  created_at: "2026-01-01T08:00:00Z",
};

export const DEMO_BODYWEIGHT_LOGS: BodyweightLog[] = [
  { id: 4, user_id: DEMO_USER_ID, weight_kg: 72.5, recorded_at: "2026-12-14T07:30:00Z", note: "Current baseline" },
  { id: 3, user_id: DEMO_USER_ID, weight_kg: 72.6, recorded_at: "2026-12-03T07:30:00Z", note: "Feeling lean" },
  { id: 2, user_id: DEMO_USER_ID, weight_kg: 72.9, recorded_at: "2026-11-19T07:30:00Z", note: null },
  { id: 1, user_id: DEMO_USER_ID, weight_kg: 73.2, recorded_at: "2026-11-05T07:30:00Z", note: "Morning fasted" },
];

export const DEMO_WORKOUTS: Workout[] = [
  {
    id: 1,
    user_id: DEMO_USER_ID,
    title: "Weighted Pull + Front Lever",
    performed_at: "2026-11-10T18:00:00Z",
    bodyweight_kg: 73.1,
    notes: "Baseline weighted pull-ups and tuck front lever holds.",
    deleted_at: null,
    created_at: "2026-11-10T18:00:00Z",
  },
  {
    id: 2,
    user_id: DEMO_USER_ID,
    title: "Weighted Push + HSPU Prep",
    performed_at: "2026-11-14T18:00:00Z",
    bodyweight_kg: 73.0,
    notes: "Dips moved fast; box pike push-ups getting deep.",
    deleted_at: null,
    created_at: "2026-11-14T18:00:00Z",
  },
  {
    id: 3,
    user_id: DEMO_USER_ID,
    title: "Weighted Pull + Explosive Pulls",
    performed_at: "2026-11-22T18:00:00Z",
    bodyweight_kg: 72.8,
    notes: "Bumped pull-ups to +20 kg; chest-to-bar feeling snappy.",
    deleted_at: null,
    created_at: "2026-11-22T18:00:00Z",
  },
  {
    id: 4,
    user_id: DEMO_USER_ID,
    title: "Weighted Push + Wall HeSPU",
    performed_at: "2026-11-29T18:00:00Z",
    bodyweight_kg: 72.7,
    notes: "Weighted dips up to +27.5 kg.",
    deleted_at: null,
    created_at: "2026-11-29T18:00:00Z",
  },
  {
    id: 5,
    user_id: DEMO_USER_ID,
    title: "Weighted Pull + Adv. Tuck FL",
    performed_at: "2026-12-06T18:00:00Z",
    bodyweight_kg: 72.6,
    notes: "Hit +22.5 kg for clean 5s! Starting Adv. Tuck FL holds.",
    deleted_at: null,
    created_at: "2026-12-06T18:00:00Z",
  },
  {
    id: 6,
    user_id: DEMO_USER_ID,
    title: "Heavy Upper Skills + Weighted",
    performed_at: "2026-12-14T18:00:00Z",
    bodyweight_kg: 72.5,
    notes: "Hit +25 kg weighted pull-ups and +32.5 kg dips! Close to unlocking next stages.",
    deleted_at: null,
    created_at: "2026-12-14T18:00:00Z",
  },
];

export const DEMO_SETS: WorkoutSet[] = [
  // Workout 1 (Nov 10) — Weighted Pull-Up (+17.5 kg) + Tuck Front Lever
  { id: 1, workout_id: 1, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 102, set_number: 1, added_weight_kg: 17.5, reps: 6, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-10T18:10:00Z" },
  { id: 2, workout_id: 1, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 102, set_number: 2, added_weight_kg: 17.5, reps: 6, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-10T18:14:00Z" },
  { id: 3, workout_id: 1, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 102, set_number: 3, added_weight_kg: 17.5, reps: 6, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-11-10T18:18:00Z" },
  { id: 4, workout_id: 1, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 501, set_number: 1, added_weight_kg: 0, reps: null, hold_seconds: 20, rpe: 7.5, is_warmup: false, deleted_at: null, created_at: "2026-11-10T18:30:00Z" },
  { id: 5, workout_id: 1, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 501, set_number: 2, added_weight_kg: 0, reps: null, hold_seconds: 22, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-10T18:33:00Z" },
  { id: 6, workout_id: 1, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 501, set_number: 3, added_weight_kg: 0, reps: null, hold_seconds: 20, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-10T18:36:00Z" },
  { id: 7, workout_id: 1, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 501, set_number: 4, added_weight_kg: 0, reps: null, hold_seconds: 20, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-10T18:39:00Z" },

  // Workout 2 (Nov 14) — Weighted Dip (+22.5 kg) + Box Pike Push-Up
  { id: 8, workout_id: 2, user_id: DEMO_USER_ID, skill_tree_id: 2, skill_stage_id: 202, set_number: 1, added_weight_kg: 22.5, reps: 8, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-14T18:10:00Z" },
  { id: 9, workout_id: 2, user_id: DEMO_USER_ID, skill_tree_id: 2, skill_stage_id: 202, set_number: 2, added_weight_kg: 22.5, reps: 8, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-14T18:14:00Z" },
  { id: 10, workout_id: 2, user_id: DEMO_USER_ID, skill_tree_id: 2, skill_stage_id: 202, set_number: 3, added_weight_kg: 22.5, reps: 8, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-11-14T18:18:00Z" },
  { id: 11, workout_id: 2, user_id: DEMO_USER_ID, skill_tree_id: 3, skill_stage_id: 302, set_number: 1, added_weight_kg: 0, reps: 8, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-14T18:30:00Z" },
  { id: 12, workout_id: 2, user_id: DEMO_USER_ID, skill_tree_id: 3, skill_stage_id: 302, set_number: 2, added_weight_kg: 0, reps: 8, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-14T18:34:00Z" },
  { id: 13, workout_id: 2, user_id: DEMO_USER_ID, skill_tree_id: 3, skill_stage_id: 302, set_number: 3, added_weight_kg: 0, reps: 8, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-11-14T18:38:00Z" },

  // Workout 3 (Nov 22) — Weighted Pull-Up (+20 kg) + Explosive Chest-to-Bar
  { id: 14, workout_id: 3, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 1, added_weight_kg: 20, reps: 5, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-22T18:10:00Z" },
  { id: 15, workout_id: 3, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 2, added_weight_kg: 20, reps: 5, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-22T18:14:00Z" },
  { id: 16, workout_id: 3, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 3, added_weight_kg: 20, reps: 5, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-11-22T18:18:00Z" },
  { id: 17, workout_id: 3, user_id: DEMO_USER_ID, skill_tree_id: 4, skill_stage_id: 401, set_number: 1, added_weight_kg: 0, reps: 6, hold_seconds: null, rpe: 7.5, is_warmup: false, deleted_at: null, created_at: "2026-11-22T18:30:00Z" },
  { id: 18, workout_id: 3, user_id: DEMO_USER_ID, skill_tree_id: 4, skill_stage_id: 401, set_number: 2, added_weight_kg: 0, reps: 6, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-22T18:33:00Z" },
  { id: 19, workout_id: 3, user_id: DEMO_USER_ID, skill_tree_id: 4, skill_stage_id: 401, set_number: 3, added_weight_kg: 0, reps: 6, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-22T18:36:00Z" },
  { id: 20, workout_id: 3, user_id: DEMO_USER_ID, skill_tree_id: 4, skill_stage_id: 401, set_number: 4, added_weight_kg: 0, reps: 6, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-22T18:39:00Z" },

  // Workout 4 (Nov 29) — Weighted Dip (+27.5 kg) + Chest-to-Wall HeSPU
  { id: 21, workout_id: 4, user_id: DEMO_USER_ID, skill_tree_id: 2, skill_stage_id: 203, set_number: 1, added_weight_kg: 27.5, reps: 5, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-29T18:10:00Z" },
  { id: 22, workout_id: 4, user_id: DEMO_USER_ID, skill_tree_id: 2, skill_stage_id: 203, set_number: 2, added_weight_kg: 27.5, reps: 5, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-11-29T18:14:00Z" },
  { id: 23, workout_id: 4, user_id: DEMO_USER_ID, skill_tree_id: 3, skill_stage_id: 303, set_number: 1, added_weight_kg: 0, reps: 4, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-11-29T18:28:00Z" },
  { id: 24, workout_id: 4, user_id: DEMO_USER_ID, skill_tree_id: 3, skill_stage_id: 303, set_number: 2, added_weight_kg: 0, reps: 4, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-11-29T18:32:00Z" },
  { id: 25, workout_id: 4, user_id: DEMO_USER_ID, skill_tree_id: 3, skill_stage_id: 303, set_number: 3, added_weight_kg: 0, reps: 4, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-11-29T18:36:00Z" },

  // Workout 5 (Dec 6) — Weighted Pull-Up (+22.5 kg) + Adv. Tuck Front Lever
  { id: 26, workout_id: 5, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 1, added_weight_kg: 22.5, reps: 5, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-12-06T18:10:00Z" },
  { id: 27, workout_id: 5, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 2, added_weight_kg: 22.5, reps: 5, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-12-06T18:14:00Z" },
  { id: 28, workout_id: 5, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 3, added_weight_kg: 22.5, reps: 5, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-06T18:18:00Z" },
  { id: 29, workout_id: 5, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 502, set_number: 1, added_weight_kg: 0, reps: null, hold_seconds: 10, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-12-06T18:30:00Z" },
  { id: 30, workout_id: 5, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 502, set_number: 2, added_weight_kg: 0, reps: null, hold_seconds: 11, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-06T18:33:00Z" },
  { id: 31, workout_id: 5, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 502, set_number: 3, added_weight_kg: 0, reps: null, hold_seconds: 10, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-06T18:36:00Z" },

  // Workout 6 (Dec 14) — Weighted Pull-Up (+25 kg), Weighted Dip (+32.5 kg), Wall HeSPU (5 reps), Adv. Tuck FL (12s)
  { id: 32, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 1, added_weight_kg: 25, reps: 5, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:10:00Z" },
  { id: 33, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 2, added_weight_kg: 25, reps: 5, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:14:00Z" },
  { id: 34, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 1, skill_stage_id: 103, set_number: 3, added_weight_kg: 25, reps: 5, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:18:00Z" },
  { id: 35, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 2, skill_stage_id: 203, set_number: 1, added_weight_kg: 32.5, reps: 5, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:24:00Z" },
  { id: 36, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 2, skill_stage_id: 203, set_number: 2, added_weight_kg: 32.5, reps: 5, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:28:00Z" },
  { id: 37, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 3, skill_stage_id: 303, set_number: 1, added_weight_kg: 0, reps: 5, hold_seconds: null, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:36:00Z" },
  { id: 38, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 5, skill_stage_id: 502, set_number: 1, added_weight_kg: 0, reps: null, hold_seconds: 12, rpe: 8.5, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:45:00Z" },
  { id: 39, workout_id: 6, user_id: DEMO_USER_ID, skill_tree_id: 4, skill_stage_id: 402, set_number: 1, added_weight_kg: 0, reps: 3, hold_seconds: null, rpe: 8, is_warmup: false, deleted_at: null, created_at: "2026-12-14T18:52:00Z" },
];

export const DEMO_SAVED_RECOMMENDATIONS: SavedCoachRecommendation[] = [
  {
    id: 1,
    user_id: DEMO_USER_ID,
    skill_tree_id: 1,
    focus_stage_id: 103,
    model_name: "Gemini Coach (Sample)",
    readiness_status: "close",
    recommended_sets: 4,
    recommended_added_weight_kg: 25.5,
    recommended_reps: 5,
    recommended_hold_seconds: null,
    target_rpe: 8.5,
    next_progression_stage: "Advanced Weighted (+55% BW)",
    estimated_weeks_to_next_stage: "1–2 weeks to lock in 4×5 @ +25.5 kg",
    rationale:
      "You've progressed smoothly from +17.5 kg to +25 kg for 3×5 at RPE 8–8.5. Add one working set at +25.5 kg (35% BW) next session to clear the Intermediate Weighted benchmark and build pull speed for Bar Muscle-Ups.",
    cues: [
      "Keep hollow body tension and pause 0.5s at dead hang between every rep.",
      "Take a full 3-minute rest so set 4 stays under RPE 8.5.",
      "Pair with 2 sets of explosive chest-to-bar pull-ups on a second weekly session.",
    ],
    deload_warning: false,
    created_at: "2026-12-14T19:15:00Z",
  },
];
