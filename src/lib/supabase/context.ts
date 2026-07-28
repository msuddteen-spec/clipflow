import "server-only";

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
  if (userError || !user) return null;

  const [{ data: profile, error: profileError }, { data: workspace, error: workspaceError }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("workspaces")
        .select("*")
        .eq("owner_user_id", user.id)
        .eq("workspace_type", "personal")
        .maybeSingle(),
    ]);

  if (profileError || workspaceError || !profile || !workspace) return null;
  return { supabase, user, profile, workspace } satisfies AuthContext;
}
