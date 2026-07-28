import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("configured bootstrap failure behavior", () => {
  it("does not replace backend failures with the mock state", () => {
    const source = readFileSync("src/providers/prototype-provider.tsx", "utf8");
    const backendEffect = source.slice(source.indexOf("if (user) await refreshBackendState()"), source.indexOf("useEffect(() => {\n    if (hydrated && !configured"));

    expect(backendEffect).toContain("setDataError(BACKEND_ERROR_MESSAGE)");
    expect(backendEffect).not.toContain("setState(defaultState())");
  });

  it("keeps logout available when the auth endpoint fails", () => {
    const source = readFileSync("src/providers/prototype-provider.tsx", "utf8");

    expect(source).toContain('auth.signOut({ scope: "local" })');
    expect(source).toContain("finally {");
    expect(readFileSync("src/components/clipflow-shell.tsx", "utf8")).toContain("ออกจากระบบ");
  });
});
