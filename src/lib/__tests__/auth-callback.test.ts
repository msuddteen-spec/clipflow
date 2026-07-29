import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { copyResponseCookies } from "@/lib/supabase/proxy";

const mocks = vi.hoisted(() => ({
  createRouteHandlerClient: vi.fn(),
  ensureUserBootstrap: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createRouteHandlerClient: mocks.createRouteHandlerClient }));
vi.mock("@/lib/supabase/bootstrap", () => ({ ensureUserBootstrap: mocks.ensureUserBootstrap }));

import { GET } from "@/app/auth/callback/route";

describe("OAuth callback cookie persistence", () => {
  beforeEach(() => {
    mocks.createRouteHandlerClient.mockReset();
    mocks.ensureUserBootstrap.mockReset();
    mocks.ensureUserBootstrap.mockResolvedValue({ profile: { onboarding_completed: true } });
  });

  it("keeps auth cookies on the redirect response", async () => {
    let response: NextResponse | undefined;
    const user = { id: "user-1", email: "creator@example.com" };
    const supabase = {
      auth: {
        exchangeCodeForSession: vi.fn(async () => {
          response?.cookies.set("sb-test-auth", "session-value", { httpOnly: true, path: "/" });
          return { error: null };
        }),
        getUser: vi.fn(async () => ({ data: { user }, error: null })),
      },
    };
    mocks.createRouteHandlerClient.mockImplementation((_request: NextRequest, routeResponse: NextResponse) => {
      response = routeResponse;
      return supabase;
    });

    const result = await GET(new NextRequest("https://clipflow-9m.vercel.app/auth/callback?code=oauth-code&next=%2Fprojects%3Fstatus%3Dready"));

    expect(result.cookies.get("sb-test-auth")?.value).toBe("session-value");
    expect(result.headers.get("location")).toBe("https://clipflow-9m.vercel.app/projects?status=ready");
    expect(mocks.ensureUserBootstrap).toHaveBeenCalledWith(user);
  });

  it("rejects an external next URL", async () => {
    const user = { id: "user-1", email: "creator@example.com" };
    mocks.createRouteHandlerClient.mockReturnValue({
      auth: {
        exchangeCodeForSession: vi.fn(async () => ({ error: null })),
        getUser: vi.fn(async () => ({ data: { user }, error: null })),
      },
    });

    const result = await GET(new NextRequest("https://clipflow-9m.vercel.app/auth/callback?code=oauth-code&next=https%3A%2F%2Fevil.example"));

    expect(result.headers.get("location")).toBe("https://clipflow-9m.vercel.app/siam/project-blendie/scenes");
  });

  it("preserves refreshed cookies when proxy returns a redirect", () => {
    const source = NextResponse.next();
    source.cookies.set("sb-refresh", "refreshed", { httpOnly: true, path: "/" });
    const target = NextResponse.redirect("https://clipflow-9m.vercel.app/home");

    copyResponseCookies(source, target);

    expect(target.cookies.get("sb-refresh")?.value).toBe("refreshed");
  });
});
