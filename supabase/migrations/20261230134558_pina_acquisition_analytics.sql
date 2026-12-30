-- Release candidate. Apply only after Preview/isolated DB checks and explicit approval.
-- Anonymous visits store daily category totals, no raw referrers, IPs or identifiers.
begin;
create schema pina_acquisition_private;
revoke all on schema pina_acquisition_private from public,anon,authenticated,service_role;
grant usage on schema pina_acquisition_private to service_role;
create table pina_acquisition_private.daily_visits (
  day_jst date not null,
  source text not null check(source in ('instagram_paid','facebook_paid','other_paid','instagram','facebook','threads','tiktok','youtube','x','google','other_search','other_referral','direct','unknown')),
  visits bigint not null default 0 check(visits between 0 and 100000),
  primary key(day_jst,source)
);
alter table pina_acquisition_private.daily_visits enable row level security;
revoke all on table pina_acquisition_private.daily_visits from public,anon,authenticated,service_role;
grant select,insert,update on table pina_acquisition_private.daily_visits to service_role;

create function public.pina_record_acquisition_visit(p_source text) returns void
language plpgsql security invoker set search_path='' as $$
begin
  if p_source is null or p_source not in ('instagram_paid','facebook_paid','other_paid','instagram','facebook','threads','tiktok','youtube','x','google','other_search','other_referral','direct','unknown') then
    raise exception 'invalid_source' using errcode='22023';
  end if;
  insert into pina_acquisition_private.daily_visits(day_jst,source,visits)
  values ((now() at time zone 'Asia/Tokyo')::date,p_source,1)
  on conflict(day_jst,source) do update set visits=least(pina_acquisition_private.daily_visits.visits+1,100000)
  where pina_acquisition_private.daily_visits.visits<100000;
end;
$$;
revoke all on function public.pina_record_acquisition_visit(text) from public,anon,authenticated,service_role;
grant execute on function public.pina_record_acquisition_visit(text) to service_role;

-- auth.users is not readable by service_role on the current project. Keep the
-- privileged reader in a non-exposed schema; only its aggregate result is returned.
-- Source is an untrusted analytics label, never an authorization or payment claim.
create function pina_acquisition_private.cohort_summary(p_days integer)
returns table(source text, visits bigint, signups bigint, confirmed bigint, started bigint, completed bigint, buyers bigint)
language sql stable security definer set search_path='' as $$
  with bounds as (
    select ((now() at time zone 'Asia/Tokyo')::date - (p_days-1)) as first_day,
           (now() at time zone 'Asia/Tokyo')::date as last_day
    where p_days in (1,7,30)
  ), categories(source) as (values ('instagram_paid'),('facebook_paid'),('other_paid'),('instagram'),('facebook'),('threads'),('tiktok'),('youtube'),('x'),('google'),('other_search'),('other_referral'),('direct'),('unknown')),
  cohort as (
    select u.id,u.created_at,u.email_confirmed_at,
      case when u.raw_user_meta_data->>'pina_acquisition_source_v1' in (select c.source from categories c)
        then u.raw_user_meta_data->>'pina_acquisition_source_v1' else 'unknown' end as source
    from auth.users u cross join bounds b
    where u.created_at >= (b.first_day::timestamp at time zone 'Asia/Tokyo')
      and u.created_at < ((b.last_day+1)::timestamp at time zone 'Asia/Tokyo')
      and u.created_at <= now()
      and coalesce((select p.role from public.profiles p where p.id=u.id),'') <> 'admin'
  ), cohort_facts as (
    select c.source,c.email_confirmed_at is not null as confirmed,
      (exists(select 1 from public.generation_tasks t where t.user_id=c.id and t.created_at>=c.created_at and t.created_at<=now()
        and ((t.api_task_id is not null and t.api_task_id<>'') or t.status in ('completed','succeeded')) and t.status<>'draft') or exists(select 1 from public.h3_live_jobs j where j.user_id=c.id and j.created_at>=c.created_at and j.created_at<=now() and (j.provider_request_id is not null or j.status='completed'))) as started,
      (exists(select 1 from public.generation_tasks t where t.user_id=c.id and t.created_at>=c.created_at and t.created_at<=now()
        and t.status in ('completed','succeeded')) or exists(select 1 from public.h3_live_jobs j where j.user_id=c.id and j.created_at>=c.created_at and j.created_at<=now() and j.status='completed')) as completed,
      exists(select 1 from public.stripe_payment_ledger l where l.user_id=c.id and l.created_at>=c.created_at and l.created_at<=now()
        and l.amount>0 and l.grant_status='granted' and l.purchase_type in ('subscription','credit_pack')) as buyer
    from cohort c
  ), counts as (
    select f.source,count(*) as signups,count(*) filter(where f.confirmed) as confirmed,
      count(*) filter(where f.started) as started,count(*) filter(where f.completed) as completed,count(*) filter(where f.buyer) as buyers
    from cohort_facts f group by f.source
  ), visit_counts as (
    select d.source,sum(d.visits)::bigint as visits from pina_acquisition_private.daily_visits d cross join bounds b
    where d.day_jst between b.first_day and b.last_day group by d.source
  )
  select c.source,coalesce(v.visits,0),coalesce(n.signups,0),coalesce(n.confirmed,0),coalesce(n.started,0),coalesce(n.completed,0),coalesce(n.buyers,0)
  from categories c cross join bounds b left join counts n on n.source=c.source left join visit_counts v on v.source=c.source;
$$;
revoke all on function pina_acquisition_private.cohort_summary(integer) from public,anon,authenticated,service_role;
grant execute on function pina_acquisition_private.cohort_summary(integer) to service_role;
create function public.pina_acquisition_summary(p_days integer)
returns table(source text, visits bigint, signups bigint, confirmed bigint, started bigint, completed bigint, buyers bigint)
language plpgsql stable security invoker set search_path='' as $$
begin
  if p_days is null or p_days not in (1,7,30) then raise exception 'invalid_period' using errcode='22023'; end if;
  return query select * from pina_acquisition_private.cohort_summary(p_days);
end;
$$;
revoke all on function public.pina_acquisition_summary(integer) from public,anon,authenticated,service_role;
grant execute on function public.pina_acquisition_summary(integer) to service_role;
commit;
