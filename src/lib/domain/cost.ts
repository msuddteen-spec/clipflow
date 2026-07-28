import type { GenerationCostSummary, Project, Scene } from "@/types/domain";

// Development-only prices. Replace this module with provider pricing later.
export const MOCK_PRICING = {
  aiVideoSceneMinSatang: 300,
  aiVideoSceneMaxSatang: 600,
  stillMotionSceneMinSatang: 50,
  stillMotionSceneMaxSatang: 100,
} as const;

export type ServerGenerationCostSummary = Omit<GenerationCostSummary, "budgetLimitSatang"> & {
  storyboardOnlySceneCount: number;
  budgetLimitSatang: number | null;
  withinBudget: boolean;
};

export function calculateGenerationCost(project: Pick<Project, "resolution" | "maxRetries" | "budgetLimitSatang">, scenes: Array<Pick<Scene, "status" | "generationMethod">>): ServerGenerationCostSummary {
  const approved = scenes.filter((scene) => scene.status === "approved");
  const videoSceneCount = approved.filter((scene) => scene.generationMethod === "ai_video").length;
  const stillSceneCount = approved.filter((scene) => scene.generationMethod === "still_motion").length;
  const storyboardOnlySceneCount = approved.filter((scene) => scene.generationMethod === "storyboard_only").length;
  const minimumCostSatang = videoSceneCount * MOCK_PRICING.aiVideoSceneMinSatang + stillSceneCount * MOCK_PRICING.stillMotionSceneMinSatang;
  const maximumCostSatang = videoSceneCount * MOCK_PRICING.aiVideoSceneMaxSatang + stillSceneCount * MOCK_PRICING.stillMotionSceneMaxSatang;
  const budgetLimitSatang = project.budgetLimitSatang > 0 ? project.budgetLimitSatang : null;
  return {
    videoSceneCount,
    stillSceneCount,
    storyboardOnlySceneCount,
    resolution: project.resolution,
    maxRetries: project.maxRetries,
    minimumCostSatang,
    maximumCostSatang,
    walletBalanceSatang: 0,
    budgetLimitSatang,
    withinBudget: budgetLimitSatang === null || maximumCostSatang <= budgetLimitSatang,
  };
}
