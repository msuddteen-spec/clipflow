type GenerationScene = {
  id: string;
  status: string;
};

type GenerationPlanFailure = {
  ok: false;
  error: "NO_APPROVED_SCENES" | "SCENE_NOT_APPROVED" | "DUPLICATE_SCENES";
};

export type GenerationPlan = {
  ok: true;
  sceneIds: string[];
  useCredits: boolean;
  checkBudget: boolean;
} | GenerationPlanFailure;

export function buildGenerationPlan(scenes: GenerationScene[], requestedSceneIds: string[], unlimited: boolean): GenerationPlan {
  if (new Set(requestedSceneIds).size !== requestedSceneIds.length) return { ok: false, error: "DUPLICATE_SCENES" };
  if (requestedSceneIds.length === 0) return { ok: false, error: "NO_APPROVED_SCENES" };

  const selected = requestedSceneIds.map((sceneId) => scenes.find((scene) => scene.id === sceneId));
  if (selected.some((scene) => !scene || scene.status !== "approved")) return { ok: false, error: "SCENE_NOT_APPROVED" };

  return {
    ok: true,
    sceneIds: selected.map((scene) => scene!.id),
    useCredits: !unlimited,
    checkBudget: !unlimited,
  };
}
