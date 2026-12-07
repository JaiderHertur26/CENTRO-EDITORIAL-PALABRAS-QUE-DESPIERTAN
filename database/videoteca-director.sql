-- Director-only access to existing shared videoteca table.
grant select on public.daily_reflection_videos to authenticated;
grant insert (reflection_date,title,bible_reference,liturgical_day,reflection,status,updated_by) on public.daily_reflection_videos to authenticated;
grant update (youtube_id,status,published_at,updated_at,updated_by) on public.daily_reflection_videos to authenticated;
create policy video_director_read on public.daily_reflection_videos for select to authenticated using ((select public.editorial_is_authorized()));
create policy video_director_insert on public.daily_reflection_videos for insert to authenticated with check ((select public.editorial_is_authorized()) and updated_by=(select auth.uid()) and status='draft' and youtube_id is null and published_at is null and reflection_date <= (now() at time zone 'America/Bogota')::date);
create policy video_director_update on public.daily_reflection_videos for update to authenticated using ((select public.editorial_is_authorized())) with check ((select public.editorial_is_authorized()) and updated_by=(select auth.uid()) and reflection_date <= (now() at time zone 'America/Bogota')::date and (status <> 'published' or (published_at is not null and published_at <= now() and youtube_id is not null)));
