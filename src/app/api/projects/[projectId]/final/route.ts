import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthContext } from "@/lib/supabase/context";
import { mapJob, mapProject } from "@/lib/supabase/mappers";
import { recordActivity } from "@/lib/supabase/activity";

const schema = z.object({ requestId: z.string().trim().min(8).max(200) });
type RouteContext = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { projectId } = await params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
  const { supabase, user, workspace } = context;
  const project = await supabase.from("projects").select("*").eq("id", projectId).eq("workspace_id", workspace.id).maybeSingle();
  if (project.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (!project.data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const scenes = await supabase.from("scenes").select("status").eq("project_id", projectId).eq("workspace_id", workspace.id);
  if (scenes.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if ((scenes.data ?? []).some((scene) => scene.status !== "selected" && scene.status !== "skipped")) return NextResponse.json({ error: "VALIDATION_ERROR", message: "กรุณาเลือกเวอร์ชันของทุก Scene ก่อนรวมคลิป" }, { status: 400 });
  const idempotencyKey = `final:${projectId}:${parsed.data.requestId}`;
  const existing = await supabase.from("generation_jobs").select("*").eq("workspace_id", workspace.id).eq("idempotency_key", idempotencyKey).maybeSingle();
  if (existing.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (existing.data) return NextResponse.json({ job: mapJob(existing.data), project: mapProject(project.data) });
  const job = await supabase.from("generation_jobs").insert({ workspace_id: workspace.id, project_id: projectId, created_by: user.id, job_type: "final_assembly", status: "queued", progress: 0, attempt_number: 1, max_attempts: 1, idempotency_key: idempotencyKey, estimated_cost_satang: 0, actual_cost_satang: 0 }).select("*").single();
  if (job.error || !job.data) return NextResponse.json({ error: "DUPLICATE_REQUEST" }, { status: 409 });
  const projectUpdate = await supabase.from("projects").update({ status: "assembling" }).eq("id", projectId).eq("workspace_id", workspace.id);
  if (projectUpdate.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  try {
    await recordActivity({ workspaceId: workspace.id, userId: user.id, projectId, action: "final_assembly_started", entityType: "generation_job", entityId: job.data.id });
  } catch {
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }
  return NextResponse.json({ job: mapJob(job.data), project: { ...mapProject(project.data), status: "assembling" } });
}
