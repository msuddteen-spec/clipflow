import { NextResponse } from "next/server";

import { getAuthContext } from "@/lib/supabase/context";

export async function PATCH() {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const { data, error } = await context.supabase.from("profiles").update({ onboarding_completed: true }).eq("id", context.user.id).select("*").single();
  if (error || !data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  return NextResponse.json({ onboardingCompleted: data.onboarding_completed });
}
