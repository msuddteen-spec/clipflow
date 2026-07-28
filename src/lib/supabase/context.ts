import "server-only";

import { ensureUserBootstrap } from "@/lib/supabase/bootstrap";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRow, WorkspaceRow } from "@/types/database";

export type AuthContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: import("@supabase/supabase-js").User;
  profile: ProfileRow;
  workspace: WorkspaceRow;
};

export async function getAuthContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (userError) throw userError;

  const [profileResult, workspaceResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("workspaces")
      .select("*")
      .eq("owner_user_id", user.id)
      .eq("workspace_type", "personal")
      .maybeSingle(),
  ]);
  let profile = profileResult.data;
  let workspace = workspaceResult.data;

  if (profileResult.error || workspaceResult.error) throw profileResult.error ?? workspaceResult.error;
  if (!profile || !workspace) {
    const bootstrapped = await ensureUserBootstrap(user);
    profile = bootstrapped.profile;
    workspace = bootstrapped.workspace;
  }
  return { supabase, user, profile, workspace } satisfies AuthContext;
}
