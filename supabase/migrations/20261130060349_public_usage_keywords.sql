-- Search text is reduced to a fixed vocabulary by the app server. The original
-- query is never inserted into this table or returned by the dashboard.
alter table public.public_usage_events add column search_keywords text[] not null default '{}';
alter table public.public_usage_events add constraint public_usage_known_keywords check (
  cardinality(search_keywords) <= 5 and search_keywords <@ array[
    'topic:ai','topic:rights','topic:children','topic:security','topic:sensitive',
    'topic:transfer','topic:enforcement','topic:governance',
    'law:gdpr','law:uk-gdpr','law:appi','law:pipl','law:pdpa','law:ccpa',
    'country:jp','country:cn','country:eu','country:gb','country:us',
    'country:sg','country:fr','country:de','country:kr'
  ]::text[]
);

-- Distinct visitors are counted over the full selected interval, not summed
-- across days. Three separate browsers must search a term before it appears.
create function public.get_public_usage_keywords(p_from date,p_to date)
returns table(keyword_id text,search_count bigint,visitor_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(
    select 1 from public.team_memberships
    where user_id=auth.uid() and is_active and role in ('admin','editor')
  ) then raise exception 'team access required' using errcode='42501'; end if;
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>120 then
    raise exception 'invalid date range' using errcode='22023';
  end if;
  return query
    select keyword.id,count(*)::bigint,count(distinct event.visitor_id)::bigint
    from public.public_usage_events event
    cross join lateral unnest(event.search_keywords) as keyword(id)
    where event.event_kind='search' and event.page_path='/public/unified-search'
      and event.occurred_on between p_from and p_to
    group by keyword.id
    having count(distinct event.visitor_id)>=3
    order by count(*) desc,keyword.id
    limit 30;
end $$;
revoke all on function public.get_public_usage_keywords(date,date) from public,anon,authenticated;
grant execute on function public.get_public_usage_keywords(date,date) to authenticated;
