import { NextResponse } from "next/server";

import { MockStoryboardGenerator } from "@/lib/mock-services/server-storyboard";
import { getAuthContext } from "@/lib/supabase/context";
import { calculateGenerationCost } from "@/lib/domain/cost";
import { mapProject, mapScene, mapStoryboard } from "@/lib/supabase/mappers";
import { recordActivityOnce } from "@/lib/supabase/activity";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function POST(_request: Request, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { projectId } = await params;
  const { supabase, user, workspace } = context;

  const projectResult = await supabase.from("projects").select("*").eq("id", projectId).eq("workspace_id", workspace.id).maybeSingle();
  if (projectResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (!projectResult.data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const productResult = await supabase.from("products").select("*").eq("id", projectResult.data.product_id).eq("workspace_id", workspace.id).single();
  if (productResult.error || !productResult.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  const existingStoryboard = await supabase.from("storyboards").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).order("version", { ascending: false }).limit(1).maybeSingle();
  if (existingStoryboard.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (existingStoryboard.data) {
    const scenesResult = await supabase.from("scenes").select("*").eq("storyboard_id", existingStoryboard.data.id).eq("workspace_id", workspace.id).order("scene_number");
    if (scenesResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    const jobResult = await supabase.from("generation_jobs").select("id").eq("project_id", projectId).eq("workspace_id", workspace.id).eq("job_type", "storyboard").eq("idempotency_key", `storyboard:${projectId}:${existingStoryboard.data.version}`).maybeSingle();
    if (jobResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    if (!jobResult.data) {
      const insertedJob = await supabase.from("generation_jobs").insert({ workspace_id: workspace.id, project_id: projectId, created_by: user.id, job_type: "storyboard", status: "succeeded", progress: 100, attempt_number: 1, max_attempts: 1, idempotency_key: `storyboard:${projectId}:${existingStoryboard.data.version}`, estimated_cost_satang: 0, actual_cost_satang: 0, completed_at: new Date().toISOString() }).select("id").maybeSingle();
      if (insertedJob.error && insertedJob.error.code !== "23505") return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    try {
      await recordActivityOnce({ workspaceId: workspace.id, userId: user.id, projectId, action: "storyboard_created", entityType: "storyboard", entityId: existingStoryboard.data.id, metadata: { sceneCount: scenesResult.data?.length ?? 0 } }, `storyboard:${existingStoryboard.data.id}`);
    } catch {
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    return NextResponse.json({ storyboard: mapStoryboard(existingStoryboard.data), scenes: (scenesResult.data ?? []).map((scene) => mapScene(scene)), project: mapProject(projectResult.data) });
  }

  const projectRow = projectResult.data;
  const generated = await new MockStoryboardGenerator().generate({ product: productResult.data, project: projectRow });
  const storyboardResult = await supabase.from("storyboards").insert({ workspace_id: workspace.id, project_id: projectId, version: 1, status: "waiting_approval", hook_text: generated.hookText, full_script: generated.fullScript, estimated_duration_seconds: generated.estimatedDurationSeconds, created_by: user.id }).select("*").single();
  if (storyboardResult.error?.code === "23505") {
    const existing = await supabase.from("storyboards").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).eq("version", 1).single();
    const scenes = existing.data ? await supabase.from("scenes").select("*").eq("storyboard_id", existing.data.id).eq("workspace_id", workspace.id).order("scene_number") : { data: null, error: existing.error };
    if (existing.error || !existing.data || scenes.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    return NextResponse.json({ storyboard: mapStoryboard(existing.data), scenes: (scenes.data ?? []).map((scene) => mapScene(scene)), project: mapProject(projectResult.data) });
  }
  if (storyboardResult.error || !storyboardResult.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  const scenesResult = await supabase.from("scenes").insert(generated.scenes.map((scene) => ({ workspace_id: workspace.id, storyboard_id: storyboardResult.data.id, project_id: projectId, scene_number: scene.sceneNumber, start_second: scene.startSecond, end_second: scene.endSecond, scene_type: scene.sceneType, status: "pending_approval", visual_description: scene.visualDescription, voiceover_text: scene.voiceoverText, on_screen_text: scene.onScreenText, generation_method: scene.generationMethod, estimated_cost_min_satang: scene.estimatedCostMinSatang, estimated_cost_max_satang: scene.estimatedCostMaxSatang, raw_image_prompt: scene.rawImagePrompt, raw_video_prompt: scene.rawVideoPrompt, max_retries: projectRow.max_retries }))).select("*").order("scene_number");
  if (scenesResult.error || !scenesResult.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  const project = mapProject(projectResult.data);
  const cost = calculateGenerationCost(project, scenesResult.data.map((scene) => ({ status: "approved" as const, generationMethod: scene.generation_method as "ai_video" | "still_motion" | "storyboard_only" })));
  const updatedProject = await supabase.from("projects").update({ status: "waiting_approval", estimated_cost_min_satang: cost.minimumCostSatang, estimated_cost_max_satang: cost.maximumCostSatang }).eq("id", projectId).eq("workspace_id", workspace.id).select("*").single();
  if (updatedProject.error || !updatedProject.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  const storyboardJob = await supabase.from("generation_jobs").insert({ workspace_id: workspace.id, project_id: projectId, created_by: user.id, job_type: "storyboard", status: "succeeded", progress: 100, attempt_number: 1, max_attempts: 1, idempotency_key: `storyboard:${projectId}:1`, estimated_cost_satang: 0, actual_cost_satang: 0, completed_at: new Date().toISOString() }).select("id").single();
  if (storyboardJob.error?.code === "23505") {
    const existingJob = await supabase.from("generation_jobs").select("id").eq("project_id", projectId).eq("workspace_id", workspace.id).eq("idempotency_key", `storyboard:${projectId}:1`).single();
    if (existingJob.error || !existingJob.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  } else if (storyboardJob.error || !storyboardJob.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  try {
    await recordActivityOnce({ workspaceId: workspace.id, userId: user.id, projectId, action: "storyboard_created", entityType: "storyboard", entityId: storyboardResult.data.id, metadata: { sceneCount: scenesResult.data.length, generationJobId: storyboardJob.data?.id ?? null } }, `storyboard:${storyboardResult.data.id}`);
  } catch {
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  return NextResponse.json({ storyboard: mapStoryboard(storyboardResult.data), scenes: scenesResult.data.map((scene) => mapScene(scene)), project: mapProject(updatedProject.data) });
}
