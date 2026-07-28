import "server-only";

import type { User } from "@supabase/supabase-js";

import { advanceMockGenerationProgress, buildMockGeneratedAssetId, canTransitionGenerationJob } from "@/lib/domain/generation-lifecycle";
import { isUnlimitedGenerationEnabled } from "@/lib/feature-flags/server";
import { buildGeneratedAssetPath } from "@/lib/storage-path";
import { recordActivityOnce } from "@/lib/supabase/activity";
import type { AuthContext } from "@/lib/supabase/context";
import { mapJob } from "@/lib/supabase/mappers";

type Supabase = AuthContext["supabase"];
type Workspace = AuthContext["workspace"];

export class GenerationExecutionError extends Error {
  constructor(public readonly code: "NOT_FOUND" | "INVALID_JOB" | "INVALID_STATUS_TRANSITION" | "DATABASE_ERROR") {
    super(code);
  }
}

type ExecuteOptions = {
  requestedProgress?: number;
  requestedStatus?: "processing" | "succeeded" | "failed";
};

export async function executeMockVideoJob({
  supabase,
  user,
  workspace,
  jobId,
  options = {},
}: {
  supabase: Supabase;
  user: Pick<User, "id">;
  workspace: Workspace;
  jobId: string;
  options?: ExecuteOptions;
}) {
  const result = await supabase.from("generation_jobs").select("*").eq("id", jobId).eq("workspace_id", workspace.id).maybeSingle();
  if (result.error) throw new GenerationExecutionError("DATABASE_ERROR");
  if (!result.data) throw new GenerationExecutionError("NOT_FOUND");
  if (result.data.job_type !== "video") throw new GenerationExecutionError("INVALID_JOB");

  const current = result.data.status as "queued" | "processing" | "succeeded" | "failed" | "cancelled";
  if (current === "succeeded" || current === "failed" || current === "cancelled") {
    if (options.requestedStatus && options.requestedStatus !== current) throw new GenerationExecutionError("INVALID_STATUS_TRANSITION");
    return { job: mapJob(result.data), assetCreated: false, changed: false };
  }

  const now = new Date().toISOString();
  const unlimitedGeneration = isUnlimitedGenerationEnabled();
  let nextStatus: "processing" | "succeeded" | "failed";
  let nextProgress: number;
  if (current === "queued") {
    if (options.requestedStatus === "succeeded" || options.requestedStatus === "failed") throw new GenerationExecutionError("INVALID_STATUS_TRANSITION");
    nextStatus = "processing";
    nextProgress = 35;
  } else if (options.requestedStatus === "failed") {
    nextStatus = "failed";
    nextProgress = Math.max(1, result.data.progress);
  } else {
    nextProgress = options.requestedProgress === undefined
      ? advanceMockGenerationProgress(result.data.progress)
      : Math.max(result.data.progress, Math.min(100, options.requestedProgress));
    nextStatus = options.requestedStatus === "succeeded" || nextProgress >= 100 ? "succeeded" : "processing";
  }

  if (!canTransitionGenerationJob(current, nextStatus)) throw new GenerationExecutionError("INVALID_STATUS_TRANSITION");
  const updated = await supabase
    .from("generation_jobs")
    .update({
      status: nextStatus,
      progress: nextProgress,
      started_at: result.data.started_at ?? now,
      completed_at: nextStatus === "succeeded" || nextStatus === "failed" ? now : null,
      error_message: nextStatus === "failed" ? "สร้าง Scene นี้ไม่สำเร็จ" : null,
    })
    .eq("id", jobId)
    .eq("workspace_id", workspace.id)
    .eq("status", current)
    .select("*")
    .maybeSingle();
  if (updated.error) throw new GenerationExecutionError("DATABASE_ERROR");

  // Another request may have advanced the same job first. Return its state without
  // creating an asset or consuming any credit twice.
  if (!updated.data) {
    const latest = await supabase.from("generation_jobs").select("*").eq("id", jobId).eq("workspace_id", workspace.id).maybeSingle();
    if (latest.error || !latest.data) throw new GenerationExecutionError(latest.error ? "DATABASE_ERROR" : "NOT_FOUND");
    return { job: mapJob(latest.data), assetCreated: false, changed: false };
  }

  if (nextStatus === "processing") {
    await recordActivityOnce({ workspaceId: workspace.id, userId: user.id, projectId: result.data.project_id, action: "generation_started", entityType: "generation_job", entityId: jobId, metadata: { sceneId: result.data.scene_id, progress: nextProgress } }, `generation-started:${jobId}`);
  }

  let assetCreated = false;
  if (result.data.scene_id) {
    const sceneStatus = nextStatus === "succeeded" ? "ready_for_review" : nextStatus === "failed" ? "failed" : "processing";
    const sceneUpdate = await supabase.from("scenes").update({ status: sceneStatus }).eq("id", result.data.scene_id).eq("project_id", result.data.project_id).eq("workspace_id", workspace.id);
    if (sceneUpdate.error) throw new GenerationExecutionError("DATABASE_ERROR");
  }

  if (nextStatus === "succeeded" && result.data.scene_id) {
    const existingAsset = await supabase.from("generated_assets").select("id").eq("generation_job_id", jobId).eq("workspace_id", workspace.id).maybeSingle();
    if (existingAsset.error) throw new GenerationExecutionError("DATABASE_ERROR");
    if (!existingAsset.data) {
      // The job UUID is a stable asset UUID for the deterministic mock. This makes
      // a repeated completion safe even if two worker requests race.
      const assetId = buildMockGeneratedAssetId(jobId);
      const storagePath = buildGeneratedAssetPath(workspace.id, result.data.project_id, result.data.scene_id, assetId, "mp4");
      const insertedAsset = await supabase.from("generated_assets").insert({
        id: assetId,
        workspace_id: workspace.id,
        project_id: result.data.project_id,
        scene_id: result.data.scene_id,
        generation_job_id: jobId,
        created_by: user.id,
        asset_type: "scene_video",
        status: "candidate",
        storage_bucket: "generated-assets",
        storage_path: storagePath,
        mime_type: "video/mp4",
        resolution: "720p",
        duration_seconds: 4,
        metadata: { mock: true, provider: "clipflow-mock" },
      }).select("id").maybeSingle();
      if (insertedAsset.error && insertedAsset.error.code !== "23505") throw new GenerationExecutionError("DATABASE_ERROR");
      assetCreated = !insertedAsset.error;
    }
    const requestPayload = result.data.request_payload;
    const freeCreditKey = typeof requestPayload === "object" && requestPayload !== null && !Array.isArray(requestPayload) && typeof requestPayload.freeCreditKey === "string" ? requestPayload.freeCreditKey : null;
    if (!unlimitedGeneration && freeCreditKey) {
      const consumed = await supabase.rpc("consume_free_scene_credit", { p_idempotency_key: freeCreditKey });
      if (consumed.error) throw new GenerationExecutionError("DATABASE_ERROR");
    }
    await recordActivityOnce({ workspaceId: workspace.id, userId: user.id, projectId: result.data.project_id, action: "generation_completed", entityType: "generation_job", entityId: jobId, metadata: { sceneId: result.data.scene_id, progress: nextProgress, unlimited_generation: unlimitedGeneration } }, `generation-completed:${jobId}`);
  }

  if (nextStatus === "failed") {
    const requestPayload = result.data.request_payload;
    const freeCreditKey = typeof requestPayload === "object" && requestPayload !== null && !Array.isArray(requestPayload) && typeof requestPayload.freeCreditKey === "string" ? requestPayload.freeCreditKey : null;
    if (!unlimitedGeneration && freeCreditKey) {
      const released = await supabase.rpc("release_free_scene_credit", { p_idempotency_key: freeCreditKey });
      if (released.error) throw new GenerationExecutionError("DATABASE_ERROR");
    }
    await recordActivityOnce({ workspaceId: workspace.id, userId: user.id, projectId: result.data.project_id, action: "generation_failed", entityType: "generation_job", entityId: jobId, metadata: { sceneId: result.data.scene_id, progress: nextProgress } }, `generation-failed:${jobId}`);
  }

  const jobs = await supabase.from("generation_jobs").select("status").eq("project_id", result.data.project_id).eq("workspace_id", workspace.id).eq("job_type", "video");
  if (jobs.error) throw new GenerationExecutionError("DATABASE_ERROR");
  if (jobs.data?.length && jobs.data.every((item) => ["succeeded", "failed", "cancelled"].includes(item.status))) {
    const projectUpdate = await supabase.from("projects").update({ status: jobs.data.some((item) => item.status === "succeeded") ? "scene_review" : "failed" }).eq("id", result.data.project_id).eq("workspace_id", workspace.id);
    if (projectUpdate.error) throw new GenerationExecutionError("DATABASE_ERROR");
  }

  return { job: mapJob(updated.data), assetCreated, changed: true };
}
