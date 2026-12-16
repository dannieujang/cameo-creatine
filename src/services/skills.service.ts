import type {
  SkillStage,
  SkillTree,
  SkillTreeWithStages,
} from "@/lib/types";
import {
  createSkillTreeSchema,
  formatZodError,
  upsertSkillStageSchema,
} from "@/lib/validation";
import { createClient } from "./supabase/client";

function formatError(error: { message: string; code?: string }): Error {
  if (error.code === "42501") {
    if (error.message?.toLowerCase().includes("row-level security")) {
      return new Error("Permission denied by Postgres RLS (Admin role required).");
    }
    return new Error(
      `Database permission error: ${error.message}. Run the GRANT block from 0001_initial_schema.sql in Supabase SQL Editor.`,
    );
  }
  if (error.code === "23505") {
    return new Error("A skill tree with that slug or stage order already exists.");
  }
  return new Error(error.message || "Database request failed.");
}

export async function listSkillTrees(): Promise<SkillTreeWithStages[]> {
  const supabase = createClient();

  const [{ data: trees, error: treeErr }, { data: stages, error: stageErr }] =
    await Promise.all([
      supabase.from("skill_trees").select("*").order("id", { ascending: true }),
      supabase
        .from("skill_stages")
        .select("*")
        .order("stage_order", { ascending: true }),
    ]);

  if (treeErr) throw formatError(treeErr);
  if (stageErr) throw formatError(stageErr);

  const stagesByTree = new Map<number, SkillStage[]>();
  for (const stage of (stages ?? []) as SkillStage[]) {
    const normalized: SkillStage = {
      ...stage,
      target_added_weight_pct_bw:
        stage.target_added_weight_pct_bw !== null
          ? Number(stage.target_added_weight_pct_bw)
          : null,
      max_rpe: Number(stage.max_rpe),
    };
    const existing = stagesByTree.get(stage.skill_tree_id) ?? [];
    existing.push(normalized);
    stagesByTree.set(stage.skill_tree_id, existing);
  }

  return ((trees ?? []) as SkillTree[]).map((tree) => ({
    ...tree,
    stages: stagesByTree.get(tree.id) ?? [],
  }));
}

export async function createSkillTree(input: {
  name: string;
  slug: string;
  category: SkillTree["category"];
  description: string;
}): Promise<SkillTree> {
  const parsed = createSkillTreeSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(formatZodError(parsed.error).summary);
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("skill_trees")
    .insert({
      ...parsed.data,
      is_official: true,
      created_by: user?.id ?? null,
    })
    .select("*")
    .single();

  if (error) throw formatError(error);
  return data as SkillTree;
}

export async function deleteSkillTree(treeId: number): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("skill_trees").delete().eq("id", treeId);
  if (error) throw formatError(error);
}

export async function createSkillStage(input: {
  skill_tree_id: number;
  stage_order: number;
  name: string;
  metric_type: SkillStage["metric_type"];
  target_sets: number;
  target_reps: number | null;
  target_hold_seconds: number | null;
  target_added_weight_pct_bw: number | null;
  max_rpe: number;
  form_cues: string;
  prerequisite_note?: string | null;
}): Promise<SkillStage> {
  const parsed = upsertSkillStageSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(formatZodError(parsed.error).summary);
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("skill_stages")
    .insert(parsed.data)
    .select("*")
    .single();

  if (error) throw formatError(error);
  return data as SkillStage;
}

export async function deleteSkillStage(stageId: number): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("skill_stages").delete().eq("id", stageId);
  if (error) throw formatError(error);
}
