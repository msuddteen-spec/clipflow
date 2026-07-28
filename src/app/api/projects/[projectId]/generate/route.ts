import { NextResponse } from "next/server";
import { z } from "zod";

import { calculateGenerationCost, MOCK_PRICING } from "@/lib/domain/cost";
import { buildGenerationPlan } from "@/lib/domain/generation-policy";
import { isUnlimitedGenerationEnabled } from "@/lib/feature-flags/server";
import { getAuthContext } from "@/lib/supabase/context";
import { mapJob, mapProject } from "@/lib/supabase/mappers";
import { recordActivity } from "@/lib/supabase/activity";

const requestSchema = z.object({
  sceneIds: z.array(z.string().uuid()).min(1).max(12),
  requestId: z.string().trim().min(8).max(200),
});

type RouteContext = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { projectId } = await params;
  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
  const { supabase, user, workspace } = context;

  const projectResult = await supabase.from("projects").select("*").eq("id", projectId).eq("workspace_id", workspace.id).maybeSingle();
  if (projectResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (!projectResult.data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const scenesResult = await supabase.from("scenes").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).in("id", parsed.data.sceneIds);
  if (scenesResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  const unlimitedGeneration = isUnlimitedGenerationEnabled();
  const plan = buildGenerationPlan(scenesResult.data ?? [], parsed.data.sceneIds, unlimitedGeneration);
  if (!plan.ok) {
    const message = plan.error === "NO_APPROVED_SCENES" ? "กรุณาอนุมัติอย่างน้อย 1 Scene ก่อนสร้าง" : plan.error === "DUPLICATE_SCENES" ? "มี Scene ซ้ำในคำขอ กรุณาลองใหม่อีกครั้ง" : "กรุณาอนุมัติ Scene ที่เลือกก่อนสร้าง";
    return NextResponse.json({ error: "VALIDATION_ERROR", message }, { status: 400 });
  }

  const project = mapProject(projectResult.data);
  const cost = calculateGenerationCost(project, (scenesResult.data ?? []).map((scene) => ({ status: "approved" as const, generationMethod: scene.generation_method as "ai_video" | "still_motion" | "storyboard_only" })));
  if (plan.checkBudget && !cost.withinBudget) return NextResponse.json({ error: "BUDGET_EXCEEDED" }, { status: 400 });

  const existingJobsResult = await supabase.from("generation_jobs").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).in("job_type", ["video"]);
  if (existingJobsResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  const requestedIds = new Set(parsed.data.sceneIds);
  const relevantJobs = (existingJobsResult.data ?? []).filter((job) => {
    if (!job.scene_id || !requestedIds.has(job.scene_id)) return false;
    return job.idempotency_key.startsWith(`${parsed.data.requestId}:`) || job.status === "queued" || job.status === "processing";
  });
  const existingByScene = new Map(relevantJobs.map((job) => [job.scene_id as string, job]));
  const missingScenes = (scenesResult.data ?? []).filter((scene) => !existingByScene.has(scene.id));
  const paidScenes = missingScenes.filter((scene) => scene.generation_method !== "storyboard_only");
  const needsFreeCredit = plan.useCredits && project.budgetType === "free" && paidScenes.some((scene) => scene.generation_method === "ai_video");

  if (plan.useCredits && project.budgetType === "free" && paidScenes.filter((scene) => scene.generation_method === "ai_video").length > 1) {
    return NextResponse.json({ error: "INSUFFICIENT_CREDIT", message: "โหมดฟรีใช้เครดิตทดลองได้ครั้งละ 1 Scene" }, { status: 400 });
  }

  if (plan.useCredits && project.budgetType !== "free" && paidScenes.length) {
    const walletResult = await supabase.from("credit_wallets").select("balance_satang").eq("workspace_id", workspace.id).single();
    if (walletResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    if (walletResult.data.balance_satang < cost.maximumCostSatang) return NextResponse.json({ error: "INSUFFICIENT_CREDIT" }, { status: 400 });
  }

  if (needsFreeCredit) {
    const reservation = await supabase.rpc("reserve_free_scene_credit", { p_workspace_id: workspace.id, p_project_id: projectId, p_idempotency_key: `${parsed.data.requestId}:free-credit` });
    if (reservation.error) return NextResponse.json({ error: reservation.error.message.includes("INSUFFICIENT_CREDIT") ? "INSUFFICIENT_CREDIT" : "DATABASE_ERROR" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const insertRows = missingScenes.map((scene) => ({
    workspace_id: workspace.id,
    project_id: projectId,
    scene_id: scene.id,
    created_by: user.id,
    job_type: "video" as const,
    status: "queued" as const,
    progress: 0,
    attempt_number: 1,
    max_attempts: project.maxRetries + 1,
    idempotency_key: `${parsed.data.requestId}:${scene.id}`,
    estimated_cost_satang: scene.generation_method === "ai_video" ? MOCK_PRICING.aiVideoSceneMaxSatang : scene.generation_method === "still_motion" ? MOCK_PRICING.stillMotionSceneMaxSatang : 0,
    actual_cost_satang: 0,
    request_payload: { freeCreditKey: needsFreeCredit ? `${parsed.data.requestId}:free-credit` : null },
    created_at: now,
  }));
  const inserted = insertRows.length ? await supabase.from("generation_jobs").insert(insertRows).select("*") : { data: [], error: null };
  if (inserted.error) {
    if (inserted.error.code !== "23505") {
      if (needsFreeCredit) await supabase.rpc("release_free_scene_credit", { p_idempotency_key: `${parsed.data.requestId}:free-credit` });
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    const concurrentJobs = await supabase.from("generation_jobs").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).like("idempotency_key", `${parsed.data.requestId}:%`);
    if (concurrentJobs.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    const concurrentProject = { ...project, status: "generating" as const };
    return NextResponse.json({ project: concurrentProject, jobs: (concurrentJobs.data ?? []).map(mapJob), cost });
  }

  const allJobs = [...existingByScene.values(), ...(inserted.data ?? [])];
  const sceneUpdate = await supabase.from("scenes").update({ status: "queued" }).eq("project_id", projectId).eq("workspace_id", workspace.id).in("id", parsed.data.sceneIds);
  if (sceneUpdate.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  const projectUpdate = await supabase.from("projects").update({ status: "generating" }).eq("id", projectId).eq("workspace_id", workspace.id);
  if (projectUpdate.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if ((inserted.data ?? []).length > 0) {
    try {
      await recordActivity({ workspaceId: workspace.id, userId: user.id, projectId, action: "generation_submitted", entityType: "project", entityId: projectId, metadata: { jobIds: (inserted.data ?? []).map((job) => job.id), sceneIds: missingScenes.map((scene) => scene.id), cost, unlimited_generation: unlimitedGeneration } });
    } catch {
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
  }

  return NextResponse.json({ project: { ...project, status: "generating" }, jobs: allJobs.map(mapJob), cost });
}
