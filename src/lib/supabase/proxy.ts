import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import type { Database } from "@/types/database";

const PUBLIC_PATHS = ["/login", "/auth/callback"];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

type SupabaseCookie = {
  name: string;
  value: string;
  options: CookieOptions;
};

export function copyResponseCookies(
  source: NextResponse,
  target: NextResponse,
  cookiesToCopy?: SupabaseCookie[],
) {
  if (cookiesToCopy) {
    cookiesToCopy.forEach(({ name, value, options }) => target.cookies.set(name, value, options));
  } else {
    source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  }
  return target;
}

function redirectWithSessionCookies(source: NextResponse, url: URL, cookiesToCopy: SupabaseCookie[]) {
  return copyResponseCookies(source, NextResponse.redirect(url), cookiesToCopy);
}

export async function updateSession(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  const response = NextResponse.next({ request });
  const refreshedCookies = new Map<string, SupabaseCookie>();
  const publicEnv = getPublicEnv();
  const supabase = createServerClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            const cookie = { name, value, options } satisfies SupabaseCookie;
            refreshedCookies.set(name, cookie);
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;
  const apiRoute = pathname === "/api" || pathname.startsWith("/api/");
  const protectedRoute = pathname === "/onboarding" || !isPublicPath(pathname);

  if (!user && protectedRoute && !apiRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", pathname);
    return redirectWithSessionCookies(response, loginUrl, [...refreshedCookies.values()]);
  }

  if (user && pathname === "/login") {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/siam/project-blendie/scenes";
    homeUrl.search = "";
    return redirectWithSessionCookies(response, homeUrl, [...refreshedCookies.values()]);
  }

  if (user && !apiRoute && !isPublicPath(pathname)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarding_completed")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.onboarding_completed === false && pathname !== "/onboarding") {
      const onboardingUrl = request.nextUrl.clone();
      onboardingUrl.pathname = "/onboarding";
      onboardingUrl.search = "";
      return redirectWithSessionCookies(response, onboardingUrl, [...refreshedCookies.values()]);
    }

    if (profile?.onboarding_completed === true && pathname === "/onboarding") {
      const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/siam/project-blendie/scenes";
      homeUrl.search = "";
      return redirectWithSessionCookies(response, homeUrl, [...refreshedCookies.values()]);
    }
  }

  return response;
}
