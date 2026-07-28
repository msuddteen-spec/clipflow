import { NextResponse } from "next/server";

import { mapGeneratedAsset, mapJob, mapProject, mapScene } from "@/lib/supabase/mappers";
import { getAuthContext } from "@/lib/supabase/context";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { projectId } = await params;
  const { supabase, workspace } = context;
  const projectResult = await supabase.from("projects").select("*").eq("id", projectId).eq("workspace_id", workspace.id).maybeSingle();
  if (projectResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (!projectResult.data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  const [jobsResult, scenesResult, assetsResult] = await Promise.all([
    supabase.from("generation_jobs").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).eq("job_type", "video").order("created_at", { ascending: true }),
    supabase.from("scenes").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).order("scene_number", { ascending: true }),
    supabase.from("generated_assets").select("*").eq("project_id", projectId).eq("workspace_id", workspace.id).eq("asset_type", "scene_video").order("created_at", { ascending: true }),
  ]);
  if (jobsResult.error || scenesResult.error || assetsResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  return NextResponse.json({
    project: mapProject(projectResult.data),
    jobs: (jobsResult.data ?? []).map(mapJob),
    scenes: (scenesResult.data ?? []).map((scene) => mapScene(scene)),
    assets: (assetsResult.data ?? []).map(mapGeneratedAsset),
  });
}
