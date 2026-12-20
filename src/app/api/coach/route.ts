import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { NextResponse } from "next/server";
import {
  buildDeterministicCoachPrescription,
  getSkillTreeProgress,
} from "@/lib/progression-engine";
import { SEED_SKILL_TREES } from "@/lib/seed-skills";
import type {
  CoachPrescription,
  SkillStage,
  SkillTree,
  SkillTreeWithStages,
  WorkoutSet,
} from "@/lib/types";
import {
  coachOutputSchema,
  coachRequestSchema,
  formatZodError,
} from "@/lib/validation";
import { getSupabaseConfig } from "@/services/supabase/config";
import { createServerSupabaseClient } from "@/services/supabase/server";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function getGeminiApiKey(): string | null {
  const raw =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    "";
  if (!raw || raw.includes("your-google-ai-studio")) {
    return null;
  }
  return raw;
}

async function generateWithGemini(params: {
  apiKey: string;
  modelName: string;
  treeName: string;
  category: string;
  stageName: string;
  metricType: string;
  targetSummary: string;
  nextStageName: string | null;
  bodyweightKg: number;
  readinessPct: number;
  deloadSignal: boolean;
  goalNote: string;
  recentSetSummary: string;
}): Promise<CoachPrescription> {
  const google = createGoogleGenerativeAI({ apiKey: params.apiKey });

  const { output } = await generateText({
    model: google(params.modelName),
    output: Output.object({ schema: coachOutputSchema }),
    system:
      "You are an elite weighted calisthenics and street-lifting strength coach (HSPU, Muscle-Up, Front Lever, Weighted Pull-Up & Dip). Give conservative, tendon-safe, mathematically grounded load and progression prescriptions in kilograms (kg). Use negative kg only for band assistance. Keep rationale and cues crisp, practical, and directly tied to the athlete's logged sets.",
    prompt: [
      `Skill Tree: ${params.treeName} (${params.category})`,
      `Current Focus Stage: ${params.stageName} (metric: ${params.metricType})`,
      `Stage Mastery Target: ${params.targetSummary}`,
      `Next Unlockable Stage: ${params.nextStageName ?? "Top stage in tree"}`,
      `Athlete Bodyweight: ${params.bodyweightKg} kg`,
      `Rules Engine Readiness: ${params.readinessPct}% (Deload Signal: ${params.deloadSignal ? "YES" : "NO"})`,
      params.goalNote ? `Athlete Note: ${params.goalNote}` : "",
      `Recent Working Sets (newest first):\n${params.recentSetSummary || "No recent sets logged yet — prescribe a conservative baseline assessment session."}`,
      "Return the structured next-session prescription in kg.",
    ]
      .filter(Boolean)
      .join("\n"),
  });

  if (!output) {
    throw new Error("Gemini returned an empty structured response.");
  }

  return {
    ...output,
    focusStageName:
      output.readinessStatus === "ready_to_progress" && output.nextProgressionStage
        ? output.nextProgressionStage
        : params.stageName,
    source: "gemini",
    modelName: params.modelName,
  };
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = coachRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error).summary },
      { status: 400 },
    );
  }

  const { skillTreeId, focusStageId, bodyweightKg, goalNote, demoPayload } = parsed.data;
  const geminiApiKey = getGeminiApiKey();
  const modelName = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  // Path A: Interactive /demo request (no database write)
  if (demoPayload) {
    const recentSummary = demoPayload.recentSets
      .slice(0, 10)
      .map((s) => {
        const perf =
          s.holdSeconds !== null ? `${s.holdSeconds}s hold` : `${s.reps ?? 0} reps`;
        const load =
          s.addedWeightKg === 0
            ? "BW"
            : `${s.addedWeightKg > 0 ? "+" : ""}${s.addedWeightKg} kg`;
        return `- ${s.date}: ${perf} @ ${load}${s.rpe ? ` (RPE ${s.rpe})` : ""}`;
      })
      .join("\n");

    if (geminiApiKey) {
      try {
        const prescription = await generateWithGemini({
          apiKey: geminiApiKey,
          modelName,
          treeName: demoPayload.treeName,
          category: demoPayload.category,
          stageName: demoPayload.stageName,
          metricType: demoPayload.metricType,
          targetSummary: demoPayload.targetSummary,
          nextStageName: demoPayload.nextStageName,
          bodyweightKg,
          readinessPct: demoPayload.readinessPct,
          deloadSignal: demoPayload.deloadSignal,
          goalNote,
          recentSetSummary: recentSummary,
        });
        return NextResponse.json({ prescription });
      } catch (err) {
        console.error("[/api/coach] Demo Gemini call failed, falling back to rules engine:", err);
        // Gracefully fall back to deterministic rules engine below
      }
    }

    const demoTree =
      SEED_SKILL_TREES.find((t) => t.id === skillTreeId) ?? SEED_SKILL_TREES[0];
    const demoStage =
      demoTree.stages.find((s) => s.id === focusStageId) ?? demoTree.stages[0];
    const nextIdx = demoTree.stages.findIndex((s) => s.id === demoStage.id) + 1;
    const nextStage = demoTree.stages[nextIdx] ?? null;

    const syntheticSets: WorkoutSet[] = demoPayload.recentSets.map((s, idx) => ({
      id: idx + 1,
      workout_id: 1,
      user_id: "demo",
      skill_tree_id: demoTree.id,
      skill_stage_id: demoStage.id,
      set_number: idx + 1,
      added_weight_kg: s.addedWeightKg,
      reps: s.reps,
      hold_seconds: s.holdSeconds,
      rpe: s.rpe,
      is_warmup: false,
      deleted_at: null,
      created_at: s.date,
    }));

    const progress = getSkillTreeProgress(demoTree, syntheticSets, bodyweightKg);
    const activeReadiness =
      progress.stageReadiness.find((r) => r.stageId === demoStage.id) ??
      progress.stageReadiness[0];

    const prescription = buildDeterministicCoachPrescription({
      stage: demoStage,
      nextStage,
      readiness: activeReadiness,
      bodyweightKg,
    });
    return NextResponse.json({ prescription });
  }

  // Path B: Authenticated Supabase user request
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return NextResponse.json(
      { error: "Supabase is not configured on this server." },
      { status: 503 },
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const [
    { data: treeRow, error: treeErr },
    { data: stageRows, error: stageErr },
    { data: setRows, error: setsErr },
  ] = await Promise.all([
    supabase.from("skill_trees").select("*").eq("id", skillTreeId).single(),
    supabase
      .from("skill_stages")
      .select("*")
      .eq("skill_tree_id", skillTreeId)
      .order("stage_order", { ascending: true }),
    supabase
      .from("workout_sets")
      .select("*")
      .eq("skill_tree_id", skillTreeId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  if (treeErr || !treeRow) {
    return NextResponse.json({ error: "Skill tree not found." }, { status: 404 });
  }
  if (stageErr) {
    return NextResponse.json({ error: stageErr.message }, { status: 500 });
  }
  if (setsErr) {
    return NextResponse.json({ error: setsErr.message }, { status: 500 });
  }

  const tree: SkillTreeWithStages = {
    ...(treeRow as SkillTree),
    stages: ((stageRows ?? []) as SkillStage[]).map((s) => ({
      ...s,
      target_added_weight_pct_bw:
        s.target_added_weight_pct_bw !== null
          ? Number(s.target_added_weight_pct_bw)
          : null,
      max_rpe: Number(s.max_rpe),
    })),
  };

  if (tree.stages.length === 0) {
    return NextResponse.json(
      { error: "This skill tree has no progression stages yet." },
      { status: 400 },
    );
  }

  const normalizedSets: WorkoutSet[] = ((setRows ?? []) as WorkoutSet[]).map((s) => ({
    ...s,
    added_weight_kg: Number(s.added_weight_kg),
    rpe: s.rpe !== null ? Number(s.rpe) : null,
  }));

  const progress = getSkillTreeProgress(tree, normalizedSets, bodyweightKg);
  const chosenStage =
    (focusStageId ? tree.stages.find((s) => s.id === focusStageId) : null) ??
    progress.currentStage ??
    tree.stages[0];

  const chosenIndex = tree.stages.findIndex((s) => s.id === chosenStage.id);
  const nextStage = tree.stages[chosenIndex + 1] ?? null;
  const readiness =
    progress.stageReadiness.find((r) => r.stageId === chosenStage.id) ??
    progress.stageReadiness[0];

  const recentSetSummary = normalizedSets
    .filter((s) => !s.is_warmup && s.skill_stage_id === chosenStage.id)
    .slice(0, 12)
    .map((s) => {
      const perf =
        s.hold_seconds !== null ? `${s.hold_seconds}s hold` : `${s.reps ?? 0} reps`;
      const load =
        s.added_weight_kg === 0
          ? "BW"
          : `${s.added_weight_kg > 0 ? "+" : ""}${s.added_weight_kg} kg`;
      return `- ${s.created_at.slice(0, 10)}: ${perf} @ ${load}${s.rpe ? ` (RPE ${s.rpe})` : ""}`;
    })
    .join("\n");

  let prescription: CoachPrescription;
  if (geminiApiKey) {
    try {
      prescription = await generateWithGemini({
        apiKey: geminiApiKey,
        modelName,
        treeName: tree.name,
        category: tree.category,
        stageName: chosenStage.name,
        metricType: chosenStage.metric_type,
        targetSummary: readiness.targetSummary,
        nextStageName: nextStage?.name ?? null,
        bodyweightKg,
        readinessPct: readiness.readinessPct,
        deloadSignal: readiness.deloadSignal,
        goalNote,
        recentSetSummary,
      });
    } catch (err) {
      console.error("[/api/coach] Gemini call failed, falling back to rules engine:", err);
      prescription = buildDeterministicCoachPrescription({
        stage: chosenStage,
        nextStage,
        readiness,
        bodyweightKg,
      });
    }
  } else {
    prescription = buildDeterministicCoachPrescription({
      stage: chosenStage,
      nextStage,
      readiness,
      bodyweightKg,
    });
  }

  // Persist prescription in Postgres (protected by RLS: user_id = auth.uid())
  await supabase.from("coach_recommendations").insert({
    user_id: user.id,
    skill_tree_id: tree.id,
    focus_stage_id: chosenStage.id,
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
  });

  return NextResponse.json({ prescription });
}
