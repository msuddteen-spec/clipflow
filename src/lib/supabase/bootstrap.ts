import "server-only";

import type { User } from "@supabase/supabase-js";

import { recordActivityOnce } from "@/lib/supabase/activity";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  CreditWalletRow,
  ProfileRow,
  WorkspaceMemberRow,
  WorkspaceRow,
} from "@/types/database";

type BootstrapResult = {
  profile: ProfileRow;
  workspace: WorkspaceRow;
  wallet: CreditWalletRow;
};

export type BootstrapStageErrorCode = "PROFILE_LOOKUP_FAILED" | "PROFILE_CREATE_FAILED";

export class BootstrapStageError extends Error {
  readonly code: BootstrapStageErrorCode;
  readonly cause: unknown;

  constructor(code: BootstrapStageErrorCode, cause: unknown) {
    super(code);
    this.name = "BootstrapStageError";
    this.code = code;
    this.cause = cause;
  }
}

function describeSupabaseError(error: unknown) {
  if (!error || typeof error !== "object") return { code: undefined, message: String(error), details: undefined, hint: undefined };
  const value = error as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };
  return {
    code: typeof value.code === "string" ? value.code : undefined,
    message: typeof value.message === "string" ? value.message : undefined,
    details: typeof value.details === "string" ? value.details : undefined,
    hint: typeof value.hint === "string" ? value.hint : undefined,
  };
}

function profileStageError(code: BootstrapStageErrorCode, error: unknown): BootstrapStageError {
  console.error(`[bootstrap] ${code}`, describeSupabaseError(error));
  return new BootstrapStageError(code, error);
}

function getMetadataString(metadata: User["user_metadata"], ...keys: string[]) {
  for (const key of keys) {
    const value = metadata?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

export async function ensureUserBootstrap(user: User): Promise<BootstrapResult> {
  const admin = createAdminClient();
  const displayName =
    getMetadataString(user.user_metadata, "full_name", "name") ??
    user.email?.split("@")[0] ??
    "ผู้ใช้ ClipFlow";
  const avatarUrl = getMetadataString(user.user_metadata, "avatar_url", "picture");

  const { data: existingProfile, error: profileLookupError } = await admin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (profileLookupError) throw profileStageError("PROFILE_LOOKUP_FAILED", profileLookupError);

  const profilePayload = {
    id: user.id,
    email: user.email ?? null,
    display_name: displayName,
    avatar_url: avatarUrl ?? null,
    onboarding_completed: existingProfile?.onboarding_completed ?? false,
  };
  let profile = existingProfile;
  if (!profile) {
    const { data: createdProfile, error: profileCreateError } = await admin
      .from("profiles")
      .insert(profilePayload)
      .select("*")
      .single();
    if (profileCreateError?.code === "23505") {
      const { data: racedProfile, error: racedProfileError } = await admin
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      if (racedProfileError || !racedProfile) {
        throw profileStageError("PROFILE_CREATE_FAILED", racedProfileError ?? new Error("Profile bootstrap race recovery failed"));
      }
      profile = racedProfile;
    } else if (profileCreateError || !createdProfile) {
      throw profileStageError("PROFILE_CREATE_FAILED", profileCreateError ?? new Error("Profile bootstrap failed"));
    } else {
      profile = createdProfile;
    }
  }

  if (!profile) throw profileStageError("PROFILE_CREATE_FAILED", new Error("Profile bootstrap returned no row"));

  const { data: existingWorkspace, error: workspaceLookupError } = await admin
    .from("workspaces")
    .select("*")
    .eq("owner_user_id", user.id)
    .eq("workspace_type", "personal")
    .maybeSingle();
  if (workspaceLookupError) throw workspaceLookupError;

  let workspace = existingWorkspace;
  if (!workspace) {
    const { data: createdWorkspace, error: workspaceCreateError } = await admin
      .from("workspaces")
      .insert({
        name: `พื้นที่ส่วนตัวของ ${displayName}`,
        slug: `personal-${user.id.slice(0, 8)}`,
        owner_user_id: user.id,
        workspace_type: "personal",
      })
      .select("*")
      .single();
    if (workspaceCreateError?.code === "23505") {
      const { data: racedWorkspace, error: racedWorkspaceError } = await admin
        .from("workspaces")
        .select("*")
        .eq("owner_user_id", user.id)
        .eq("workspace_type", "personal")
        .single();
      if (racedWorkspaceError || !racedWorkspace) throw racedWorkspaceError ?? new Error("Workspace bootstrap failed");
      workspace = racedWorkspace;
    } else if (workspaceCreateError || !createdWorkspace) {
      throw workspaceCreateError ?? new Error("Workspace bootstrap failed");
    } else {
      workspace = createdWorkspace;
    }
  }

  const membership: Omit<WorkspaceMemberRow, "id" | "created_at"> = {
    workspace_id: workspace.id,
    user_id: user.id,
    role: "owner",
  };
  const { error: memberError } = await admin
    .from("workspace_members")
    .upsert(membership, { onConflict: "workspace_id,user_id", ignoreDuplicates: true });
  if (memberError) throw memberError;

  const { data: existingWallet, error: walletLookupError } = await admin
    .from("credit_wallets")
    .select("*")
    .eq("workspace_id", workspace.id)
    .maybeSingle();
  if (walletLookupError) throw walletLookupError;

  let wallet = existingWallet;
  if (!wallet) {
    const { data: createdWallet, error: walletCreateError } = await admin
      .from("credit_wallets")
      .insert({
        workspace_id: workspace.id,
        balance_satang: 0,
        free_scene_credits: 1,
        reserved_satang: 0,
      })
      .select("*")
      .single();
    if (walletCreateError?.code === "23505") {
      const { data: racedWallet, error: racedWalletError } = await admin
        .from("credit_wallets")
        .select("*")
        .eq("workspace_id", workspace.id)
        .single();
      if (racedWalletError || !racedWallet) throw racedWalletError ?? new Error("Wallet bootstrap failed");
      wallet = racedWallet;
    } else if (walletCreateError || !createdWallet) {
      throw walletCreateError ?? new Error("Wallet bootstrap failed");
    } else {
      wallet = createdWallet;
    }
  }

  const welcomeIdempotencyKey = `welcome:${workspace.id}`;
  const { data: existingWelcomeTransaction, error: welcomeLookupError } = await admin
    .from("credit_transactions")
    .select("id")
    .eq("workspace_id", workspace.id)
    .eq("idempotency_key", welcomeIdempotencyKey)
    .maybeSingle();
  if (welcomeLookupError) throw welcomeLookupError;

  if (!existingWelcomeTransaction) {
    const { error: welcomeTransactionError } = await admin.from("credit_transactions").insert({
      workspace_id: workspace.id,
      wallet_id: wallet.id,
      transaction_type: "welcome_credit",
      amount_satang: 0,
      balance_after_satang: wallet.balance_satang,
      idempotency_key: welcomeIdempotencyKey,
      description: "เครดิตทดลอง Scene แรกสำหรับพื้นที่ส่วนตัว",
      metadata: { free_scene_credits: 1 },
    });
    if (welcomeTransactionError && welcomeTransactionError.code !== "23505") throw welcomeTransactionError;
  }

  await recordActivityOnce({
    workspaceId: workspace.id,
    userId: user.id,
    action: "workspace_bootstrapped",
    entityType: "workspace",
    entityId: workspace.id,
    metadata: { source: "auth_callback" },
  }, `workspace-bootstrap:${workspace.id}`);

  return { profile, workspace, wallet };
}
