import { describe, expect, it } from "vitest";

import { MockStoryboardGenerator } from "@/lib/mock-services/server-storyboard";

describe("MockStoryboardGenerator", () => {
  it("creates deterministic Thai storyboard scenes without an external service", async () => {
    const result = await new MockStoryboardGenerator().generate({
      product: { id: "p", workspace_id: "w", created_by: "u", name: "เครื่องปั่นพกพา", category: null, description: null, selling_points: ["พกพาสะดวก"], target_audience: "พนักงานออฟฟิศ", price_satang: 89000, tiktok_shop_url: null, prohibited_claims: null, status: "active", created_at: "", updated_at: "" },
      project: { id: "x", workspace_id: "w", product_id: "p", created_by: "u", name: "เดโม", mode: "quick", status: "draft", content_format: "สาธิตสินค้า", target_duration_seconds: 18, scene_count: 4, resolution: "720p", max_retries: 1, budget_type: "free", budget_limit_satang: 0, estimated_cost_min_satang: 0, estimated_cost_max_satang: 0, actual_cost_satang: 0, settings: {}, created_at: "", updated_at: "" },
    });
    expect(result.scenes).toHaveLength(4);
    expect(result.hookText).toContain("เครื่องปั่นพกพา");
    expect(result.scenes.at(-1)?.generationMethod).toBe("still_motion");
  });
});
