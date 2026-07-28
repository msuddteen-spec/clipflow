import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  recordActivityOnce: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/supabase/activity", () => ({ recordActivityOnce: mocks.recordActivityOnce }));
vi.mock("server-only", () => ({}));

import { BootstrapStageError, ensureUserBootstrap } from "@/lib/supabase/bootstrap";

type Row = Record<string, unknown>;

function makeDatabase(initial: Record<string, Row[]> = {}) {
  const tables: Record<string, Row[]> = {
    profiles: [],
    workspaces: [],
    workspace_members: [],
    credit_wallets: [],
    credit_transactions: [],
    ...initial,
  };
  const counts: Record<string, number> = {};
  let nextId = 1;

  const makeBuilder = (tableName: string) => {
    const filters: Array<[string, unknown]> = [];
    let operation: "select" | "insert" | "update" | "upsert" = "select";
    let payload: Row | undefined;
    let ignoreDuplicates = false;
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn((column: string, value: unknown) => {
        filters.push([column, value]);
        return builder;
      }),
      maybeSingle: vi.fn(async () => resolve(false)),
      single: vi.fn(async () => resolve(true)),
      insert: vi.fn((value: Row) => {
        operation = "insert";
        payload = value;
        return builder;
      }),
      update: vi.fn((value: Row) => {
        operation = "update";
        payload = value;
        return builder;
      }),
      upsert: vi.fn((value: Row, options?: { ignoreDuplicates?: boolean }) => {
        operation = "upsert";
        payload = value;
        ignoreDuplicates = options?.ignoreDuplicates ?? false;
        return builder;
      }),
      then: (resolvePromise: (value: unknown) => unknown, rejectPromise?: (reason: unknown) => unknown) =>
        Promise.resolve(resolve(false)).then(resolvePromise, rejectPromise),
    };

    async function resolve(requireRow: boolean) {
      const rows = tables[tableName];
      if (operation === "insert" || operation === "upsert") {
        await Promise.resolve();
        const duplicate = rows.some((row) => {
          if (tableName === "profiles") return row.id === payload?.id;
          if (tableName === "workspaces") return row.owner_user_id === payload?.owner_user_id && row.workspace_type === payload?.workspace_type;
          if (tableName === "credit_wallets") return row.workspace_id === payload?.workspace_id;
          if (tableName === "credit_transactions") return row.idempotency_key === payload?.idempotency_key;
          if (tableName === "workspace_members") return row.workspace_id === payload?.workspace_id && row.user_id === payload?.user_id;
          return false;
        });
        if (duplicate && operation === "insert") return { data: null, error: { code: "23505", message: "duplicate key", details: null, hint: null } };
        if (duplicate && ignoreDuplicates) return { data: null, error: null };
        const row = { id: `${tableName}-${nextId++}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...payload };
        rows.push(row);
        counts[`${tableName}.insert`] = (counts[`${tableName}.insert`] ?? 0) + 1;
        return { data: row, error: null };
      }

      const matches = rows.filter((row) => filters.every(([column, value]) => row[column] === value));
      if (operation === "update") {
        const row = matches[0];
        if (!row) return { data: null, error: { code: "PGRST116", message: "not found" } };
        Object.assign(row, payload);
        return { data: row, error: null };
      }
      if (requireRow && !matches[0]) return { data: null, error: { code: "PGRST116", message: "not found" } };
      return { data: matches[0] ?? null, error: null };
    }

    return builder;
  };

  const admin = { from: vi.fn((tableName: string) => makeBuilder(tableName)) };
  return { tables, counts, admin };
}

const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "creator@example.com",
  user_metadata: { full_name: "Creator ClipFlow", picture: "https://example.com/avatar.png" },
};

describe("profile bootstrap stage", () => {
  beforeEach(() => {
    mocks.createAdminClient.mockReset();
    mocks.recordActivityOnce.mockReset().mockResolvedValue(undefined);
  });

  it("creates a profile when an authenticated user has no profile", async () => {
    const database = makeDatabase();
    mocks.createAdminClient.mockReturnValue(database.admin);

    const result = await ensureUserBootstrap(user as never);

    expect(result.profile.id).toBe(user.id);
    expect(database.tables.profiles).toHaveLength(1);
    expect(database.tables.workspaces).toHaveLength(1);
    expect(database.tables.workspace_members).toHaveLength(1);
    expect(database.tables.credit_wallets).toHaveLength(1);
    expect(database.tables.credit_transactions).toHaveLength(1);
    expect(mocks.recordActivityOnce).toHaveBeenCalledOnce();
  });

  it("returns the existing profile without inserting a duplicate", async () => {
    const database = makeDatabase({ profiles: [{ id: user.id, email: user.email, display_name: "Existing", avatar_url: null, onboarding_completed: true }] });
    mocks.createAdminClient.mockReturnValue(database.admin);

    const result = await ensureUserBootstrap(user as never);

    expect(result.profile.display_name).toBe("Existing");
    expect(database.tables.profiles).toHaveLength(1);
    expect(database.counts["profiles.insert"] ?? 0).toBe(0);
  });

  it("handles concurrent bootstrap calls idempotently", async () => {
    const database = makeDatabase();
    mocks.createAdminClient.mockReturnValue(database.admin);

    const results = await Promise.all([ensureUserBootstrap(user as never), ensureUserBootstrap(user as never)]);

    expect(results[0].workspace.id).toBe(results[1].workspace.id);
    expect(database.tables.profiles).toHaveLength(1);
    expect(database.tables.workspaces).toHaveLength(1);
    expect(database.tables.workspace_members).toHaveLength(1);
    expect(database.tables.credit_wallets).toHaveLength(1);
    expect(database.tables.credit_transactions).toHaveLength(1);
  });

  it("returns a profile lookup stage error for a genuine database failure", async () => {
    const database = makeDatabase();
    const profileBuilder = database.admin.from("profiles");
    profileBuilder.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "permission denied for table profiles", details: "permission denied", hint: null } as never,
    });
    database.admin.from.mockImplementationOnce(() => profileBuilder);
    mocks.createAdminClient.mockReturnValue(database.admin);

    const failure = ensureUserBootstrap(user as never);

    await expect(failure).rejects.toBeInstanceOf(BootstrapStageError);
    await expect(failure).rejects.toMatchObject({ code: "PROFILE_LOOKUP_FAILED" });
  });
});
