-- The service-role client is server-only and is used for the idempotent
-- authentication bootstrap. Security hardening removed its default table
-- privileges, so grant only the operations required by that workflow.

grant select, insert, update on public.profiles to service_role;
grant select, insert, update on public.workspaces to service_role;
grant select, insert, update on public.workspace_members to service_role;
grant select, insert, update on public.credit_wallets to service_role;
grant select, insert on public.credit_transactions to service_role;
grant select, insert on public.activity_logs to service_role;
