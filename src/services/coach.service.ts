import type { CoachPrescription, SkillCategory, MetricType } from "@/lib/types";

export interface RequestCoachInput {
  skillTreeId: number;
  focusStageId?: number | null;
  bodyweightKg: number;
  goalNote?: string;
  demoPayload?: {
    treeName: string;
    category: SkillCategory;
    stageName: string;
    metricType: MetricType;
    targetSummary: string;
    nextStageName: string | null;
    readinessPct: number;
    deloadSignal: boolean;
    recentSets: Array<{
      date: string;
      addedWeightKg: number;
      reps: number | null;
      holdSeconds: number | null;
      rpe: number | null;
    }>;
  };
}

export async function requestCoachPrescription(
  input: RequestCoachInput,
): Promise<CoachPrescription> {
  const response = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const body = (await response.json()) as {
    prescription?: CoachPrescription;
    error?: string;
  };

  if (!response.ok || !body.prescription) {
    throw new Error(body.error ?? "Failed to generate coaching prescription.");
  }

  return body.prescription;
}
