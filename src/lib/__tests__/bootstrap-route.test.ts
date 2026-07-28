import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  ensureUserBootstrap: vi.fn(),
  getAuthContext: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/bootstrap", () => ({ ensureUserBootstrap: mocks.ensureUserBootstrap }));
vi.mock("@/lib/supabase/context", () => ({ getAuthContext: mocks.getAuthContext }));
vi.mock("@/lib/supabase/mappers", () => ({
  mapJob: (value: unknown) => value,
  mapProduct: (value: unknown) => value,
  mapProject: (value: unknown) => value,
  mapScene: (value: unknown) => value,
  mapStoryboard: (value: unknown) => value,
  mapWallet: (value: unknown) => value,
  mapProfileToUser: (value: unknown) => value,
}));

import { GET } from "@/app/api/bootstrap/route";

function queryResult(data: unknown) {
  const result = { data, error: null };
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    single: vi.fn(async () => result),
    maybeSingle: vi.fn(async () => result),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

function authenticatedContext() {
  const profile = { id: "user-1", onboarding_completed: false };
  const wallet = { id: "wallet-1", workspace_id: "workspace-1", balance_satang: 0, free_scene_credits: 1, reserved_satang: 0 };
  const tableData: Record<string, unknown> = {
    profiles: profile,
    products: [],
    product_assets: [],
    projects: [],
    storyboards: [],
    scenes: [],
    generation_jobs: [],
    credit_wallets: wallet,
  };
  const supabase = {
    from: vi.fn((table: string) => queryResult(tableData[table] ?? [])),
    storage: { from: vi.fn(() => ({ createSignedUrl: vi.fn(async () => ({ data: null, error: null })) })) },
  };
  const user = { id: "user-1", email: "creator@example.com" };
  return { supabase, user, workspace: { id: "workspace-1", name: "Personal" }, profile };
}

describe("/api/bootstrap authentication boundary", () => {
  beforeEach(() => {
    mocks.createClient.mockReset();
    mocks.ensureUserBootstrap.mockReset();
    mocks.getAuthContext.mockReset();
    mocks.ensureUserBootstrap.mockResolvedValue(undefined);
  });

  it("returns 401 only when getUser has no authenticated user", async () => {
    mocks.createClient.mockResolvedValue({ auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: null })) } });

    const response = await GET();

    expect(response.status).toBe(401);
    expect(mocks.ensureUserBootstrap).not.toHaveBeenCalled();
    expect(mocks.getAuthContext).not.toHaveBeenCalled();
  });

  it("bootstraps an authenticated user before loading an empty workspace", async () => {
    const context = authenticatedContext();
    mocks.createClient.mockResolvedValue({ auth: { getUser: vi.fn(async () => ({ data: { user: context.user }, error: null })) } });
    mocks.getAuthContext.mockResolvedValue(context);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.ensureUserBootstrap).toHaveBeenCalledWith(context.user);
    expect(body.projects).toEqual([]);
    expect(body.wallet.free_scene_credits).toBe(1);
  });
});
