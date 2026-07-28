-- Prevent clients from changing ownership fields through direct Data API calls.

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

drop policy if exists products_update_editor on public.products;
create policy products_update_editor on public.products for update to authenticated
using (private.is_workspace_editor(workspace_id))
with check (private.is_workspace_editor(workspace_id));

drop policy if exists projects_update_editor on public.projects;
create policy projects_update_editor on public.projects for update to authenticated
using (private.is_workspace_editor(workspace_id))
with check (private.is_workspace_editor(workspace_id));
