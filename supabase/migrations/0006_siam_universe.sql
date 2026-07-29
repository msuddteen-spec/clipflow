-- Siam Universe adaptation: keep legacy ClipFlow tables and add the
-- Universe -> Season -> Episode hierarchy alongside them.
create table if not exists public.universes (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null, slug text not null, logline text, created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, slug)
);
create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
  universe_id uuid not null references public.universes(id) on delete cascade, season_number integer not null check (season_number > 0),
  title text not null, description text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(universe_id, season_number)
);
create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
  season_id uuid not null references public.seasons(id) on delete cascade, episode_number integer not null check (episode_number > 0),
  title text not null, status text not null default 'draft' check(status in ('draft','storyboard','workbench','review','published','archived')),
  cover_image_path text, music_prompt text, caption text, hashtags text[] not null default '{}', created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(season_id, episode_number)
);
alter table public.projects add column if not exists universe_id uuid references public.universes(id) on delete set null;
alter table public.projects add column if not exists season_id uuid references public.seasons(id) on delete set null;
alter table public.projects add column if not exists episode_id uuid references public.episodes(id) on delete set null;
alter table public.scenes add column if not exists episode_id uuid references public.episodes(id) on delete cascade;
alter table public.scenes add column if not exists reference_image_path text;
alter table public.scenes add column if not exists google_flow_prompt text;
alter table public.scenes add column if not exists thai_voiceover text;
alter table public.scenes add column if not exists english_subtitle text;
alter table public.scenes add column if not exists continuity_note text;
create index if not exists episodes_season_idx on public.episodes(season_id, episode_number);
create index if not exists scenes_episode_idx on public.scenes(episode_id, scene_number);

alter table public.universes enable row level security;
alter table public.seasons enable row level security;
alter table public.episodes enable row level security;
create policy universes_member on public.universes for select to authenticated using (private.is_workspace_member(workspace_id));
create policy universes_editor on public.universes for all to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));
create policy seasons_member on public.seasons for select to authenticated using (private.is_workspace_member(workspace_id));
create policy seasons_editor on public.seasons for all to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));
create policy episodes_member on public.episodes for select to authenticated using (private.is_workspace_member(workspace_id));
create policy episodes_editor on public.episodes for all to authenticated using (private.is_workspace_editor(workspace_id)) with check (private.is_workspace_editor(workspace_id));
grant select, insert, update, delete on public.universes, public.seasons, public.episodes to authenticated;

insert into storage.buckets (id, name, public) values ('siam-assets', 'siam-assets', false) on conflict (id) do nothing;
create policy siam_assets_select on storage.objects for select to authenticated using (bucket_id = 'siam-assets' and private.is_storage_workspace_member(name));
create policy siam_assets_insert on storage.objects for insert to authenticated with check (bucket_id = 'siam-assets' and private.is_storage_workspace_member(name));
create policy siam_assets_update on storage.objects for update to authenticated using (bucket_id = 'siam-assets' and private.is_storage_workspace_member(name)) with check (bucket_id = 'siam-assets' and private.is_storage_workspace_member(name));
