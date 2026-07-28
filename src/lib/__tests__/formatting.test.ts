import { describe, expect, it } from "vitest";

import { formatTHB } from "@/lib/formatting";

describe("formatTHB", () => {
  it("formats satang as Thai baht without floating point input", () => {
    expect(formatTHB(850)).toContain("8.50");
    expect(formatTHB(0)).toContain("0.00");
  });
});
