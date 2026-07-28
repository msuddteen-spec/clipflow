import { describe, expect, it } from "vitest";

import { MockStoryboardGenerator } from "@/lib/mock-services/server-storyboard";
import { buildMockProductAnalysis, getCreationRecordId } from "@/lib/domain/creation";

describe("MockStoryboardGenerator", () => {
  it("creates deterministic Thai storyboard scenes without an external service", async () => {
    const result = await new MockStoryboardGenerator().generate({
      product: { id: "p", workspace_id: "w", created_by: "u", name: "เครื่องปั่นพกพา", category: null, description: null, selling_points: ["พกพาสะดวก"], target_audience: "พนักงานออฟฟิศ", price_satang: 89000, tiktok_shop_url: null, prohibited_claims: null, status: "active", created_at: "", updated_at: "" },
      project: { id: "x", workspace_id: "w", product_id: "p", created_by: "u", name: "เดโม", mode: "quick", status: "draft", content_format: "สาธิตสินค้า", target_duration_seconds: 18, scene_count: 4, resolution: "720p", max_retries: 1, budget_type: "free", budget_limit_satang: 0, estimated_cost_min_satang: 0, estimated_cost_max_satang: 0, actual_cost_satang: 0, settings: {}, created_at: "", updated_at: "" },
    });
    expect(result.scenes).toHaveLength(4);
    expect(result.hookText).toContain("เครื่องปั่นพกพา");
    expect(result.scenes.map((scene) => scene.sceneType)).toEqual(["hook", "demo", "benefit", "cta"]);
    expect(result.scenes.at(-1)?.generationMethod).toBe("still_motion");
  });

  it("uses the same record id for a retried creation request", () => {
    const requestId = "11111111-1111-4111-8111-111111111111";
    expect(getCreationRecordId(requestId)).toBe(requestId);
    expect(buildMockProductAnalysis({ category: "เครื่องใช้ไฟฟ้า", sellingPoints: ["พกพาสะดวก"], audience: "พนักงานออฟฟิศ" })).toEqual({ source: "deterministic_form_analysis", category: "เครื่องใช้ไฟฟ้า", sellingPoints: ["พกพาสะดวก"], audience: "พนักงานออฟฟิศ" });
  });
});
