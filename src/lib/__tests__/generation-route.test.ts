import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  recordActivity: vi.fn(),
  isUnlimitedGenerationEnabled: vi.fn(),
}));

vi.mock("@/lib/supabase/context", () => ({ getAuthContext: mocks.getAuthContext }));
vi.mock("@/lib/supabase/activity", () => ({ recordActivity: mocks.recordActivity }));
vi.mock("@/lib/feature-flags/server", () => ({ isUnlimitedGenerationEnabled: mocks.isUnlimitedGenerationEnabled }));

import { POST } from "@/app/api/projects/[projectId]/generate/route";

const projectId = "11111111-1111-4111-8111-111111111111";
const workspaceId = "22222222-2222-4222-8222-222222222222";
const userId = "33333333-3333-4333-8333-333333333333";
const sceneId = "44444444-4444-4444-8444-444444444444";

const project = {
  id: projectId, workspace_id: workspaceId, product_id: "55555555-5555-4555-8555-555555555555", created_by: userId, name: "ทดสอบ", mode: "quick", status: "waiting_approval", content_format: "สาธิตสินค้า", target_duration_seconds: 18, scene_count: 1, resolution: "720p", max_retries: 1, budget_type: "fixed", budget_limit_satang: 1000, estimated_cost_min_satang: 0, estimated_cost_max_satang: 0, actual_cost_satang: 0, settings: {}, created_at: "", updated_at: "",
};

const scene = { id: sceneId, workspace_id: workspaceId, storyboard_id: "66666666-6666-4666-8666-666666666666", project_id: projectId, scene_number: 1, start_second: 0, end_second: 4, scene_type: "hook", status: "approved", visual_description: "ภาพสินค้า", voiceover_text: "ลองใช้สินค้านี้", on_screen_text: "ใช้งานง่าย", generation_method: "ai_video", estimated_cost_min_satang: 300, estimated_cost_max_satang: 600, preview_image_path: null, selected_asset_id: null, raw_image_prompt: null, raw_video_prompt: null, retry_count: 0, max_retries: 1, created_at: "", updated_at: "" };

function builder(result: { data: unknown; error: null | { code?: string; message?: string } }) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    like: vi.fn(() => chain),
    update: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    maybeSingle: vi.fn(async () => result),
    single: vi.fn(async () => result),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject),
  };
  return chain;
}

function makeContext(options?: { sceneStatus?: string; existingJobs?: unknown[]; walletBalanceSatang?: number; projectExists?: boolean }) {
  const job = { id: "77777777-7777-4777-8777-777777777777", workspace_id: workspaceId, project_id: projectId, scene_id: sceneId, created_by: userId, job_type: "video", status: "queued", progress: 0, attempt_number: 1, max_attempts: 2, idempotency_key: "request:scene", estimated_cost_satang: 600, actual_cost_satang: 0, error_message: null, created_at: "", started_at: null, completed_at: null };
  let jobQueryCount = 0;
  const supabase = {
    from: vi.fn((table: string) => {
      if (table === "projects") return builder(options?.projectExists === false ? { data: null, error: null } : { data: project, error: null });
      if (table === "scenes") return builder({ data: [{ ...scene, status: options?.sceneStatus ?? scene.status }], error: null });
      if (table === "generation_jobs") {
        jobQueryCount += 1;
        return jobQueryCount === 1 ? builder({ data: options?.existingJobs ?? [], error: null }) : builder({ data: [job], error: null });
      }
      if (table === "credit_wallets") return builder({ data: { balance_satang: options?.walletBalanceSatang ?? 0 }, error: null });
      throw new Error(`unexpected table ${table}`);
    }),
    rpc: vi.fn(async () => ({ data: null, error: null })),
  };
  return { supabase, user: { id: userId }, workspace: { id: workspaceId }, profile: { id: userId } };
}

function request(body: { sceneIds: string[]; requestId: string }) {
  return new Request(`https://clipflow.test/api/projects/${projectId}/generate`, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
}

describe("generation route", () => {
  beforeEach(() => {
    mocks.getAuthContext.mockReset();
    mocks.recordActivity.mockReset().mockResolvedValue(undefined);
    mocks.isUnlimitedGenerationEnabled.mockReset();
  });

  it("queues approved scenes with zero wallet balance in unlimited mode", async () => {
    mocks.isUnlimitedGenerationEnabled.mockReturnValue(true);
    const context = makeContext();
    mocks.getAuthContext.mockResolvedValue(context);

    const response = await POST(request({ sceneIds: [sceneId], requestId: "unlimited-request" }), { params: Promise.resolve({ projectId }) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.jobs).toHaveLength(1);
    expect(context.supabase.rpc).not.toHaveBeenCalled();
    expect(context.supabase.from).not.toHaveBeenCalledWith("credit_wallets");
  });

  it("does not queue an unapproved scene", async () => {
    mocks.isUnlimitedGenerationEnabled.mockReturnValue(true);
    const context = makeContext({ sceneStatus: "pending_approval" });
    mocks.getAuthContext.mockResolvedValue(context);

    const response = await POST(request({ sceneIds: [sceneId], requestId: "pending-request" }), { params: Promise.resolve({ projectId }) });

    expect(response.status).toBe(400);
    expect(context.supabase.from).not.toHaveBeenCalledWith("generation_jobs");
    expect(context.supabase.rpc).not.toHaveBeenCalled();
  });

  it("returns existing jobs for a repeated request without creating another job", async () => {
    mocks.isUnlimitedGenerationEnabled.mockReturnValue(true);
    const existingJob = { id: "77777777-7777-4777-8777-777777777777", workspace_id: workspaceId, project_id: projectId, scene_id: sceneId, created_by: userId, job_type: "video", status: "queued", progress: 0, attempt_number: 1, max_attempts: 2, idempotency_key: "duplicate-request:scene", estimated_cost_satang: 600, actual_cost_satang: 0, error_message: null, created_at: "", started_at: null, completed_at: null };
    const context = makeContext({ existingJobs: [existingJob] });
    mocks.getAuthContext.mockResolvedValue(context);

    const response = await POST(request({ sceneIds: [sceneId], requestId: "duplicate-request" }), { params: Promise.resolve({ projectId }) });

    expect(response.status).toBe(200);
    expect(context.supabase.from.mock.calls.filter(([table]) => table === "generation_jobs")).toHaveLength(1);
    expect(context.supabase.rpc).not.toHaveBeenCalled();
  });

  it("reuses an active job even when a repeated click has a new request id", async () => {
    mocks.isUnlimitedGenerationEnabled.mockReturnValue(true);
    const activeJob = { id: "77777777-7777-4777-8777-777777777777", workspace_id: workspaceId, project_id: projectId, scene_id: sceneId, created_by: userId, job_type: "video", status: "processing", progress: 35, attempt_number: 1, max_attempts: 2, idempotency_key: "older-request:scene", estimated_cost_satang: 600, actual_cost_satang: 0, error_message: null, created_at: "", started_at: "", completed_at: null };
    const context = makeContext({ existingJobs: [activeJob] });
    mocks.getAuthContext.mockResolvedValue(context);

    const response = await POST(request({ sceneIds: [sceneId], requestId: "new-request" }), { params: Promise.resolve({ projectId }) });

    expect(response.status).toBe(200);
    expect((await response.json()).jobs[0].id).toBe(activeJob.id);
    expect(context.supabase.from.mock.calls.filter(([table]) => table === "generation_jobs")).toHaveLength(1);
  });

  it("keeps normal wallet validation when unlimited mode is disabled", async () => {
    mocks.isUnlimitedGenerationEnabled.mockReturnValue(false);
    const context = makeContext({ walletBalanceSatang: 0 });
    mocks.getAuthContext.mockResolvedValue(context);

    const response = await POST(request({ sceneIds: [sceneId], requestId: "paid-request" }), { params: Promise.resolve({ projectId }) });

    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("INSUFFICIENT_CREDIT");
    expect(context.supabase.rpc).not.toHaveBeenCalled();
    expect(context.supabase.from).toHaveBeenCalledWith("credit_wallets");
  });

  it("does not reveal or access a project outside the workspace", async () => {
    mocks.isUnlimitedGenerationEnabled.mockReturnValue(true);
    const context = makeContext({ projectExists: false });
    mocks.getAuthContext.mockResolvedValue(context);

    const response = await POST(request({ sceneIds: [sceneId], requestId: "foreign-request" }), { params: Promise.resolve({ projectId }) });

    expect(response.status).toBe(404);
    expect(context.supabase.rpc).not.toHaveBeenCalled();
  });
});
