-- PROPOSAL ONLY. Separate from YouTube and the publication vault.
begin;
create table public.impact_meta_read_credentials (
 provider text primary key check (provider='meta'),
 account_id text not null check (account_id ~ '^[0-9]{5,30}$'),
 instagram_id text not null check (instagram_id ~ '^[0-9]{5,30}$'),
 revision uuid not null,
 envelope text not null check (char_length(envelope) between 20 and 50000 and envelope like 'm1.%'),
 updated_at timestamptz not null default now()
);
alter table public.impact_meta_read_credentials enable row level security;
revoke all on public.impact_meta_read_credentials from public, anon, authenticated;
grant select, insert, update on public.impact_meta_read_credentials to authenticated;
create policy impact_meta_director_select on public.impact_meta_read_credentials for select to authenticated
 using ((select public.editorial_is_authorized()));
create policy impact_meta_director_insert on public.impact_meta_read_credentials for insert to authenticated
 with check ((select public.editorial_is_authorized()));
create policy impact_meta_director_update on public.impact_meta_read_credentials for update to authenticated
 using ((select public.editorial_is_authorized()))
 with check ((select public.editorial_is_authorized()));
commit;
