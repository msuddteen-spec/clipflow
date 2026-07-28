import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  executeMockVideoJob: vi.fn(),
}));

vi.mock("@/lib/supabase/context", () => ({ getAuthContext: mocks.getAuthContext }));
vi.mock("@/lib/server/generation-execution", () => ({
  GenerationExecutionError: class GenerationExecutionError extends Error { code: string; constructor(code: string) { super(code); this.code = code; } },
  executeMockVideoJob: mocks.executeMockVideoJob,
}));

import { POST } from "@/app/api/generation-jobs/[jobId]/execute/route";

describe("generation execute route", () => {
  beforeEach(() => {
    mocks.getAuthContext.mockReset();
    mocks.executeMockVideoJob.mockReset();
  });

  it("rejects unauthenticated execution", async () => {
    mocks.getAuthContext.mockResolvedValue(null);
    const response = await POST(new Request("https://clipflow.test"), { params: Promise.resolve({ jobId: "job-id" }) });
    expect(response.status).toBe(401);
    expect(mocks.executeMockVideoJob).not.toHaveBeenCalled();
  });

  it("passes the authenticated workspace context to the server worker", async () => {
    const context = { supabase: {}, user: { id: "user-id" }, workspace: { id: "workspace-id" } };
    mocks.getAuthContext.mockResolvedValue(context);
    mocks.executeMockVideoJob.mockResolvedValue({ job: { id: "job-id", status: "processing" }, changed: true, assetCreated: false });

    const response = await POST(new Request("https://clipflow.test", { method: "POST" }), { params: Promise.resolve({ jobId: "job-id" }) });

    expect(response.status).toBe(200);
    expect(mocks.executeMockVideoJob).toHaveBeenCalledWith({ ...context, jobId: "job-id" });
  });
});
