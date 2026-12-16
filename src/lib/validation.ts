import { z } from "zod";

export const profileUpdateSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Display name is required.")
    .max(40, "Display name must be 40 characters or fewer."),
  preferred_unit: z.enum(["kg", "lb"]).default("kg"),
  default_bodyweight_kg: z
    .number()
    .min(30, "Bodyweight must be at least 30 kg.")
    .max(250, "Bodyweight must be 250 kg or less."),
});

export const bodyweightLogSchema = z.object({
  weight_kg: z
    .number()
    .min(30, "Bodyweight must be at least 30 kg.")
    .max(250, "Bodyweight must be 250 kg or less."),
  note: z
    .string()
    .trim()
    .max(140, "Note must be 140 characters or fewer.")
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const createWorkoutSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Session title must be at least 2 characters.")
    .max(80, "Session title must be 80 characters or fewer."),
  bodyweight_kg: z
    .number()
    .min(30, "Bodyweight must be at least 30 kg.")
    .max(250, "Bodyweight must be 250 kg or less."),
  performed_at: z.string().datetime().optional(),
  notes: z
    .string()
    .trim()
    .max(400, "Notes must be 400 characters or fewer.")
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const createSetSchema = z
  .object({
    workout_id: z.number().int().positive(),
    skill_tree_id: z.number().int().positive(),
    skill_stage_id: z.number().int().positive(),
    set_number: z.number().int().min(1).max(30).default(1),
    added_weight_kg: z
      .number()
      .min(-60, "Band assistance cannot exceed -60 kg.")
      .max(200, "Added weight cannot exceed +200 kg.")
      .default(0),
    reps: z.number().int().min(1).max(100).nullable().optional().default(null),
    hold_seconds: z.number().int().min(1).max(300).nullable().optional().default(null),
    rpe: z
      .number()
      .min(5, "RPE must be between 5 and 10.")
      .max(10, "RPE must be between 5 and 10.")
      .nullable()
      .optional()
      .default(null),
    is_warmup: z.boolean().default(false),
  })
  .refine((data) => data.reps !== null || data.hold_seconds !== null, {
    message: "Enter either reps or hold seconds for this set.",
    path: ["reps"],
  });

export const createSkillTreeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Skill tree name must be at least 2 characters.")
    .max(60, "Skill tree name must be 60 characters or fewer."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens.")
    .min(2)
    .max(60),
  category: z.enum(["push", "pull", "static", "strength"]),
  description: z
    .string()
    .trim()
    .min(8, "Add a short description (at least 8 characters).")
    .max(300, "Description must be 300 characters or fewer."),
});

export const upsertSkillStageSchema = z
  .object({
    skill_tree_id: z.number().int().positive(),
    stage_order: z.number().int().min(1).max(20),
    name: z
      .string()
      .trim()
      .min(2, "Stage name must be at least 2 characters.")
      .max(80, "Stage name must be 80 characters or fewer."),
    metric_type: z.enum(["weighted_reps", "reps", "hold_seconds"]),
    target_sets: z.number().int().min(1).max(10).default(3),
    target_reps: z.number().int().min(1).max(50).nullable().optional().default(null),
    target_hold_seconds: z.number().int().min(3).max(180).nullable().optional().default(null),
    target_added_weight_pct_bw: z
      .number()
      .min(-50)
      .max(200)
      .nullable()
      .optional()
      .default(null),
    max_rpe: z.number().min(6).max(10).default(8.5),
    form_cues: z
      .string()
      .trim()
      .min(5, "Add concise form cues so athletes know what clean reps look like.")
      .max(320),
    prerequisite_note: z
      .string()
      .trim()
      .max(200)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine(
    (data) =>
      (data.metric_type === "hold_seconds" && data.target_hold_seconds !== null) ||
      (data.metric_type !== "hold_seconds" && data.target_reps !== null),
    {
      message: "Provide target hold seconds for static holds, or target reps for rep stages.",
      path: ["target_reps"],
    },
  );

export const coachRequestSchema = z.object({
  skillTreeId: z.number().int().positive(),
  focusStageId: z.number().int().positive().nullable().optional(),
  bodyweightKg: z.number().min(30).max(250),
  goalNote: z.string().trim().max(240).optional().default(""),
  demoPayload: z
    .object({
      treeName: z.string(),
      category: z.enum(["push", "pull", "static", "strength"]),
      stageName: z.string(),
      metricType: z.enum(["weighted_reps", "reps", "hold_seconds"]),
      targetSummary: z.string(),
      nextStageName: z.string().nullable(),
      readinessPct: z.number().min(0).max(100),
      deloadSignal: z.boolean(),
      recentSets: z.array(
        z.object({
          date: z.string(),
          addedWeightKg: z.number(),
          reps: z.number().nullable(),
          holdSeconds: z.number().nullable(),
          rpe: z.number().nullable(),
        }),
      ),
    })
    .optional(),
});

// Strict structured JSON schema enforced on Gemini AI Coach responses
export const coachOutputSchema = z.object({
  readinessStatus: z.enum(["building", "close", "ready_to_progress", "deload_suggested"]),
  recommendedSets: z.number().int().min(1).max(8),
  recommendedAddedWeightKg: z.number().min(-60).max(200).nullable(),
  recommendedReps: z.number().int().min(1).max(30).nullable(),
  recommendedHoldSeconds: z.number().int().min(3).max(120).nullable(),
  targetRpe: z.number().min(6).max(9.5),
  nextProgressionStage: z.string().nullable(),
  estimatedWeeksToNextStage: z.string().min(2).max(60),
  rationale: z.string().min(20).max(600),
  cues: z.array(z.string().min(5).max(160)).min(2).max(4),
  deloadWarning: z.boolean(),
});

export function formatZodError(error: z.ZodError): {
  summary: string;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return {
    summary: error.issues[0]?.message ?? "Please check your inputs and try again.",
    fieldErrors,
  };
}
