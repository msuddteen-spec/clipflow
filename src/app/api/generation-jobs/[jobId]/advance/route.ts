import { NextResponse } from "next/server";
import { z } from "zod";

import { buildGeneratedAssetPath } from "@/lib/storage-path";
import { isUnlimitedGenerationEnabled } from "@/lib/feature-flags/server";
import { getAuthContext } from "@/lib/supabase/context";
import { mapJob } from "@/lib/supabase/mappers";
import { recordActivity } from "@/lib/supabase/activity";
import { GenerationExecutionError, executeMockVideoJob } from "@/lib/server/generation-execution";

const inputSchema = z.object({ progress: z.number().int().min(0).max(100), status: z.enum(["processing", "succeeded", "failed"]).optional() });
type RouteContext = { params: Promise<{ jobId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { jobId } = await params;
  const parsed = inputSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
  const { supabase, user, workspace } = context;
  const unlimitedGeneration = isUnlimitedGenerationEnabled();
  const jobResult = await supabase.from("generation_jobs").select("*").eq("id", jobId).eq("workspace_id", workspace.id).maybeSingle();
  if (jobResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (!jobResult.data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  if (jobResult.data.job_type === "video") {
    try {
      const result = await executeMockVideoJob({
        supabase,
        user,
        workspace,
        jobId,
        options: { requestedProgress: parsed.data.progress, requestedStatus: parsed.data.status },
      });
      return NextResponse.json({ job: result.job });
    } catch (error) {
      if (error instanceof GenerationExecutionError) {
        const status = error.code === "NOT_FOUND" ? 404 : error.code === "INVALID_STATUS_TRANSITION" ? 409 : error.code === "INVALID_JOB" ? 400 : 500;
        return NextResponse.json({ error: error.code }, { status });
      }
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
  }

  const terminal = parsed.data.status === "failed" ? "failed" : parsed.data.progress >= 100 ? "succeeded" : "processing";
  const now = new Date().toISOString();
  const updatedJob = await supabase.from("generation_jobs").update({ status: terminal, progress: parsed.data.progress, started_at: jobResult.data.started_at ?? now, completed_at: terminal === "succeeded" || terminal === "failed" ? now : null, error_message: terminal === "failed" ? "สร้าง Scene นี้ไม่สำเร็จ" : null }).eq("id", jobId).eq("workspace_id", workspace.id).select("*").single();
  if (updatedJob.error || !updatedJob.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  if (jobResult.data.scene_id) {
    const sceneUpdate = await supabase.from("scenes").update({ status: terminal === "succeeded" ? "ready_for_review" : terminal }).eq("id", jobResult.data.scene_id).eq("workspace_id", workspace.id);
    if (sceneUpdate.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  if (terminal === "succeeded" && jobResult.data.scene_id) {
    const existingAsset = await supabase.from("generated_assets").select("id").eq("generation_job_id", jobId).eq("workspace_id", workspace.id).maybeSingle();
    if (existingAsset.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    if (!existingAsset.data) {
      const assetId = crypto.randomUUID();
      const path = buildGeneratedAssetPath(workspace.id, jobResult.data.project_id, jobResult.data.scene_id, assetId, "mp4");
      const asset = await supabase.from("generated_assets").insert({ id: assetId, workspace_id: workspace.id, project_id: jobResult.data.project_id, scene_id: jobResult.data.scene_id, generation_job_id: jobId, created_by: user.id, asset_type: "scene_video", status: "candidate", storage_bucket: "generated-assets", storage_path: path, mime_type: "video/mp4", resolution: "720p", duration_seconds: 4, metadata: { mock: true } }).select("id").single();
      if (asset.error || !asset.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    const requestPayload = jobResult.data.request_payload;
    const freeCreditKey = typeof requestPayload === "object" && requestPayload !== null && !Array.isArray(requestPayload) && typeof requestPayload.freeCreditKey === "string" ? requestPayload.freeCreditKey : null;
    if (!unlimitedGeneration && freeCreditKey) await supabase.rpc("consume_free_scene_credit", { p_idempotency_key: freeCreditKey });
  }
  if (terminal === "succeeded" && jobResult.data.job_type === "final_assembly") {
    const existingFinalAssets = await supabase.from("generated_assets").select("id").eq("generation_job_id", jobId).in("asset_type", ["final_video", "clean_video"]);
    if (existingFinalAssets.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    if (!existingFinalAssets.data?.length) {
      const finalAssetId = crypto.randomUUID();
      const finalPath = `${workspace.id}/${jobResult.data.project_id}/final/${finalAssetId}.mp4`;
      const cleanAssetId = crypto.randomUUID();
      const cleanPath = `${workspace.id}/${jobResult.data.project_id}/clean/${cleanAssetId}.mp4`;
      const finalAssets = await supabase.from("generated_assets").insert([
        { id: finalAssetId, workspace_id: workspace.id, project_id: jobResult.data.project_id, generation_job_id: jobId, created_by: user.id, asset_type: "final_video", status: "selected", storage_bucket: "generated-assets", storage_path: finalPath, mime_type: "video/mp4", resolution: "720p", duration_seconds: 18, metadata: { mock: true } },
        { id: cleanAssetId, workspace_id: workspace.id, project_id: jobResult.data.project_id, generation_job_id: jobId, created_by: user.id, asset_type: "clean_video", status: "candidate", storage_bucket: "generated-assets", storage_path: cleanPath, mime_type: "video/mp4", resolution: "720p", duration_seconds: 18, metadata: { mock: true } },
      ]).select("id");
      if (finalAssets.error || !finalAssets.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    const projectUpdate = await supabase.from("projects").update({ status: "completed" }).eq("id", jobResult.data.project_id).eq("workspace_id", workspace.id);
    if (projectUpdate.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }
  if (terminal === "failed") {
    const requestPayload = jobResult.data.request_payload;
    const freeCreditKey = typeof requestPayload === "object" && requestPayload !== null && !Array.isArray(requestPayload) && typeof requestPayload.freeCreditKey === "string" ? requestPayload.freeCreditKey : null;
    if (!unlimitedGeneration && freeCreditKey) await supabase.rpc("release_free_scene_credit", { p_idempotency_key: freeCreditKey });
  }

  const jobs = await supabase.from("generation_jobs").select("status").eq("project_id", jobResult.data.project_id).eq("workspace_id", workspace.id).eq("job_type", "video");
  if (!jobs.error && jobs.data?.length && jobs.data.every((item) => item.status === "succeeded" || item.status === "failed" || item.status === "cancelled")) {
    await supabase.from("projects").update({ status: jobs.data.some((item) => item.status === "succeeded") ? "scene_review" : "failed" }).eq("id", jobResult.data.project_id).eq("workspace_id", workspace.id);
  }
  if (terminal !== "processing") {
    try {
      await recordActivity({ workspaceId: workspace.id, userId: user.id, projectId: jobResult.data.project_id, action: terminal === "succeeded" ? "generation_completed" : "generation_failed", entityType: "generation_job", entityId: jobId, metadata: { status: terminal, progress: parsed.data.progress, sceneId: jobResult.data.scene_id } });
    } catch {
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
  }
  return NextResponse.json({ job: mapJob(updatedJob.data) });
}
