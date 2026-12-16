import { describe, expect, it } from "vitest";
import {
  buildDeterministicCoachPrescription,
  buildProgressionSeries,
  calculateCalisthenicsE1RM,
  calculateTotalLoadKg,
  detectDeloadSignal,
  evaluateStageReadiness,
  formatWeight,
  getSkillTreeProgress,
} from "../progression-engine";
import { SEED_SKILL_TREES } from "../seed-skills";
import { coachOutputSchema, createSetSchema, upsertSkillStageSchema } from "../validation";
import type { Workout, WorkoutSet } from "../types";

const weightedPullTree = SEED_SKILL_TREES[0];
const intermediatePullStage = weightedPullTree.stages[2]; // +35% BW, 4x5 @ RPE <= 8.5
const frontLeverTree = SEED_SKILL_TREES[4];
const tuckFlStage = frontLeverTree.stages[0]; // 4x20s @ RPE <= 8

describe("calisthenics progression engine", () => {
  it("computes total system load and calisthenics e1RM for weighted and assisted sets", () => {
    expect(calculateTotalLoadKg(72.5, 25)).toBe(97.5);
    expect(calculateTotalLoadKg(72.5, -15)).toBe(57.5);

    const e1rm = calculateCalisthenicsE1RM(75, 25, 5);
    // Total load = 100 kg; Epley 5 reps = 100 * (1 + 5/30) = 116.7 kg -> +41.7 kg added
    expect(e1rm.totalE1rmKg).toBe(116.7);
    expect(e1rm.addedE1rmKg).toBe(41.7);
    expect(e1rm.pctBodyweight).toBe(55.6);

    expect(formatWeight(25, "kg", { signed: true })).toBe("+25 kg");
    expect(formatWeight(-10, "kg", { signed: true })).toBe("-10 kg");
  });

  it("marks weighted stage as ready_to_progress when target sets, load, reps, and RPE are met", () => {
    // At 72 kg BW, +35% BW = 25.2 -> rounded to 25 kg
    const sets: WorkoutSet[] = [1, 2, 3, 4].map((n) => ({
      id: n,
      workout_id: 1,
      user_id: "u1",
      skill_tree_id: 1,
      skill_stage_id: intermediatePullStage.id,
      set_number: n,
      added_weight_kg: 25.5,
      reps: 5,
      hold_seconds: null,
      rpe: 8,
      is_warmup: false,
      deleted_at: null,
      created_at: `2026-12-10T10:0${n}:00Z`,
    }));

    const readiness = evaluateStageReadiness(intermediatePullStage, sets, 72);
    expect(readiness.status).toBe("ready_to_progress");
    expect(readiness.readinessPct).toBe(100);
    expect(readiness.achievedTargetSets).toBe(4);
  });

  it("ignores warmups and soft-deleted sets when evaluating static hold readiness", () => {
    const sets: WorkoutSet[] = [
      {
        id: 1,
        workout_id: 1,
        user_id: "u1",
        skill_tree_id: 5,
        skill_stage_id: tuckFlStage.id,
        set_number: 1,
        added_weight_kg: 0,
        reps: null,
        hold_seconds: 25,
        rpe: 7,
        is_warmup: true, // ignored!
        deleted_at: null,
        created_at: "2026-12-10T10:01:00Z",
      },
      {
        id: 2,
        workout_id: 1,
        user_id: "u1",
        skill_tree_id: 5,
        skill_stage_id: tuckFlStage.id,
        set_number: 2,
        added_weight_kg: 0,
        reps: null,
        hold_seconds: 25,
        rpe: 7,
        is_warmup: false,
        deleted_at: "2026-12-10T11:00:00Z", // ignored!
        created_at: "2026-12-10T10:02:00Z",
      },
      {
        id: 3,
        workout_id: 1,
        user_id: "u1",
        skill_tree_id: 5,
        skill_stage_id: tuckFlStage.id,
        set_number: 3,
        added_weight_kg: 0,
        reps: null,
        hold_seconds: 12,
        rpe: 8,
        is_warmup: false,
        deleted_at: null,
        created_at: "2026-12-10T10:03:00Z",
      },
    ];

    const readiness = evaluateStageReadiness(tuckFlStage, sets, 72);
    expect(readiness.loggedWorkingSets).toBe(1);
    expect(readiness.bestHoldSeconds).toBe(12);
    expect(readiness.status).toBe("building");
  });

  it("detects high-RPE deload signals across recent working sets", () => {
    const fatiguedSets: WorkoutSet[] = [1, 2, 3, 4].map((n) => ({
      id: n,
      workout_id: 1,
      user_id: "u1",
      skill_tree_id: 1,
      skill_stage_id: intermediatePullStage.id,
      set_number: n,
      added_weight_kg: 25,
      reps: 5,
      hold_seconds: null,
      rpe: 9.5,
      is_warmup: false,
      deleted_at: null,
      created_at: `2026-12-10T10:0${n}:00Z`,
    }));

    const { deloadSignal, avgRpe } = detectDeloadSignal(fatiguedSets);
    expect(deloadSignal).toBe(true);
    expect(avgRpe).toBe(9.5);

    const readiness = evaluateStageReadiness(intermediatePullStage, fatiguedSets, 72);
    expect(readiness.status).toBe("deload_suggested");

    const prescription = buildDeterministicCoachPrescription({
      stage: intermediatePullStage,
      nextStage: weightedPullTree.stages[3],
      readiness,
      bodyweightKg: 72,
    });
    expect(prescription.deloadWarning).toBe(true);
    expect(prescription.recommendedAddedWeightKg).toBeLessThan(25);
  });

  it("builds chronological progression series and identifies active/next skill stages", () => {
    const workouts: Workout[] = [
      {
        id: 2,
        user_id: "u1",
        title: "Session 2",
        performed_at: "2026-12-10T18:00:00Z",
        bodyweight_kg: 72,
        notes: null,
        deleted_at: null,
        created_at: "2026-12-10T18:00:00Z",
      },
      {
        id: 1,
        user_id: "u1",
        title: "Session 1",
        performed_at: "2026-12-01T18:00:00Z",
        bodyweight_kg: 73,
        notes: null,
        deleted_at: null,
        created_at: "2026-12-01T18:00:00Z",
      },
    ];
    const sets: WorkoutSet[] = [
      {
        id: 1,
        workout_id: 1,
        user_id: "u1",
        skill_tree_id: 1,
        skill_stage_id: 102,
        set_number: 1,
        added_weight_kg: 15,
        reps: 6,
        hold_seconds: null,
        rpe: 8,
        is_warmup: false,
        deleted_at: null,
        created_at: "2026-12-01T18:10:00Z",
      },
      {
        id: 2,
        workout_id: 2,
        user_id: "u1",
        skill_tree_id: 1,
        skill_stage_id: 103,
        set_number: 1,
        added_weight_kg: 22.5,
        reps: 5,
        hold_seconds: null,
        rpe: 8.5,
        is_warmup: false,
        deleted_at: null,
        created_at: "2026-12-10T18:10:00Z",
      },
    ];

    const series = buildProgressionSeries(sets, workouts, 1);
    expect(series.map((p) => p.workoutId)).toEqual([1, 2]);
    expect(series[1].topAddedWeightKg).toBe(22.5);

    const treeProgress = getSkillTreeProgress(weightedPullTree, sets, 72);
    expect(treeProgress.currentStage?.id).toBe(103);
    expect(treeProgress.nextStage?.id).toBe(104);
  });

  it("enforces strict Zod validation for sets, skill stages, and Gemini coach payloads", () => {
    expect(
      createSetSchema.safeParse({
        workout_id: 1,
        skill_tree_id: 1,
        skill_stage_id: 101,
        added_weight_kg: 20,
        reps: null,
        hold_seconds: null,
      }).success,
    ).toBe(false);

    expect(
      upsertSkillStageSchema.safeParse({
        skill_tree_id: 5,
        stage_order: 5,
        name: "Full Planche",
        metric_type: "hold_seconds",
        target_sets: 3,
        target_hold_seconds: 10,
        max_rpe: 9,
        form_cues: "Protract scapulae hard and lean shoulders past wrists.",
      }).success,
    ).toBe(true);

    expect(
      coachOutputSchema.safeParse({
        readinessStatus: "close",
        recommendedSets: 4,
        recommendedAddedWeightKg: 25,
        recommendedReps: 5,
        recommendedHoldSeconds: null,
        targetRpe: 8.5,
        nextProgressionStage: "Advanced Weighted (+55% BW)",
        estimatedWeeksToNextStage: "2 weeks",
        rationale:
          "Solid progression across the last 3 sessions with controlled RPE around 8.2.",
        cues: ["Full dead hang start on every rep.", "Rest 3 minutes between sets."],
        deloadWarning: false,
      }).success,
    ).toBe(true);
  });
});
