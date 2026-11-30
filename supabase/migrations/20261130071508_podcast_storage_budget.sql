-- The project is on Supabase Free (1 GB Storage). The previous application
-- guard stopped at 200 MiB, although each file is still capped at 50 MiB.
-- Count every bucket and leave at least 100 MB below the included quota.
create or replace function public.podcast_cloud_storage_allowed(p_size bigint)
returns boolean
language sql
security invoker
set search_path = public, pg_temp
as $$
  select coalesce(auth.role(), '') = 'service_role'
    and p_size between 1 and 52428800
    and not exists (
      select 1 from storage.objects where metadata->>'size' is null
    )
    and coalesce((select sum((metadata->>'size')::bigint) from storage.objects), 0)
        + p_size <= 900000000;
$$;

revoke all on function public.podcast_cloud_storage_allowed(bigint) from public, anon, authenticated;
grant execute on function public.podcast_cloud_storage_allowed(bigint) to service_role;
