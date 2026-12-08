-- PROPOSAL ONLY. Install after isolated tests and live review.
-- No credentials, no automatic expiry; crash recovery requires human reconciliation.
begin;
create table public.impact_operation_locks (
 provider text primary key check (provider in ('youtube','meta')),
 lock_id uuid not null unique,
 created_at timestamptz not null default now()
);
alter table public.impact_operation_locks enable row level security;
revoke all on public.impact_operation_locks from public, anon, authenticated;
grant select, insert, delete on public.impact_operation_locks to authenticated;
create policy impact_lock_select on public.impact_operation_locks for select to authenticated
 using ((select public.editorial_is_authorized()));
create policy impact_lock_insert on public.impact_operation_locks for insert to authenticated
 with check ((select public.editorial_is_authorized()));
create policy impact_lock_delete on public.impact_operation_locks for delete to authenticated
 using ((select public.editorial_is_authorized()));
commit;
