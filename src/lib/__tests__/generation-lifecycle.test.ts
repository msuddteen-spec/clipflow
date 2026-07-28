import { describe, expect, it } from "vitest";

import {
  advanceMockGenerationProgress,
  buildMockGeneratedAssetId,
  canRetryGenerationScene,
  canTransitionGenerationJob,
  displayGenerationStatus,
  isGenerationTerminal,
  shouldStopGenerationPolling,
} from "@/lib/domain/generation-lifecycle";

describe("generation lifecycle", () => {
  it("accepts only the intended execution transitions", () => {
    expect(canTransitionGenerationJob("queued", "processing")).toBe(true);
    expect(canTransitionGenerationJob("processing", "succeeded")).toBe(true);
    expect(canTransitionGenerationJob("processing", "failed")).toBe(true);
    expect(canTransitionGenerationJob("failed", "queued", { retry: true })).toBe(true);
    expect(canTransitionGenerationJob("queued", "succeeded")).toBe(false);
    expect(canTransitionGenerationJob("succeeded", "processing")).toBe(false);
    expect(canTransitionGenerationJob("failed", "succeeded")).toBe(false);
    expect(canTransitionGenerationJob("failed", "queued")).toBe(false);
  });

  it("maps persisted statuses to user-facing lifecycle names", () => {
    expect(displayGenerationStatus("queued")).toBe("queued");
    expect(displayGenerationStatus("processing")).toBe("running");
    expect(displayGenerationStatus("succeeded")).toBe("completed");
    expect(displayGenerationStatus("failed")).toBe("failed");
  });

  it("advances mock work through deterministic short steps", () => {
    expect(advanceMockGenerationProgress(0)).toBe(35);
    expect(advanceMockGenerationProgress(35)).toBe(70);
    expect(advanceMockGenerationProgress(70)).toBe(100);
    expect(advanceMockGenerationProgress(100)).toBe(100);
  });

  it("stops polling only after all jobs are terminal", () => {
    expect(isGenerationTerminal("succeeded")).toBe(true);
    expect(isGenerationTerminal("failed")).toBe(true);
    expect(isGenerationTerminal("processing")).toBe(false);
    expect(shouldStopGenerationPolling([])).toBe(true);
    expect(shouldStopGenerationPolling(["succeeded", "failed"])).toBe(true);
    expect(shouldStopGenerationPolling(["succeeded", "processing"])).toBe(false);
  });

  it("keeps mock assets idempotent and enforces retry limits", () => {
    expect(buildMockGeneratedAssetId("job-1")).toBe(buildMockGeneratedAssetId("job-1"));
    expect(canRetryGenerationScene("failed", 0, 1)).toBe(true);
    expect(canRetryGenerationScene("failed", 1, 1)).toBe(false);
    expect(canRetryGenerationScene("processing", 0, 1)).toBe(false);
  });
});
