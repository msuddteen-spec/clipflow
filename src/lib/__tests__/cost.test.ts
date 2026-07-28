import { describe, expect, it } from "vitest";

import { calculateGenerationCost } from "@/lib/domain/cost";

describe("calculateGenerationCost", () => {
  it("counts only approved video and still scenes", () => {
    const result = calculateGenerationCost({ resolution: "720p", maxRetries: 1, budgetLimitSatang: 1000 }, [
      { status: "approved", generationMethod: "ai_video" },
      { status: "approved", generationMethod: "still_motion" },
      { status: "pending_approval", generationMethod: "ai_video" },
      { status: "approved", generationMethod: "storyboard_only" },
    ]);
    expect(result.videoSceneCount).toBe(1);
    expect(result.stillSceneCount).toBe(1);
    expect(result.storyboardOnlySceneCount).toBe(1);
    expect(result.minimumCostSatang).toBe(350);
    expect(result.maximumCostSatang).toBe(700);
    expect(result.withinBudget).toBe(true);
  });

  it("reports a budget violation using server-side pricing", () => {
    const result = calculateGenerationCost({ resolution: "720p", maxRetries: 1, budgetLimitSatang: 500 }, [{ status: "approved", generationMethod: "ai_video" }]);
    expect(result.withinBudget).toBe(false);
  });
});
