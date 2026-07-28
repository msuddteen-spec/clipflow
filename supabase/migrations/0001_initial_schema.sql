-- ClipFlow V1.1 initial schema
-- Run this migration in a Supabase project. All money is stored as integer satang.

create extension if not exists pgcrypto;

create schema if not exists private;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text,
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_type text not null default 'personal' check (workspace_type in ('personal', 'team')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists workspaces_personal_owner_idx
  on public.workspaces(owner_user_id)
  where workspace_type = 'personal';

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create index if not exists workspace_members_user_idx on public.workspace_members(user_id);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  name text not null,
  category text,
  description text,
  selling_points jsonb not null default '[]'::jsonb check (jsonb_typeof(selling_points) = 'array'),
  target_audience text,
  price_satang integer check (price_satang is null or price_satang >= 0),
  tiktok_shop_url text,
  prohibited_claims text,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_workspace_idx on public.products(workspace_id, updated_at desc);

create table if not exists public.product_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  asset_type text not null default 'image' check (asset_type in ('image', 'reference_video')),
  storage_bucket text not null,
  storage_path text not null,
  filename text,
  mime_type text,
  file_size_bytes bigint,
  width integer,
  height integer,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists product_assets_product_idx on public.product_assets(product_id, sort_order);
create unique index if not exists product_assets_primary_idx
  on public.product_assets(product_id)
  where is_primary;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  name text not null,
  mode text not null default 'quick' check (mode in ('quick', 'advanced')),
  status text not null default 'draft' check (status in ('draft', 'analyzing', 'storyboard_ready', 'waiting_approval', 'generating', 'scene_review', 'assembling', 'completed', 'failed', 'archived')),
  content_format text,
  target_duration_seconds integer not null default 18 check (target_duration_seconds > 0),
  scene_count integer not null default 4 check (scene_count between 1 and 12),
  resolution text not null default '720p' check (resolution = '720p'),
  max_retries integer not null default 1 check (max_retries between 0 and 3),
  budget_type text not null default 'free' check (budget_type in ('free', 'fixed', 'custom')),
  budget_limit_satang integer check (budget_limit_satang is null or budget_limit_satang >= 0),
  estimated_cost_min_satang integer not null default 0 check (estimated_cost_min_satang >= 0),
  estimated_cost_max_satang integer not null default 0 check (estimated_cost_max_satang >= 0),
  actual_cost_satang integer not null default 0 check (actual_cost_satang >= 0),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_workspace_idx on public.projects(workspace_id, updated_at desc);
create index if not exists projects_status_idx on public.projects(workspace_id, status);

create table if not exists public.storyboards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'waiting_approval', 'approved', 'archived')),
  hook_text text,
  full_script text,
  estimated_duration_seconds integer check (estimated_duration_seconds is null or estimated_duration_seconds > 0),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, version)
);

create index if not exists storyboards_project_idx on public.storyboards(project_id, version desc);

create table if not exists public.scenes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  storyboard_id uuid not null references public.storyboards(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  scene_number integer not null check (scene_number > 0),
  start_second numeric not null default 0 check (start_second >= 0),
  end_second numeric not null default 0 check (end_second >= start_second),
  scene_type text not null check (scene_type in ('hook', 'problem', 'demo', 'benefit', 'proof', 'cta')),
  status text not null default 'pending_approval' check (status in ('draft', 'pending_approval', 'approved', 'skipped', 'queued', 'processing', 'ready_for_review', 'selected', 'rejected', 'failed')),
  visual_description text,
  voiceover_text text,
  on_screen_text text,
  generation_method text not null default 'storyboard_only' check (generation_method in ('ai_video', 'still_motion', 'storyboard_only')),
  estimated_cost_min_satang integer not null default 0 check (estimated_cost_min_satang >= 0),
  estimated_cost_max_satang integer not null default 0 check (estimated_cost_max_satang >= 0),
  preview_image_path text,
  selected_asset_id uuid,
  raw_image_prompt text,
  raw_video_prompt text,
  retry_count integer not null default 0 check (retry_count >= 0),
  max_retries integer not null default 1 check (max_retries between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (storyboard_id, scene_number)
);

create index if not exists scenes_project_idx on public.scenes(project_id, scene_number);
create index if not exists scenes_storyboard_idx on public.scenes(storyboard_id, scene_number);

create table if not exists public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  scene_id uuid references public.scenes(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  job_type text not null check (job_type in ('storyboard', 'video', 'audio', 'final_assembly')),
  status text not null default 'queued' check (status in ('queued', 'processing', 'succeeded', 'failed', 'cancelled')),
  progress integer not null default 0 check (progress between 0 and 100),
  attempt_number integer not null default 1 check (attempt_number > 0),
  max_attempts integer not null default 1 check (max_attempts > 0),
  idempotency_key text not null,
  provider text,
  provider_job_id text,
  estimated_cost_satang integer not null default 0 check (estimated_cost_satang >= 0),
  actual_cost_satang integer not null default 0 check (actual_cost_satang >= 0),
  error_code text,
  error_message text,
  request_payload jsonb not null default '{}'::jsonb,
  response_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (workspace_id, idempotency_key)
);

create index if not exists generation_jobs_project_idx on public.generation_jobs(project_id, created_at desc);

create table if not exists public.generated_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  scene_id uuid references public.scenes(id) on delete cascade,
  generation_job_id uuid references public.generation_jobs(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  asset_type text not null check (asset_type in ('storyboard_image', 'scene_video', 'scene_audio', 'final_video', 'clean_video', 'cover_image')),
  status text not null default 'candidate' check (status in ('candidate', 'selected', 'rejected')),
  storage_bucket text not null,
  storage_path text not null,
  mime_type text,
  file_size_bytes bigint,
  width integer,
  height integer,
  resolution text,
  duration_seconds numeric,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists generated_assets_project_idx on public.generated_assets(project_id, created_at desc);
create index if not exists generated_assets_scene_idx on public.generated_assets(scene_id, created_at desc);

alter table public.scenes
  drop constraint if exists scenes_selected_asset_id_fkey;
alter table public.scenes
  add constraint scenes_selected_asset_id_fkey
  foreign key (selected_asset_id) references public.generated_assets(id) on delete set null;

create table if not exists public.credit_wallets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  balance_satang integer not null default 0 check (balance_satang >= 0),
  free_scene_credits integer not null default 1 check (free_scene_credits >= 0),
  reserved_satang integer not null default 0 check (reserved_satang >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  wallet_id uuid not null references public.credit_wallets(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  generation_job_id uuid references public.generation_jobs(id) on delete set null,
  transaction_type text not null check (transaction_type in ('welcome_credit', 'purchase', 'reservation', 'usage', 'refund', 'adjustment')),
  amount_satang integer not null,
  balance_after_satang integer not null check (balance_after_satang >= 0),
  idempotency_key text not null,
  description text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (workspace_id, idempotency_key)
);

create index if not exists credit_transactions_wallet_idx on public.credit_transactions(wallet_id, created_at desc);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  project_id uuid references public.projects(id) on delete cascade,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_workspace_idx on public.activity_logs(workspace_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists workspaces_set_updated_at on public.workspaces;
create trigger workspaces_set_updated_at before update on public.workspaces for each row execute function public.set_updated_at();
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products for each row execute function public.set_updated_at();
drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at before update on public.projects for each row execute function public.set_updated_at();
drop trigger if exists storyboards_set_updated_at on public.storyboards;
create trigger storyboards_set_updated_at before update on public.storyboards for each row execute function public.set_updated_at();
drop trigger if exists scenes_set_updated_at on public.scenes;
create trigger scenes_set_updated_at before update on public.scenes for each row execute function public.set_updated_at();
drop trigger if exists credit_wallets_set_updated_at on public.credit_wallets;
create trigger credit_wallets_set_updated_at before update on public.credit_wallets for each row execute function public.set_updated_at();

create or replace function private.prevent_created_by_change()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'OWNERSHIP_IMMUTABLE';
  end if;
  return new;
end;
$$;

create or replace function private.prevent_workspace_owner_change()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.owner_user_id is distinct from old.owner_user_id then
    raise exception 'OWNERSHIP_IMMUTABLE';
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_created_by_change() from public, anon, authenticated;
revoke all on function private.prevent_workspace_owner_change() from public, anon, authenticated;

drop trigger if exists products_prevent_created_by_change on public.products;
create trigger products_prevent_created_by_change before update on public.products for each row execute function private.prevent_created_by_change();
drop trigger if exists product_assets_prevent_created_by_change on public.product_assets;
create trigger product_assets_prevent_created_by_change before update on public.product_assets for each row execute function private.prevent_created_by_change();
drop trigger if exists projects_prevent_created_by_change on public.projects;
create trigger projects_prevent_created_by_change before update on public.projects for each row execute function private.prevent_created_by_change();
drop trigger if exists storyboards_prevent_created_by_change on public.storyboards;
create trigger storyboards_prevent_created_by_change before update on public.storyboards for each row execute function private.prevent_created_by_change();
drop trigger if exists generation_jobs_prevent_created_by_change on public.generation_jobs;
create trigger generation_jobs_prevent_created_by_change before update on public.generation_jobs for each row execute function private.prevent_created_by_change();
drop trigger if exists generated_assets_prevent_created_by_change on public.generated_assets;
create trigger generated_assets_prevent_created_by_change before update on public.generated_assets for each row execute function private.prevent_created_by_change();
drop trigger if exists workspaces_prevent_owner_change on public.workspaces;
create trigger workspaces_prevent_owner_change before update on public.workspaces for each row execute function private.prevent_workspace_owner_change();

-- Security-definer helpers are intentionally outside the API-exposed public schema.
create or replace function private.is_workspace_member(workspace_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspace_uuid
      and wm.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_workspace_editor(workspace_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspace_uuid
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner', 'admin', 'editor')
  );
$$;

create or replace function private.is_workspace_owner(workspace_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspace_uuid
      and wm.user_id = (select auth.uid())
      and wm.role = 'owner'
  );
$$;

create or replace function private.is_storage_workspace_member(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  workspace_text text;
begin
  workspace_text := split_part(object_name, '/', 1);
  if workspace_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$' then
    return false;
  end if;
  return private.is_workspace_member(workspace_text::uuid);
end;
$$;

grant usage on schema private to authenticated;
revoke all on function private.is_workspace_member(uuid) from public, anon;
revoke all on function private.is_workspace_editor(uuid) from public, anon;
revoke all on function private.is_workspace_owner(uuid) from public, anon;
revoke all on function private.is_storage_workspace_member(text) from public, anon;
grant execute on function private.is_workspace_member(uuid) to authenticated;
grant execute on function private.is_workspace_editor(uuid) to authenticated;
grant execute on function private.is_workspace_owner(uuid) to authenticated;
grant execute on function private.is_storage_workspace_member(text) to authenticated;
revoke all on schema private from anon;
revoke all on schema private from public;

-- The wallet mutations are implemented in the private schema so no
-- SECURITY DEFINER function is exposed through the public Data API. The
-- public invoker wrappers below are the only client-callable entry points.
create or replace function private.reserve_free_scene_credit_impl(
  p_workspace_id uuid,
  p_project_id uuid,
  p_idempotency_key text
)
returns table (wallet_id uuid, remaining_credits integer, already_reserved boolean)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  wallet_row public.credit_wallets%rowtype;
  existing_tx public.credit_transactions%rowtype;
begin
  if not private.is_workspace_editor(p_workspace_id) then
    raise exception 'FORBIDDEN';
  end if;

  select * into existing_tx
  from public.credit_transactions
  where workspace_id = p_workspace_id
    and idempotency_key = p_idempotency_key;

  if existing_tx.id is not null then
    select cw.id, cw.free_scene_credits into wallet_id, remaining_credits
    from public.credit_wallets cw
    where cw.workspace_id = p_workspace_id;
    already_reserved := true;
    return next;
    return;
  end if;

  update public.credit_wallets
  set free_scene_credits = free_scene_credits - 1,
      updated_at = now()
  where workspace_id = p_workspace_id
    and free_scene_credits > 0
  returning * into wallet_row;

  if wallet_row.id is null then
    raise exception 'INSUFFICIENT_CREDIT';
  end if;

  insert into public.credit_transactions (
    workspace_id, wallet_id, project_id, transaction_type,
    amount_satang, balance_after_satang, idempotency_key,
    description, metadata
  ) values (
    p_workspace_id, wallet_row.id, p_project_id, 'reservation',
    0, wallet_row.balance_satang, p_idempotency_key,
    'สำรองเครดิตทดลองสำหรับ Scene',
    jsonb_build_object('free_scene_reserved', true, 'state', 'reserved')
  );

  wallet_id := wallet_row.id;
  remaining_credits := wallet_row.free_scene_credits;
  already_reserved := false;
  return next;
end;
$$;

create or replace function private.release_free_scene_credit_impl(p_idempotency_key text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  tx public.credit_transactions%rowtype;
begin
  select * into tx
  from public.credit_transactions
  where idempotency_key = p_idempotency_key
    and workspace_id in (select wm.workspace_id from public.workspace_members wm where wm.user_id = (select auth.uid()));

  if tx.id is null or coalesce(tx.metadata->>'state', '') <> 'reserved' then
    return false;
  end if;

  update public.credit_wallets
  set free_scene_credits = free_scene_credits + 1,
      updated_at = now()
  where id = tx.wallet_id;

  update public.credit_transactions
  set metadata = tx.metadata || jsonb_build_object('state', 'released')
  where id = tx.id;
  return true;
end;
$$;

create or replace function private.consume_free_scene_credit_impl(p_idempotency_key text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  tx public.credit_transactions%rowtype;
begin
  select * into tx
  from public.credit_transactions
  where idempotency_key = p_idempotency_key
    and workspace_id in (select wm.workspace_id from public.workspace_members wm where wm.user_id = (select auth.uid()));

  if tx.id is null or coalesce(tx.metadata->>'state', '') <> 'reserved' then
    return false;
  end if;

  update public.credit_transactions
  set transaction_type = 'usage',
      metadata = tx.metadata || jsonb_build_object('state', 'consumed')
  where id = tx.id;
  return true;
end;
$$;

revoke all on function private.reserve_free_scene_credit_impl(uuid, uuid, text) from public, anon;
revoke all on function private.release_free_scene_credit_impl(text) from public, anon;
revoke all on function private.consume_free_scene_credit_impl(text) from public, anon;
grant execute on function private.reserve_free_scene_credit_impl(uuid, uuid, text) to authenticated;
grant execute on function private.release_free_scene_credit_impl(text) to authenticated;
grant execute on function private.consume_free_scene_credit_impl(text) to authenticated;

create or replace function public.reserve_free_scene_credit(
  p_workspace_id uuid,
  p_project_id uuid,
  p_idempotency_key text
)
returns table (wallet_id uuid, remaining_credits integer, already_reserved boolean)
language sql
security invoker
set search_path = public, pg_catalog
as $$
  select * from private.reserve_free_scene_credit_impl(p_workspace_id, p_project_id, p_idempotency_key);
$$;

create or replace function public.release_free_scene_credit(p_idempotency_key text)
returns boolean
language sql
security invoker
set search_path = public, pg_catalog
as $$
  select private.release_free_scene_credit_impl(p_idempotency_key);
$$;

create or replace function public.consume_free_scene_credit(p_idempotency_key text)
returns boolean
language sql
security invoker
set search_path = public, pg_catalog
as $$
  select private.consume_free_scene_credit_impl(p_idempotency_key);
$$;

revoke all on function public.reserve_free_scene_credit(uuid, uuid, text) from public, anon;
revoke all on function public.release_free_scene_credit(text) from public, anon;
revoke all on function public.consume_free_scene_credit(text) from public, anon;
grant execute on function public.reserve_free_scene_credit(uuid, uuid, text) to authenticated;
grant execute on function public.release_free_scene_credit(text) to authenticated;
grant execute on function public.consume_free_scene_credit(text) to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.products enable row level security;
alter table public.product_assets enable row level security;
alter table public.projects enable row level security;
alter table public.storyboards enable row level security;
alter table public.scenes enable row level security;
alter table public.generation_jobs enable row level security;
alter table public.generated_assets enable row level security;
alter table public.credit_wallets enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.activity_logs enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists workspaces_select_member on public.workspaces;
create policy workspaces_select_member on public.workspaces for select to authenticated using (private.is_workspace_member(id));
drop policy if exists workspaces_update_owner on public.workspaces;
create policy workspaces_update_owner on public.workspaces for update to authenticated using (private.is_workspace_owner(id)) with check (private.is_workspace_owner(id));

drop policy if exists workspace_members_select_member on public.workspace_members;
create policy workspace_members_select_member on public.workspace_members for select to authenticated using (private.is_workspace_member(workspace_id));

drop policy if exists products_select_member on public.products;
create policy products_select_member on public.products for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists products_insert_editor on public.products;
create policy products_insert_editor on public.products for insert to authenticated with check (private.is_workspace_editor(workspace_id) and created_by = (select auth.uid()));
drop policy if exists products_update_editor on public.products;
create policy products_update_editor on public.products for update to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));

drop policy if exists product_assets_select_member on public.product_assets;
create policy product_assets_select_member on public.product_assets for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists product_assets_insert_editor on public.product_assets;
create policy product_assets_insert_editor on public.product_assets for insert to authenticated with check (private.is_workspace_editor(workspace_id) and created_by = (select auth.uid()));
drop policy if exists product_assets_update_editor on public.product_assets;
create policy product_assets_update_editor on public.product_assets for update to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));
drop policy if exists product_assets_delete_editor on public.product_assets;
create policy product_assets_delete_editor on public.product_assets for delete to authenticated using (private.is_workspace_editor(workspace_id));

drop policy if exists projects_select_member on public.projects;
create policy projects_select_member on public.projects for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists projects_insert_editor on public.projects;
create policy projects_insert_editor on public.projects for insert to authenticated with check (private.is_workspace_editor(workspace_id) and created_by = (select auth.uid()));
drop policy if exists projects_update_editor on public.projects;
create policy projects_update_editor on public.projects for update to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));

drop policy if exists storyboards_select_member on public.storyboards;
create policy storyboards_select_member on public.storyboards for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists storyboards_insert_editor on public.storyboards;
create policy storyboards_insert_editor on public.storyboards for insert to authenticated with check (private.is_workspace_editor(workspace_id) and created_by = (select auth.uid()));
drop policy if exists storyboards_update_editor on public.storyboards;
create policy storyboards_update_editor on public.storyboards for update to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));

drop policy if exists scenes_select_member on public.scenes;
create policy scenes_select_member on public.scenes for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists scenes_insert_editor on public.scenes;
create policy scenes_insert_editor on public.scenes for insert to authenticated with check (private.is_workspace_editor(workspace_id));
drop policy if exists scenes_update_editor on public.scenes;
create policy scenes_update_editor on public.scenes for update to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));

drop policy if exists generation_jobs_select_member on public.generation_jobs;
create policy generation_jobs_select_member on public.generation_jobs for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists generation_jobs_insert_editor on public.generation_jobs;
create policy generation_jobs_insert_editor on public.generation_jobs for insert to authenticated with check (private.is_workspace_editor(workspace_id) and created_by = (select auth.uid()));
drop policy if exists generation_jobs_update_editor on public.generation_jobs;
create policy generation_jobs_update_editor on public.generation_jobs for update to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));

drop policy if exists generated_assets_select_member on public.generated_assets;
create policy generated_assets_select_member on public.generated_assets for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists generated_assets_insert_editor on public.generated_assets;
create policy generated_assets_insert_editor on public.generated_assets for insert to authenticated with check (private.is_workspace_editor(workspace_id) and created_by = (select auth.uid()));
drop policy if exists generated_assets_update_editor on public.generated_assets;
create policy generated_assets_update_editor on public.generated_assets for update to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));

drop policy if exists credit_wallets_select_member on public.credit_wallets;
create policy credit_wallets_select_member on public.credit_wallets for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists credit_transactions_select_member on public.credit_transactions;
create policy credit_transactions_select_member on public.credit_transactions for select to authenticated using (private.is_workspace_member(workspace_id));

drop policy if exists activity_logs_select_member on public.activity_logs;
create policy activity_logs_select_member on public.activity_logs for select to authenticated using (private.is_workspace_member(workspace_id));

-- Supabase projects created after the Data API exposure change need explicit grants.
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.workspaces to authenticated;
grant select on public.workspace_members to authenticated;
grant select, insert, update on public.products to authenticated;
grant select, insert, update, delete on public.product_assets to authenticated;
grant select, insert, update on public.projects to authenticated;
grant select, insert, update on public.storyboards to authenticated;
grant select, insert, update on public.scenes to authenticated;
grant select, insert, update on public.generation_jobs to authenticated;
grant select, insert, update on public.generated_assets to authenticated;
grant select on public.credit_wallets to authenticated;
grant select on public.credit_transactions to authenticated;
grant select on public.activity_logs to authenticated;

insert into storage.buckets (id, name, public)
values
  ('product-assets', 'product-assets', false),
  ('storyboard-assets', 'storyboard-assets', false),
  ('generated-assets', 'generated-assets', false)
on conflict (id) do update set public = excluded.public;

drop policy if exists storage_product_assets_select on storage.objects;
create policy storage_product_assets_select on storage.objects for select to authenticated
using (bucket_id = 'product-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_product_assets_insert on storage.objects;
create policy storage_product_assets_insert on storage.objects for insert to authenticated
with check (bucket_id = 'product-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_product_assets_update on storage.objects;
create policy storage_product_assets_update on storage.objects for update to authenticated
using (bucket_id = 'product-assets' and private.is_storage_workspace_member(name))
with check (bucket_id = 'product-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_product_assets_delete on storage.objects;
create policy storage_product_assets_delete on storage.objects for delete to authenticated
using (bucket_id = 'product-assets' and private.is_storage_workspace_member(name));

drop policy if exists storage_storyboard_assets_select on storage.objects;
create policy storage_storyboard_assets_select on storage.objects for select to authenticated
using (bucket_id = 'storyboard-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_storyboard_assets_insert on storage.objects;
create policy storage_storyboard_assets_insert on storage.objects for insert to authenticated
with check (bucket_id = 'storyboard-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_storyboard_assets_update on storage.objects;
create policy storage_storyboard_assets_update on storage.objects for update to authenticated
using (bucket_id = 'storyboard-assets' and private.is_storage_workspace_member(name))
with check (bucket_id = 'storyboard-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_storyboard_assets_delete on storage.objects;
create policy storage_storyboard_assets_delete on storage.objects for delete to authenticated
using (bucket_id = 'storyboard-assets' and private.is_storage_workspace_member(name));

drop policy if exists storage_generated_assets_select on storage.objects;
create policy storage_generated_assets_select on storage.objects for select to authenticated
using (bucket_id = 'generated-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_generated_assets_insert on storage.objects;
create policy storage_generated_assets_insert on storage.objects for insert to authenticated
with check (bucket_id = 'generated-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_generated_assets_update on storage.objects;
create policy storage_generated_assets_update on storage.objects for update to authenticated
using (bucket_id = 'generated-assets' and private.is_storage_workspace_member(name))
with check (bucket_id = 'generated-assets' and private.is_storage_workspace_member(name));
drop policy if exists storage_generated_assets_delete on storage.objects;
create policy storage_generated_assets_delete on storage.objects for delete to authenticated
using (bucket_id = 'generated-assets' and private.is_storage_workspace_member(name));

-- Remove default table privileges that are not needed by the ClipFlow Data API.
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
from anon;

revoke references, trigger, truncate on table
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
from authenticated;

revoke all on table storage.objects from anon;
revoke references, trigger, truncate on table storage.objects from authenticated;
grant select, insert, update, delete on table storage.objects to authenticated;

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;
