import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getAuthContext: vi.fn() }));

vi.mock("@/lib/supabase/context", () => ({ getAuthContext: mocks.getAuthContext }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/supabase/activity", () => ({ recordActivity: vi.fn(), recordActivityOnce: vi.fn() }));

import { POST } from "@/app/api/projects/route";

describe("project creation authentication boundary", () => {
  beforeEach(() => mocks.getAuthContext.mockReset());

  it("rejects an unauthenticated creation before reading or storing files", async () => {
    mocks.getAuthContext.mockResolvedValue(null);
    const response = await POST(new Request("https://clipflow.test/api/projects", { method: "POST", body: new FormData() }));
    expect(response.status).toBe(401);
  });

  it("does not accept a product id outside the authenticated workspace", async () => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    };
    mocks.getAuthContext.mockResolvedValue({ user: { id: "11111111-1111-4111-8111-111111111111" }, workspace: { id: "22222222-2222-4222-8222-222222222222" }, supabase: { from: vi.fn(() => builder) } });
    const form = new FormData();
    form.set("productId", "33333333-3333-4333-8333-333333333333");
    form.set("productName", "สินค้าทดสอบ");
    form.set("sellingPoints", "ใช้งานง่าย");
    form.set("audience", "พนักงานออฟฟิศ");
    form.set("budgetType", "free");
    form.set("budgetLimitSatang", "0");
    form.set("estimatedCostMinSatang", "0");
    form.set("estimatedCostMaxSatang", "0");
    form.append("images", new File(["image"], "photo.jpg", { type: "image/jpeg" }));
    const response = await POST(new Request("https://clipflow.test/api/projects", { method: "POST", body: form }));
    expect(response.status).toBe(403);
  });
});
