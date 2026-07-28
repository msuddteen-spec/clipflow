import { NextResponse } from "next/server";

import { GenerationExecutionError, executeMockVideoJob } from "@/lib/server/generation-execution";
import { getAuthContext } from "@/lib/supabase/context";

type RouteContext = { params: Promise<{ jobId: string }> };

export async function POST(_request: Request, { params }: RouteContext) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { jobId } = await params;
  try {
    const result = await executeMockVideoJob({ ...context, jobId });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof GenerationExecutionError) {
      const status = error.code === "NOT_FOUND" ? 404 : error.code === "INVALID_STATUS_TRANSITION" ? 409 : error.code === "INVALID_JOB" ? 400 : 500;
      return NextResponse.json({ error: error.code }, { status });
    }
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }
}
