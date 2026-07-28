-- ClipFlow security hardening discovered during the V1.1 integration audit.
-- Keep only the Data API privileges required by the application. RLS remains
-- the workspace boundary; these grants prevent privilege escalation outside it.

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
