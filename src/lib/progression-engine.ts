import type {
  CoachPrescription,
  ProgressionPoint,
  ReadinessStatus,
  SkillStage,
  SkillTreeProgress,
  SkillTreeWithStages,
  StageReadiness,
  WeightUnit,
  Workout,
  WorkoutSet,
} from "./types";

const KG_TO_LB = 2.2046226218;

export function roundToHalfKg(kg: number): number {
  return Math.round(kg * 2) / 2;
}

export function roundToQuarter(value: number): number {
  return Math.round(value * 4) / 4;
}

export function kgToLb(kg: number): number {
  return Math.round(kg * KG_TO_LB * 10) / 10;
}

export function lbToKg(lb: number): number {
  return Math.round((lb / KG_TO_LB) * 10) / 10;
}

export function formatWeight(
  kg: number,
  unit: WeightUnit = "kg",
  options: { signed?: boolean } = {},
): string {
  const converted = unit === "lb" ? kgToLb(kg) : Math.round(kg * 10) / 10;
  const prefix = options.signed && converted > 0 ? "+" : "";
  return `${prefix}${converted} ${unit}`;
}

export function getActiveWorkouts(workouts: Workout[]): Workout[] {
  return workouts.filter((w) => w.deleted_at === null);
}

export function getActiveWorkingSets(sets: WorkoutSet[]): WorkoutSet[] {
  return sets.filter((s) => s.deleted_at === null && !s.is_warmup);
}

/**
 * Total effective system load in kg.
 * Supports positive added belt weights (+20 kg) and negative band assistance (-10 kg).
 */
export function calculateTotalLoadKg(bodyweightKg: number, addedWeightKg: number): number {
  return Math.max(5, Math.round((bodyweightKg + addedWeightKg) * 10) / 10);
}

/**
 * Calisthenics Epley estimated 1RM using total system load (bodyweight + added weight),
 * then subtracting bodyweight to return estimated 1RM added weight.
 */
export function calculateCalisthenicsE1RM(
  bodyweightKg: number,
  addedWeightKg: number,
  reps: number,
): {
  totalE1rmKg: number;
  addedE1rmKg: number;
  pctBodyweight: number;
} {
  const clampedReps = Math.max(1, Math.min(20, reps));
  const totalLoad = calculateTotalLoadKg(bodyweightKg, addedWeightKg);
  const totalE1rmKg =
    clampedReps === 1
      ? totalLoad
      : Math.round(totalLoad * (1 + clampedReps / 30) * 10) / 10;
  const addedE1rmKg = Math.round((totalE1rmKg - bodyweightKg) * 10) / 10;
  const pctBodyweight =
    bodyweightKg > 0 ? Math.round((addedE1rmKg / bodyweightKg) * 1000) / 10 : 0;

  return { totalE1rmKg, addedE1rmKg, pctBodyweight };
}

export function calculateSetVolumeKg(
  bodyweightKg: number,
  addedWeightKg: number,
  reps: number | null,
): number {
  if (!reps || reps <= 0) return 0;
  return Math.round(calculateTotalLoadKg(bodyweightKg, addedWeightKg) * reps);
}

/**
 * Detect fatigue / deload signal when recent working sets average very high RPE (>= 9.2)
 * across at least 4 sets, indicating accumulated central/tendon fatigue.
 */
export function detectDeloadSignal(recentWorkingSets: WorkoutSet[]): {
  deloadSignal: boolean;
  avgRpe: number | null;
} {
  const rpeValues = recentWorkingSets
    .slice(0, 8)
    .map((s) => s.rpe)
    .filter((r): r is number => typeof r === "number" && r > 0);

  if (rpeValues.length === 0) {
    return { deloadSignal: false, avgRpe: null };
  }

  const avgRpe =
    Math.round((rpeValues.reduce((sum, v) => sum + v, 0) / rpeValues.length) * 10) / 10;

  return {
    deloadSignal: rpeValues.length >= 4 && avgRpe >= 9.2,
    avgRpe,
  };
}

export function formatStageTarget(
  stage: SkillStage,
  bodyweightKg: number,
  unit: WeightUnit = "kg",
): string {
  if (stage.metric_type === "hold_seconds") {
    return `${stage.target_sets}×${stage.target_hold_seconds ?? 15}s @ RPE ≤ ${stage.max_rpe}`;
  }
  if (stage.metric_type === "weighted_reps") {
    const targetAdded =
      stage.target_added_weight_pct_bw !== null
        ? roundToHalfKg((bodyweightKg * stage.target_added_weight_pct_bw) / 100)
        : 0;
    const loadLabel =
      targetAdded === 0 ? "BW" : formatWeight(targetAdded, unit, { signed: true });
    return `${stage.target_sets}×${stage.target_reps ?? 5} @ ${loadLabel} (RPE ≤ ${stage.max_rpe})`;
  }
  return `${stage.target_sets}×${stage.target_reps ?? 8} reps @ RPE ≤ ${stage.max_rpe}`;
}

/**
 * Evaluate how close an athlete is to mastering a specific skill stage (0..100%).
 * Uses only active (non-deleted, non-warmup) sets on that stage.
 */
export function evaluateStageReadiness(
  stage: SkillStage,
  allSets: WorkoutSet[],
  bodyweightKg: number,
  unit: WeightUnit = "kg",
): StageReadiness {
  const stageSets = getActiveWorkingSets(allSets)
    .filter((s) => s.skill_stage_id === stage.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const targetAddedWeightKg =
    stage.target_added_weight_pct_bw !== null
      ? roundToHalfKg((bodyweightKg * stage.target_added_weight_pct_bw) / 100)
      : null;

  const targetSummary = formatStageTarget(stage, bodyweightKg, unit);

  if (stageSets.length === 0) {
    return {
      stageId: stage.id,
      readinessPct: 0,
      status: "building",
      loggedWorkingSets: 0,
      achievedTargetSets: 0,
      bestSetSummary: "No working sets logged yet",
      targetSummary,
      targetAddedWeightKg,
      bestAddedWeightKg: null,
      bestE1rmAddedKg: null,
      bestReps: null,
      bestHoldSeconds: null,
      avgRpe: null,
      deloadSignal: false,
    };
  }

  // Evaluate over the most recent 12 working sets on this stage
  const recent = stageSets.slice(0, 12);
  const { deloadSignal, avgRpe } = detectDeloadSignal(recent);

  let bestAddedWeightKg: number | null = null;
  let bestE1rmAddedKg: number | null = null;
  let bestReps: number | null = null;
  let bestHoldSeconds: number | null = null;
  let achievedTargetSets = 0;
  let bestSetRatio = 0;
  let bestSetSummary = "";

  for (const s of recent) {
    if (bestAddedWeightKg === null || s.added_weight_kg > bestAddedWeightKg) {
      bestAddedWeightKg = s.added_weight_kg;
    }
    if (s.reps !== null && (bestReps === null || s.reps > bestReps)) {
      bestReps = s.reps;
    }
    if (
      s.hold_seconds !== null &&
      (bestHoldSeconds === null || s.hold_seconds > bestHoldSeconds)
    ) {
      bestHoldSeconds = s.hold_seconds;
    }
    if (s.reps !== null) {
      const e1rm = calculateCalisthenicsE1RM(bodyweightKg, s.added_weight_kg, s.reps);
      if (bestE1rmAddedKg === null || e1rm.addedE1rmKg > bestE1rmAddedKg) {
        bestE1rmAddedKg = e1rm.addedE1rmKg;
      }
    }

    const rpeOk = s.rpe === null || s.rpe <= stage.max_rpe;
    let ratio = 0;

    if (stage.metric_type === "hold_seconds") {
      const targetHold = stage.target_hold_seconds ?? 15;
      const actualHold = s.hold_seconds ?? 0;
      ratio = Math.min(1, actualHold / targetHold);
      if (actualHold >= targetHold && rpeOk) {
        achievedTargetSets += 1;
      }
    } else if (stage.metric_type === "weighted_reps") {
      const targetReps = stage.target_reps ?? 5;
      const targetTotal = calculateTotalLoadKg(bodyweightKg, targetAddedWeightKg ?? 0);
      const actualTotal = calculateTotalLoadKg(bodyweightKg, s.added_weight_kg);
      const loadRatio = Math.min(1, actualTotal / targetTotal);
      const repRatio = Math.min(1, (s.reps ?? 0) / targetReps);
      ratio = loadRatio * 0.65 + repRatio * 0.35;
      if (
        s.added_weight_kg >= (targetAddedWeightKg ?? 0) &&
        (s.reps ?? 0) >= targetReps &&
        rpeOk
      ) {
        achievedTargetSets += 1;
      }
    } else {
      const targetReps = stage.target_reps ?? 8;
      const actualReps = s.reps ?? 0;
      ratio = Math.min(1, actualReps / targetReps);
      if (actualReps >= targetReps && rpeOk) {
        achievedTargetSets += 1;
      }
    }

    if (ratio >= bestSetRatio) {
      bestSetRatio = ratio;
      if (stage.metric_type === "hold_seconds") {
        bestSetSummary = `${s.hold_seconds ?? 0}s hold${
          s.added_weight_kg !== 0
            ? ` (${formatWeight(s.added_weight_kg, unit, { signed: true })})`
            : ""
        }${s.rpe ? ` @ RPE ${s.rpe}` : ""}`;
      } else {
        const loadPart =
          s.added_weight_kg !== 0
            ? ` @ ${formatWeight(s.added_weight_kg, unit, { signed: true })}`
            : " (BW)";
        bestSetSummary = `${s.reps ?? 0} reps${loadPart}${
          s.rpe ? ` · RPE ${s.rpe}` : ""
        }`;
      }
    }
  }

  // Combine best set performance (70%) + volume consistency hitting target sets (30%)
  const setConsistencyRatio = Math.min(1, achievedTargetSets / Math.max(1, stage.target_sets));
  const rawPct = Math.round((bestSetRatio * 0.7 + setConsistencyRatio * 0.3) * 100);
  const readinessPct = Math.max(0, Math.min(100, rawPct));

  let status: ReadinessStatus = "building";
  if (deloadSignal) {
    status = "deload_suggested";
  } else if (achievedTargetSets >= stage.target_sets && readinessPct >= 95) {
    status = "ready_to_progress";
  } else if (readinessPct >= 75) {
    status = "close";
  }

  return {
    stageId: stage.id,
    readinessPct,
    status,
    loggedWorkingSets: stageSets.length,
    achievedTargetSets,
    bestSetSummary,
    targetSummary,
    targetAddedWeightKg,
    bestAddedWeightKg,
    bestE1rmAddedKg,
    bestReps,
    bestHoldSeconds,
    avgRpe,
    deloadSignal,
  };
}

/**
 * Summarize an athlete's progression across all stages in a Skill Tree,
 * identifying their current active stage and next unlockable stage.
 */
export function getSkillTreeProgress(
  tree: SkillTreeWithStages,
  allSets: WorkoutSet[],
  bodyweightKg: number,
  unit: WeightUnit = "kg",
): SkillTreeProgress {
  const orderedStages = [...tree.stages].sort((a, b) => a.stage_order - b.stage_order);
  const stageReadiness = orderedStages.map((stage) =>
    evaluateStageReadiness(stage, allSets, bodyweightKg, unit),
  );

  const masteredStages = stageReadiness.filter(
    (r) => r.status === "ready_to_progress",
  ).length;

  // Pick the highest stage that has logged sets; otherwise the first unmastered stage
  let activeIndex = -1;
  for (let i = orderedStages.length - 1; i >= 0; i--) {
    if (stageReadiness[i].loggedWorkingSets > 0) {
      activeIndex = i;
      break;
    }
  }
  if (activeIndex === -1 && orderedStages.length > 0) {
    activeIndex = 0;
  }

  const currentStage = activeIndex >= 0 ? orderedStages[activeIndex] : null;
  const activeReadiness = activeIndex >= 0 ? stageReadiness[activeIndex] : null;
  const nextStage =
    activeIndex >= 0 && activeIndex + 1 < orderedStages.length
      ? orderedStages[activeIndex + 1]
      : null;

  return {
    tree: { ...tree, stages: orderedStages },
    stageReadiness,
    masteredStages,
    totalStages: orderedStages.length,
    currentStage,
    nextStage,
    activeReadiness,
  };
}

/**
 * Build chronological chart points for a given Skill Tree (weighted load, e1RM, holds, volume).
 */
export function buildProgressionSeries(
  sets: WorkoutSet[],
  workouts: Workout[],
  skillTreeId: number,
): ProgressionPoint[] {
  const workoutMap = new Map(getActiveWorkouts(workouts).map((w) => [w.id, w]));
  const workingSets = getActiveWorkingSets(sets).filter(
    (s) => s.skill_tree_id === skillTreeId && workoutMap.has(s.workout_id),
  );

  const grouped = new Map<number, WorkoutSet[]>();
  for (const s of workingSets) {
    const existing = grouped.get(s.workout_id) ?? [];
    existing.push(s);
    grouped.set(s.workout_id, existing);
  }

  const points: ProgressionPoint[] = [];
  for (const [workoutId, sessionSets] of grouped.entries()) {
    const workout = workoutMap.get(workoutId);
    if (!workout) continue;

    let topAddedWeightKg = -Infinity;
    let bestTotalE1rmKg = 0;
    let bestAddedE1rmKg = -Infinity;
    let bestReps = 0;
    let bestHoldSeconds = 0;
    let volumeKg = 0;
    const rpes: number[] = [];

    for (const s of sessionSets) {
      if (s.added_weight_kg > topAddedWeightKg) {
        topAddedWeightKg = s.added_weight_kg;
      }
      if (s.reps !== null) {
        if (s.reps > bestReps) bestReps = s.reps;
        const e1rm = calculateCalisthenicsE1RM(
          workout.bodyweight_kg,
          s.added_weight_kg,
          s.reps,
        );
        if (e1rm.totalE1rmKg > bestTotalE1rmKg) {
          bestTotalE1rmKg = e1rm.totalE1rmKg;
          bestAddedE1rmKg = e1rm.addedE1rmKg;
        }
        volumeKg += calculateSetVolumeKg(workout.bodyweight_kg, s.added_weight_kg, s.reps);
      }
      if (s.hold_seconds !== null && s.hold_seconds > bestHoldSeconds) {
        bestHoldSeconds = s.hold_seconds;
      }
      if (s.rpe !== null) rpes.push(s.rpe);
    }

    const dateObj = new Date(workout.performed_at);
    const label = dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });

    points.push({
      workoutId,
      date: workout.performed_at,
      label,
      bodyweightKg: workout.bodyweight_kg,
      topAddedWeightKg: topAddedWeightKg === -Infinity ? 0 : topAddedWeightKg,
      totalE1rmKg:
        bestTotalE1rmKg > 0
          ? bestTotalE1rmKg
          : calculateTotalLoadKg(workout.bodyweight_kg, 0),
      addedE1rmKg: bestAddedE1rmKg === -Infinity ? 0 : bestAddedE1rmKg,
      bestReps,
      bestHoldSeconds,
      avgRpe:
        rpes.length > 0
          ? Math.round((rpes.reduce((sum, v) => sum + v, 0) / rpes.length) * 10) / 10
          : null,
      volumeKg,
    });
  }

  return points.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Deterministic, math-grounded coaching recommendation using the shared rules engine.
 * Used both as structured context for Gemini AND as a clean fallback when GEMINI_API_KEY
 * is not configured (e.g. local offline mode or /demo).
 */
export function buildDeterministicCoachPrescription(params: {
  stage: SkillStage;
  nextStage: SkillStage | null;
  readiness: StageReadiness;
  bodyweightKg: number;
}): CoachPrescription {
  const { stage, nextStage, readiness, bodyweightKg } = params;
  const isDeload = readiness.status === "deload_suggested";
  const isReady = readiness.status === "ready_to_progress";

  let recommendedAddedWeightKg: number | null = null;
  let recommendedReps: number | null = stage.target_reps;
  let recommendedHoldSeconds: number | null = stage.target_hold_seconds;
  let recommendedSets = stage.target_sets;
  let targetRpe = Math.min(8.5, stage.max_rpe);

  if (stage.metric_type === "weighted_reps") {
    const baseWeight = readiness.bestAddedWeightKg ?? 0;
    if (isDeload) {
      recommendedAddedWeightKg = roundToHalfKg(baseWeight * 0.85);
      recommendedSets = Math.max(2, stage.target_sets - 1);
      targetRpe = 7;
    } else if (isReady) {
      recommendedAddedWeightKg = roundToHalfKg(baseWeight + 2.5);
      recommendedReps = Math.max(3, (stage.target_reps ?? 5) - 1);
      targetRpe = 8;
    } else {
      const targetWeight =
        readiness.targetAddedWeightKg ??
        roundToHalfKg(bodyweightKg * ((stage.target_added_weight_pct_bw ?? 15) / 100));
      const bump = (readiness.avgRpe ?? 8) <= 8 ? 1.25 : 0;
      recommendedAddedWeightKg = roundToQuarter(Math.min(targetWeight, baseWeight + bump));
      recommendedReps = stage.target_reps ?? 5;
    }
  } else if (stage.metric_type === "hold_seconds") {
    const bestHold = readiness.bestHoldSeconds ?? 8;
    const targetHold = stage.target_hold_seconds ?? 15;
    if (isDeload) {
      recommendedHoldSeconds = Math.max(5, Math.round(bestHold * 0.75));
      recommendedSets = Math.max(2, stage.target_sets - 1);
      targetRpe = 7;
    } else if (isReady && nextStage) {
      recommendedHoldSeconds = Math.max(6, Math.round((nextStage.target_hold_seconds ?? 10) * 0.6));
      targetRpe = 8;
    } else {
      recommendedHoldSeconds = Math.min(targetHold, bestHold + 2);
    }
    recommendedAddedWeightKg = 0;
    recommendedReps = null;
  } else {
    const bestReps = readiness.bestReps ?? 4;
    const targetReps = stage.target_reps ?? 8;
    if (isDeload) {
      recommendedReps = Math.max(3, Math.round(bestReps * 0.75));
      recommendedSets = Math.max(2, stage.target_sets - 1);
      targetRpe = 7;
    } else if (isReady && nextStage) {
      recommendedReps = Math.max(3, Math.round((nextStage.target_reps ?? 6) * 0.6));
      targetRpe = 8;
    } else {
      recommendedReps = Math.min(targetReps, bestReps + 1);
    }
    recommendedAddedWeightKg = 0;
    recommendedHoldSeconds = null;
  }

  const estimatedWeeksToNextStage = isReady
    ? "Ready now — start transitioning next session"
    : isDeload
      ? "Take a 5–7 day deload first, then reassess"
      : readiness.readinessPct >= 75
        ? "1–3 weeks of clean progression"
        : "4–6 weeks building volume & control";

  const rationale = isDeload
    ? `Your recent working sets on ${stage.name} averaged RPE ${readiness.avgRpe ?? 9.2}, signalling accumulated tendon and CNS fatigue. Pull back intensity and volume for one week so connective tissue catches up before pushing new PRs.`
    : isReady && nextStage
      ? `You've met the ${stage.name} benchmark (${readiness.targetSummary}) cleanly. Keep 1–2 back-off sets on ${stage.name} while introducing crisp low-fatigue sets of ${nextStage.name}.`
      : `You're currently at ${readiness.readinessPct}% readiness on ${stage.name} (best: ${readiness.bestSetSummary}). Stay disciplined below RPE ${stage.max_rpe} and add small progressive increments until you own ${readiness.targetSummary}.`;

  const cues = [
    stage.form_cues,
    isDeload
      ? "Keep 3 reps in reserve (RPE 7) and prioritize full 3-minute rests."
      : "Rest 2.5–3 minutes between heavy skill or weighted sets to maintain bar speed.",
    nextStage
      ? `Next unlock target: ${nextStage.name} (${nextStage.prerequisite_note ?? "master current stage cleanly"}).`
      : "You are at the pinnacle stage of this tree — chase cleaner form or microload +1.25 kg.",
  ];

  return {
    readinessStatus: readiness.status,
    focusStageName: isReady && nextStage ? nextStage.name : stage.name,
    recommendedSets,
    recommendedAddedWeightKg,
    recommendedReps,
    recommendedHoldSeconds,
    targetRpe,
    nextProgressionStage: nextStage?.name ?? null,
    estimatedWeeksToNextStage,
    rationale,
    cues,
    deloadWarning: isDeload,
    source: "rules_engine",
    modelName: "CameoCreatine Rules Engine",
  };
}
