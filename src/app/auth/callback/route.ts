import { NextResponse, type NextRequest } from "next/server";

import { ensureUserBootstrap } from "@/lib/supabase/bootstrap";
import { createRouteHandlerClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/supabase/redirects";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/login?error=auth", request.url));
  }

  const nextPath = safeNextPath(request.nextUrl.searchParams.get("next"));
  const response = NextResponse.redirect(new URL("/home", request.url));
  const supabase = createRouteHandlerClient(request, response);
  const redirectToLogin = () => {
    response.headers.set("Location", new URL("/login?error=auth", request.url).toString());
    return response;
  };
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return redirectToLogin();
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return redirectToLogin();
  }

  try {
    const { profile } = await ensureUserBootstrap(user);
    response.headers.set(
      "Location",
      new URL(profile.onboarding_completed ? nextPath : "/onboarding", request.url).toString(),
    );
    return response;
  } catch {
    return redirectToLogin();
  }
}
