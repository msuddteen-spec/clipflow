import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { calculateGenerationCost } from "@/lib/domain/cost";
import { canTransitionScene } from "@/lib/domain/transitions";
import { getAuthContext } from "@/lib/supabase/context";
import { mapProject, mapScene } from "@/lib/supabase/mappers";
import { recordActivity } from "@/lib/supabase/activity";

const scenePatchSchema = z.object({
  status: z.enum(["pending_approval", "approved", "skipped", "rejected", "selected", "processing"]).optional(),
  voiceoverText: z.string().max(2000).optional(),
  onScreenText: z.string().max(500).optional(),
  visualDescription: z.string().max(2000).optional(),
  generationMethod: z.enum(["ai_video", "still_motion", "storyboard_only"]).optional(),
});

type RouteContext = { params: Promise<{ projectId: string; sceneId: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { projectId, sceneId } = await params;
  const parsed = scenePatchSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
  const { supabase, user, workspace } = context;
  const sceneResult = await supabase.from("scenes").select("*").eq("id", sceneId).eq("project_id", projectId).eq("workspace_id", workspace.id).maybeSingle();
  const projectResult = await supabase.from("projects").select("*").eq("id", projectId).eq("workspace_id", workspace.id).maybeSingle();
  if (sceneResult.error || projectResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (!sceneResult.data || !projectResult.data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  if (parsed.data.status && !canTransitionScene(sceneResult.data.status as never, parsed.data.status)) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
  const update = {
    ...(parsed.data.status ? { status: parsed.data.status } : {}),
    ...(parsed.data.voiceoverText !== undefined ? { voiceover_text: parsed.data.voiceoverText } : {}),
    ...(parsed.data.onScreenText !== undefined ? { on_screen_text: parsed.data.onScreenText } : {}),
    ...(parsed.data.visualDescription !== undefined ? { visual_description: parsed.data.visualDescription } : {}),
    ...(parsed.data.generationMethod ? { generation_method: parsed.data.generationMethod } : {}),
  };
  const updatedScene = await supabase.from("scenes").update(update).eq("id", sceneId).eq("workspace_id", workspace.id).select("*").single();
  if (updatedScene.error || !updatedScene.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  const allScenes = await supabase.from("scenes").select("status,generation_method").eq("project_id", projectId).eq("workspace_id", workspace.id);
  if (allScenes.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  const cost = calculateGenerationCost(mapProject(projectResult.data), (allScenes.data ?? []).map((scene) => ({ status: scene.status as "approved" | "pending_approval" | "skipped", generationMethod: scene.generation_method as "ai_video" | "still_motion" | "storyboard_only" })));
  const projectUpdate = await supabase.from("projects").update({ estimated_cost_min_satang: cost.minimumCostSatang, estimated_cost_max_satang: cost.maximumCostSatang }).eq("id", projectId).eq("workspace_id", workspace.id);
  if (projectUpdate.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  try {
    await recordActivity({ workspaceId: workspace.id, userId: user.id, projectId, action: parsed.data.status === "approved" ? "scene_approved" : "scene_updated", entityType: "scene", entityId: sceneId, metadata: { status: updatedScene.data.status } });
  } catch {
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }
  return NextResponse.json({ scene: mapScene(updatedScene.data), cost });
}
