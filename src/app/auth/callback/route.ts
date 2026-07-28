import { NextResponse, type NextRequest } from "next/server";

import { ensureUserBootstrap } from "@/lib/supabase/bootstrap";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/login?error=auth", request.url));
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return NextResponse.redirect(new URL("/login?error=auth", request.url));
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.redirect(new URL("/login?error=auth", request.url));
  }

  try {
    const { profile } = await ensureUserBootstrap(user);
    return NextResponse.redirect(
      new URL(profile.onboarding_completed ? "/home" : "/onboarding", request.url),
    );
  } catch {
    return NextResponse.redirect(new URL("/login?error=auth", request.url));
  }
}
