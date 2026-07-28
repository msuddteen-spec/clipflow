import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

type ActivityInput = {
  workspaceId: string;
  userId?: string | null;
  projectId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
};

export async function recordActivity(input: ActivityInput) {
  const admin = createAdminClient();
  const { error } = await admin.from("activity_logs").insert({
    workspace_id: input.workspaceId,
    user_id: input.userId ?? null,
    project_id: input.projectId ?? null,
    action: input.action,
    entity_type: input.entityType ?? null,
    entity_id: input.entityId ?? null,
    metadata: (input.metadata ?? {}) as Json,
  });

  if (error) throw error;
}

export async function recordActivityOnce(input: ActivityInput, idempotencyKey: string) {
  const admin = createAdminClient();
  const { data: existing, error: lookupError } = await admin
    .from("activity_logs")
    .select("id")
    .eq("workspace_id", input.workspaceId)
    .eq("action", input.action)
    .contains("metadata", { idempotency_key: idempotencyKey })
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (existing) return;

  await recordActivity({
    ...input,
    metadata: { ...(input.metadata ?? {}), idempotency_key: idempotencyKey },
  });
}
