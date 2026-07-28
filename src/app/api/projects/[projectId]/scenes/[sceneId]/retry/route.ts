import { NextResponse } from "next/server";
import { z } from "zod";

import { MOCK_PRICING } from "@/lib/domain/cost";
import { canRetryGenerationScene } from "@/lib/domain/generation-lifecycle";
import { isUnlimitedGenerationEnabled } from "@/lib/feature-flags/server";
import { getAuthContext } from "@/lib/supabase/context";
import { mapJob, mapProject, mapScene } from "@/lib/supabase/mappers";
import { recordActivity } from "@/lib/supabase/activity";

const requestSchema = z.object({ requestId: z.string().trim().min(8).max(200) });
type RouteContext = { params: Promise<{ projectId: string; sceneId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });

  const { projectId, sceneId } = await params;
  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });

  const { supabase, user, workspace } = context;
  const unlimitedGeneration = isUnlimitedGenerationEnabled();
  const [projectResult, sceneResult] = await Promise.all([
    supabase.from("projects").select("*").eq("id", projectId).eq("workspace_id", workspace.id).maybeSingle(),
    supabase.from("scenes").select("*").eq("id", sceneId).eq("project_id", projectId).eq("workspace_id", workspace.id).maybeSingle(),
  ]);
  if (projectResult.error || sceneResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (!projectResult.data || !sceneResult.data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  const scene = sceneResult.data;
  if (scene.retry_count >= scene.max_retries) return NextResponse.json({ error: "RETRY_LIMIT_REACHED" }, { status: 400 });
  if (!canRetryGenerationScene(scene.status, scene.retry_count, scene.max_retries)) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });

  const attemptNumber = scene.retry_count + 2;
  const idempotencyKey = `retry:${projectId}:${sceneId}:${attemptNumber}`;
  const existingJob = await supabase.from("generation_jobs").select("*").eq("workspace_id", workspace.id).eq("idempotency_key", idempotencyKey).maybeSingle();
  if (existingJob.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (existingJob.data) return NextResponse.json({ job: mapJob(existingJob.data), scene: mapScene(scene), project: mapProject(projectResult.data) });

  const needsFreeCredit = !unlimitedGeneration && projectResult.data.budget_type === "free" && scene.generation_method === "ai_video";
  const freeCreditKey = needsFreeCredit ? `${idempotencyKey}:free-credit` : null;
  if (freeCreditKey) {
    const reservation = await supabase.rpc("reserve_free_scene_credit", { p_workspace_id: workspace.id, p_project_id: projectId, p_idempotency_key: freeCreditKey });
    if (reservation.error) return NextResponse.json({ error: reservation.error.message.includes("INSUFFICIENT_CREDIT") ? "INSUFFICIENT_CREDIT" : "DATABASE_ERROR" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const job = await supabase.from("generation_jobs").insert({
    workspace_id: workspace.id,
    project_id: projectId,
    scene_id: sceneId,
    created_by: user.id,
    job_type: "video",
    status: "queued",
    progress: 0,
    attempt_number: attemptNumber,
    max_attempts: projectResult.data.max_retries + 1,
    idempotency_key: idempotencyKey,
    estimated_cost_satang: scene.generation_method === "ai_video" ? MOCK_PRICING.aiVideoSceneMaxSatang : scene.generation_method === "still_motion" ? MOCK_PRICING.stillMotionSceneMaxSatang : 0,
    actual_cost_satang: 0,
    request_payload: { retry: true, freeCreditKey },
    created_at: now,
  }).select("*").single();
  if (job.error || !job.data) {
    if (job.error?.code !== "23505") {
      if (freeCreditKey) await supabase.rpc("release_free_scene_credit", { p_idempotency_key: freeCreditKey });
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    const concurrentJob = await supabase.from("generation_jobs").select("*").eq("workspace_id", workspace.id).eq("idempotency_key", idempotencyKey).maybeSingle();
    if (concurrentJob.error || !concurrentJob.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    return NextResponse.json({ job: mapJob(concurrentJob.data), scene: mapScene(scene), project: mapProject(projectResult.data) });
  }

  const updatedScene = await supabase.from("scenes").update({ retry_count: scene.retry_count + 1, status: "queued" }).eq("id", sceneId).eq("workspace_id", workspace.id).select("*").single();
  if (updatedScene.error || !updatedScene.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  const updatedProject = await supabase.from("projects").update({ status: "generating" }).eq("id", projectId).eq("workspace_id", workspace.id).select("*").single();
  if (updatedProject.error || !updatedProject.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  try {
    await recordActivity({ workspaceId: workspace.id, userId: user.id, projectId, action: "generation_retried", entityType: "generation_job", entityId: job.data.id, metadata: { sceneId, attemptNumber } });
  } catch {
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  return NextResponse.json({ job: mapJob(job.data), scene: mapScene(updatedScene.data), project: mapProject(updatedProject.data) });
}
