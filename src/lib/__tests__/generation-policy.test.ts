import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buildGenerationPlan } from "@/lib/domain/generation-policy";

const scenes = [
  { id: "scene-approved", status: "approved", generationMethod: "ai_video" },
  { id: "scene-still", status: "approved", generationMethod: "still_motion" },
  { id: "scene-pending", status: "pending_approval", generationMethod: "ai_video" },
];

describe("generation policy", () => {
  it("allows approved scenes with unlimited mode without credit checks", () => {
    const plan = buildGenerationPlan(scenes, ["scene-approved", "scene-still"], true);

    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sceneIds).toEqual(["scene-approved", "scene-still"]);
      expect(plan.useCredits).toBe(false);
      expect(plan.checkBudget).toBe(false);
    }
  });

  it("rejects a request with zero approved scenes", () => {
    const plan = buildGenerationPlan(scenes, [], true);

    expect(plan).toMatchObject({ ok: false, error: "NO_APPROVED_SCENES" });
  });

  it("never includes unapproved scenes in the generation plan", () => {
    const plan = buildGenerationPlan(scenes, ["scene-approved", "scene-pending"], true);

    expect(plan).toMatchObject({ ok: false, error: "SCENE_NOT_APPROVED" });
  });

  it("keeps normal credit and budget checks when unlimited mode is off", () => {
    const plan = buildGenerationPlan(scenes, ["scene-approved"], false);

    expect(plan).toMatchObject({ ok: true, useCredits: true, checkBudget: true });
  });

  it("rejects duplicate scene ids before jobs are created", () => {
    const plan = buildGenerationPlan(scenes, ["scene-approved", "scene-approved"], true);

    expect(plan).toMatchObject({ ok: false, error: "DUPLICATE_SCENES" });
  });
});

describe("unlimited generation flag", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is enabled only by the explicit production environment value", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CLIPFLOW_UNLIMITED_GENERATION", "true");
    const { isUnlimitedGenerationEnabled } = await import("@/lib/feature-flags/server");
    expect(isUnlimitedGenerationEnabled()).toBe(true);

    vi.stubEnv("CLIPFLOW_UNLIMITED_GENERATION", "false");
    expect(isUnlimitedGenerationEnabled()).toBe(false);
  });
});
