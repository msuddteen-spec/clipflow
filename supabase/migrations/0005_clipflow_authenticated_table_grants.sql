-- ClipFlow Data API table grants.
-- Table privileges decide whether PostgREST may access a table at all;
-- RLS policies below that boundary still decide which rows are visible.
-- This migration intentionally does not grant anything to PUBLIC or anon.

revoke all on table
  public.profiles,
  public.workspaces,
  public.workspace_members,
  public.products,
  public.product_assets,
  public.projects,
  public.storyboards,
  public.scenes,
  public.generation_jobs,
  public.generated_assets,
  public.credit_wallets,
  public.credit_transactions,
  public.activity_logs
from public, anon;

grant usage on schema public to authenticated;

-- Profile bootstrap is server-only; authenticated users can read and update
-- their own profile, but cannot create profiles directly from the browser.
grant select, update on public.profiles to authenticated;

-- The current app reads workspaces after server bootstrap. Workspace creation
-- and membership changes remain server-only through the service-role client.
grant select on public.workspaces to authenticated;

grant select, insert, update on public.products to authenticated;
grant select, insert, update, delete on public.product_assets to authenticated;
grant select, insert, update on public.projects to authenticated;
grant select, insert, update on public.storyboards to authenticated;
grant select, insert, update on public.scenes to authenticated;
grant select, insert, update on public.generation_jobs to authenticated;
grant select, insert, update on public.generated_assets to authenticated;
grant select on public.credit_wallets to authenticated;

-- workspace_members, credit_transactions, and activity_logs are currently
-- written/read by server-side bootstrap/activity code only.
revoke all on table
  public.workspace_members,
  public.credit_transactions,
  public.activity_logs
from authenticated;

-- No table in the current schema uses identity/serial/sequence-backed IDs;
-- UUID defaults use gen_random_uuid(), so no sequence grant is required.

-- Verification: effective schema/table privileges for the Data API role.
select has_schema_privilege('authenticated', 'public', 'USAGE') as authenticated_public_usage;

select table_name,
  has_table_privilege('authenticated', format('public.%I', table_name), 'SELECT') as can_select,
  has_table_privilege('authenticated', format('public.%I', table_name), 'INSERT') as can_insert,
  has_table_privilege('authenticated', format('public.%I', table_name), 'UPDATE') as can_update,
  has_table_privilege('authenticated', format('public.%I', table_name), 'DELETE') as can_delete
from (values
  ('profiles'), ('workspaces'), ('workspace_members'), ('products'),
  ('product_assets'), ('projects'), ('storyboards'), ('scenes'),
  ('generation_jobs'), ('generated_assets'), ('credit_wallets'),
  ('credit_transactions'), ('activity_logs')
) as clipflow_tables(table_name)
order by table_name;

-- Verification: RLS remains enabled for every ClipFlow public table.
select c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'profiles', 'workspaces', 'workspace_members', 'products',
    'product_assets', 'projects', 'storyboards', 'scenes',
    'generation_jobs', 'generated_assets', 'credit_wallets',
    'credit_transactions', 'activity_logs'
  )
order by c.relname;

-- Verification: no identity/serial sequence columns require grants.
select table_schema, table_name, column_name
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles', 'workspaces', 'workspace_members', 'products',
    'product_assets', 'projects', 'storyboards', 'scenes',
    'generation_jobs', 'generated_assets', 'credit_wallets',
    'credit_transactions', 'activity_logs'
  )
  and (is_identity = 'YES' or column_default like 'nextval(%')
order by table_name, column_name;
