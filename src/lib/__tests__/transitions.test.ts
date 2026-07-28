import { describe, expect, it } from "vitest";

import { canTransitionProject, canTransitionScene } from "@/lib/domain/transitions";

describe("status transitions", () => {
  it("allows the storyboard-first project flow", () => {
    expect(canTransitionProject("draft", "analyzing")).toBe(true);
    expect(canTransitionProject("analyzing", "waiting_approval")).toBe(false);
    expect(canTransitionProject("waiting_approval", "generating")).toBe(true);
  });

  it("does not allow video generation from an unapproved scene", () => {
    expect(canTransitionScene("pending_approval", "queued")).toBe(false);
    expect(canTransitionScene("approved", "queued")).toBe(true);
    expect(canTransitionScene("processing", "ready_for_review")).toBe(true);
  });
});
