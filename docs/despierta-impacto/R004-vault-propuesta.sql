-- PROPOSAL ONLY. Apply only after isolated database/RLS review and authorization.
-- Never stores plaintext. Separate from Meta publication and existing editorial tables.
begin;
create table public.impact_read_credentials (
 provider text primary key check (provider='youtube'),
 account_id text not null check (account_id ~ '^UC[A-Za-z0-9_-]{22}$'),
 revision uuid not null,
 envelope text not null check (char_length(envelope) between 20 and 50000 and envelope like 'v1.%'),
 updated_at timestamptz not null default now()
);
alter table public.impact_read_credentials enable row level security;
revoke all on public.impact_read_credentials from public, anon, authenticated;
grant select, insert, update on public.impact_read_credentials to authenticated;
create policy impact_director_select on public.impact_read_credentials for select to authenticated
 using ((select public.editorial_is_authorized()));
create policy impact_director_insert on public.impact_read_credentials for insert to authenticated
 with check ((select public.editorial_is_authorized()));
create policy impact_director_update on public.impact_read_credentials for update to authenticated
 using ((select public.editorial_is_authorized()))
 with check ((select public.editorial_is_authorized()));
commit;
-- Rollback after export/revocation review: drop table public.impact_read_credentials;
