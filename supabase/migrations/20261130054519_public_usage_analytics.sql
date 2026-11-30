-- Anonymous usage events contain no IP, user agent, account ID, or search text.
-- Raw events are private; only role-checked daily aggregates leave the database.
create table public.public_usage_events (
  event_id uuid primary key,
  visitor_id uuid not null,
  occurred_at timestamptz not null default now(),
  occurred_on date not null default (now() at time zone 'Asia/Seoul')::date,
  event_kind text not null check (event_kind in ('page_view','search','result_click','podcast_play','weekly_open','podcast_open','law_compare','assessment_start','assessment_complete','advisor_download')),
  page_path text not null,
  item_id text,
  filter_country text,
  filter_topic text,
  filter_period text,
  result_count integer check (result_count between 0 and 100000)
);
alter table public.public_usage_events enable row level security;
revoke all on public.public_usage_events from public, anon, authenticated;
grant insert on public.public_usage_events to anon, authenticated;
create policy "record current public usage" on public.public_usage_events for insert to anon, authenticated
  with check (occurred_on=(now() at time zone 'Asia/Seoul')::date and occurred_at between now()-interval '1 minute' and now()+interval '1 minute');
create index public_usage_events_day_idx on public.public_usage_events(occurred_on);

create table private.public_usage_daily (
  occurred_on date not null,
  event_kind text not null,
  dimension text not null,
  dimension_key text not null,
  event_count bigint not null default 0,
  visitor_count bigint not null default 0,
  zero_result_count bigint not null default 0,
  primary key (occurred_on,event_kind,dimension,dimension_key)
);
create table private.public_usage_daily_visitors (
  occurred_on date not null,
  event_kind text not null,
  dimension text not null,
  dimension_key text not null,
  visitor_id uuid not null,
  primary key (occurred_on,event_kind,dimension,dimension_key,visitor_id)
);
alter table private.public_usage_daily enable row level security;
alter table private.public_usage_daily_visitors enable row level security;
revoke all on private.public_usage_daily from public, anon, authenticated;
revoke all on private.public_usage_daily_visitors from public, anon, authenticated;

create function private.add_public_usage_dimension(p public.public_usage_events, d text, k text)
returns void language plpgsql security definer set search_path='' as $$
declare first_visit boolean;
begin
  if k is null or k='' then return; end if;
  insert into private.public_usage_daily_visitors values(p.occurred_on,p.event_kind,d,k,p.visitor_id) on conflict do nothing;
  first_visit:=found;
  insert into private.public_usage_daily(occurred_on,event_kind,dimension,dimension_key,event_count,visitor_count,zero_result_count)
    values(p.occurred_on,p.event_kind,d,k,1,case when first_visit then 1 else 0 end,case when p.event_kind='search' and p.result_count=0 then 1 else 0 end)
    on conflict (occurred_on,event_kind,dimension,dimension_key) do update set
      event_count=private.public_usage_daily.event_count+1,
      visitor_count=private.public_usage_daily.visitor_count+excluded.visitor_count,
      zero_result_count=private.public_usage_daily.zero_result_count+excluded.zero_result_count;
end $$;
revoke all on function private.add_public_usage_dimension(public.public_usage_events,text,text) from public,anon,authenticated;

create function private.collect_public_usage()
returns trigger language plpgsql security definer set search_path='' as $$
declare countries text[]; topics text[]; code text; issue text; menu text;
begin
  -- The client supplies only a resource ID. Published metadata is resolved here.
  if new.page_path !~ '^/public(/|$)' or length(new.page_path)>160 or new.page_path ~ '[?#]' then
    raise exception 'invalid public page' using errcode='22023';
  end if;
  if new.item_id is not null and (length(new.item_id)>80 or new.item_id !~ '^[a-zA-Z0-9_-]+$') then
    raise exception 'invalid item' using errcode='22023';
  end if;
  if new.filter_country is not null and (length(new.filter_country)>80 or new.filter_country !~ '^[A-Z,-]+$') then raise exception 'invalid country filter' using errcode='22023'; end if;
  if new.filter_topic is not null and (length(new.filter_topic)>64 or new.filter_topic !~ '^[a-z0-9_-]+$') then raise exception 'invalid topic filter' using errcode='22023'; end if;
  if new.filter_period is not null and (length(new.filter_period)>32 or new.filter_period !~ '^[a-zA-Z0-9가-힣_-]+$') then raise exception 'invalid period filter' using errcode='22023'; end if;
  if new.event_kind='search' and new.result_count is null then raise exception 'result count required' using errcode='22023'; end if;
  menu:=case
    when new.page_path like '/public/weekly%' then 'weekly'
    when new.page_path like '/public/search%' then 'trends'
    when new.page_path like '/public/trends/%' then 'trends'
    when new.page_path like '/public/laws%' then 'laws'
    when new.page_path like '/public/unified-search%' then 'unified_search'
    when new.page_path like '/public/business-readiness%' then 'assessment'
    when new.page_path like '/public/business-advisor-download%' then 'advisor'
    when new.page_path='/public' then 'home'
    else 'other' end;
  perform private.add_public_usage_dimension(new,'all','all');
  perform private.add_public_usage_dimension(new,'menu',menu);
  if new.page_path like '/public/trends/%' and new.item_id is not null then
    select r.jurisdictions,r.topics into countries,topics from public.reports r where r.id::text=new.item_id and r.status='published';
    if found then
      perform private.add_public_usage_dimension(new,'trend',new.item_id);
      foreach code in array coalesce(countries,array[]::text[]) loop perform private.add_public_usage_dimension(new,'trend_country',code); end loop;
      foreach code in array coalesce(topics,array[]::text[]) loop perform private.add_public_usage_dimension(new,'trend_topic',code); end loop;
    end if;
  elsif new.page_path like '/public/laws/%' and new.item_id is not null then
    select li.jurisdiction_code into code from public.law_versions lv join public.legal_instruments li on li.id=lv.legal_instrument_id where replace(lower(li.short_name),' ','-')=lower(new.item_id) and lv.status='published' limit 1;
    if found then perform private.add_public_usage_dimension(new,'law_country',code); end if;
  elsif new.page_path like '/public/weekly%' and new.item_id is not null then
    if new.page_path like '/public/weekly/podcast%' then
      select p.issue_key into issue from public.weekly_podcast_episodes p join public.weekly_issues w on w.issue_key=p.issue_key where p.issue_key=new.item_id and p.status='published' and w.status='published';
      if issue is not null then perform private.add_public_usage_dimension(new,'podcast',issue); end if;
    else
      select w.issue_key into issue from public.written_weekly_issues w where w.issue_key=new.item_id and w.status='published';
      if issue is not null then perform private.add_public_usage_dimension(new,'weekly_issue',issue); end if;
    end if;
  end if;
  if new.event_kind='law_compare' and new.filter_country is not null then
    foreach code in array string_to_array(new.filter_country,',') loop
      if exists(select 1 from public.legal_instruments li where li.jurisdiction_code=code and li.is_published) then
        perform private.add_public_usage_dimension(new,'law_country',code);
      end if;
    end loop;
  end if;
  if new.event_kind='search' then
    perform private.add_public_usage_dimension(new,'search_country',new.filter_country);
    perform private.add_public_usage_dimension(new,'search_topic',new.filter_topic);
    perform private.add_public_usage_dimension(new,'search_period',new.filter_period);
  end if;
  return new;
end $$;
revoke all on function private.collect_public_usage() from public,anon,authenticated;
create trigger collect_public_usage after insert on public.public_usage_events for each row execute function private.collect_public_usage();

create function public.get_public_usage_daily(p_from date,p_to date)
returns table(occurred_on date,event_kind text,dimension text,dimension_key text,event_count bigint,visitor_count bigint,zero_result_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.team_memberships where user_id=auth.uid() and is_active and role in ('admin','editor')) then
    raise exception 'team access required' using errcode='42501';
  end if;
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>365 then raise exception 'invalid date range' using errcode='22023'; end if;
  return query select d.occurred_on,d.event_kind,d.dimension,d.dimension_key,d.event_count,d.visitor_count,d.zero_result_count
    from private.public_usage_daily d where d.occurred_on between p_from and p_to order by d.occurred_on,d.event_kind,d.dimension,d.dimension_key;
end $$;
revoke all on function public.get_public_usage_daily(date,date) from public,anon,authenticated;
grant execute on function public.get_public_usage_daily(date,date) to authenticated;

-- Keep raw, browser-level records for 120 days. Daily totals remain available.
create function private.prune_public_usage_raw()
returns void language plpgsql security definer set search_path='' as $$
begin
  delete from public.public_usage_events where occurred_on < (now() at time zone 'Asia/Seoul')::date-120;
  delete from private.public_usage_daily_visitors where occurred_on < (now() at time zone 'Asia/Seoul')::date-120;
end $$;
revoke all on function private.prune_public_usage_raw() from public,anon,authenticated;
select cron.schedule('public-usage-prune','17 3 * * *','select private.prune_public_usage_raw()');
