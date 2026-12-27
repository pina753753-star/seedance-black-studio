-- Local candidate only. Do not apply until route/cron/UI gates are integrated.
begin;
create schema seedance26_recovery;
revoke all on schema seedance26_recovery from public, anon, authenticated;
create table seedance26_recovery.attempts (
  task_id uuid primary key,
  endpoint text not null check (endpoint in ('bytedance/seedance-2.6/text-to-video','bytedance/seedance-2.6/image-to-video','bytedance/seedance-2.6/reference-to-video','bytedance/seedance-2.6-flash/text-to-video','bytedance/seedance-2.6-flash/image-to-video','bytedance/seedance-2.6-flash/reference-to-video')),
  input_hash text not null check (input_hash ~ '^[a-f0-9]{64}$'),
  quote_hash text not null check (quote_hash ~ '^[a-f0-9]{64}$'),
  callback_hash text not null unique check (callback_hash ~ '^[a-f0-9]{64}$'),
  credits integer not null check (credits between 1 and 100000),
  claimed_at timestamptz not null default clock_timestamp(),
  prediction_id text unique check (prediction_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  customer_refunded_at timestamptz,
  reconcile_after timestamptz not null default '-infinity',
  supplier_state text not null default 'unknown' check (supplier_state in ('unknown','rejected'))
);
alter table seedance26_recovery.attempts enable row level security;
revoke all on seedance26_recovery.attempts from public, anon, authenticated, service_role;
create index seedance26_unlinked_expiry_idx on seedance26_recovery.attempts(claimed_at,task_id) where prediction_id is null and customer_refunded_at is null;

-- Committed winner is the only caller allowed to POST. Lost RPC acknowledgement
-- is NOT authorization to submit. The task lock precedes every attempt lock.
create function public.seedance26_claim_submit(p_task_id uuid,p_user_id uuid,p_endpoint text,p_input_hash text,p_quote_hash text,p_callback_hash text,p_credits integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; total bigint; bad boolean; a seedance26_recovery.attempts%rowtype;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or t.user_id is distinct from p_user_id or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash')) then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
 select * into a from seedance26_recovery.attempts where task_id=p_task_id for update;
 if found then return jsonb_build_object('ok',false,'code','already_claimed'); end if;
 if t.status is distinct from 'queued' or t.created_at is null or t.created_at<=clock_timestamp()-interval '2 hours' or t.api_task_id is not null or t.api_provider is distinct from 'openrouter' or t.credit_cost is distinct from p_credits
   or p_endpoint is distinct from (t.model || '/' || replace(t.mode,'_','-'))
   or p_credits is null or p_credits not between 1 and 100000
   or p_input_hash is null or p_input_hash !~ '^[a-f0-9]{64}$' or p_quote_hash is null or p_quote_hash !~ '^[a-f0-9]{64}$' or p_callback_hash is null or p_callback_hash !~ '^[a-f0-9]{64}$' then
   return jsonb_build_object('ok',false,'code','claim_mismatch'); end if;
 select coalesce(sum(-amount),0),coalesce(bool_or(credit_type not in ('subscription','purchased') or credit_type is null or user_id is distinct from p_user_id),false) into total,bad
 from public.credit_transactions where related_task_id=p_task_id and reason='video_generation' and amount<0;
 if bad or total<>p_credits or exists(select 1 from public.credit_transactions where related_task_id=p_task_id and reason='generation_refund') then return jsonb_build_object('ok',false,'code','paid_debit_not_proven'); end if;
 insert into seedance26_recovery.attempts(task_id,endpoint,input_hash,quote_hash,callback_hash,credits) values(p_task_id,p_endpoint,p_input_hash,p_quote_hash,p_callback_hash,p_credits);
 update public.generation_tasks set api_provider='wavespeed',updated_at=now() where id=p_task_id;
 return jsonb_build_object('ok',true,'code','claimed');
end; $$;

-- Server caller must verify direct authenticated response OR signed callback plus
-- independent provider GET and exact input hash before calling this RPC.
create function public.seedance26_link_submit(p_task_id uuid,p_endpoint text,p_input_hash text,p_callback_hash text,p_prediction_id text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; a seedance26_recovery.attempts%rowtype; refunded boolean;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash')) or t.api_provider is distinct from 'wavespeed' then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
 select * into a from seedance26_recovery.attempts where task_id=p_task_id for update;
 if not found or a.endpoint is distinct from p_endpoint or a.input_hash is distinct from p_input_hash or a.callback_hash is distinct from p_callback_hash or p_prediction_id is null or p_prediction_id !~ '^[A-Za-z0-9_-]{1,128}$' then return jsonb_build_object('ok',false,'code','evidence_mismatch'); end if;
 if a.prediction_id is not null and a.prediction_id<>p_prediction_id then return jsonb_build_object('ok',false,'code','prediction_conflict'); end if;
 if t.api_task_id is not null and t.api_task_id<>p_prediction_id then return jsonb_build_object('ok',false,'code','prediction_conflict'); end if;
 if exists(select 1 from public.generation_tasks where api_provider='wavespeed' and api_task_id=p_prediction_id and id<>p_task_id) then return jsonb_build_object('ok',false,'code','prediction_conflict'); end if;
 select exists(select 1 from public.credit_transactions where related_task_id=p_task_id and reason='generation_refund') into refunded;
 -- Never resurrect a terminal/refunded task; late evidence remains separate audit.
 if a.customer_refunded_at is not null or refunded or t.status not in ('queued','processing') then
   update seedance26_recovery.attempts set prediction_id=p_prediction_id,supplier_state='unknown' where task_id=p_task_id;
   return jsonb_build_object('ok',true,'code','audit_only');
 end if;
 update seedance26_recovery.attempts set prediction_id=p_prediction_id where task_id=p_task_id;
 update public.generation_tasks set api_task_id=p_prediction_id,polling_url='https://api.wavespeed.ai/api/v3/predictions/'||p_prediction_id||'/result',status='processing',updated_at=now() where id=p_task_id;
 return jsonb_build_object('ok',true,'code','linked');
exception when unique_violation then return jsonb_build_object('ok',false,'code','prediction_conflict');
end; $$;

-- Only explicit provider rejection (verified by server) allows immediate refund.
-- Otherwise wait 2 hours; no claim that provider refunded the external charge.
create function public.seedance26_refund_unlinked(p_task_id uuid,p_definite_rejection boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; a seedance26_recovery.attempts%rowtype; r jsonb;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash')) or t.api_provider is distinct from 'wavespeed' then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
 select * into a from seedance26_recovery.attempts where task_id=p_task_id for update;
 if not found then return jsonb_build_object('ok',false,'code','attempt_not_found'); end if;
 if a.customer_refunded_at is not null then return jsonb_build_object('ok',true,'code','already_refunded','supplier_state',a.supplier_state); end if;
 if a.prediction_id is not null or t.api_task_id is not null then return jsonb_build_object('ok',false,'code','already_linked'); end if;
 if p_definite_rejection is not true and clock_timestamp()<a.claimed_at+interval '2 hours' then return jsonb_build_object('ok',false,'code','not_due'); end if;
 r:=public.refund_generation_task_atomic(p_task_id,'Seedance 2.6 provider acknowledgement unavailable');
 if coalesce(r->>'code','') not in ('refunded','already_refunded') or r->>'ok' is distinct from 'true' then raise exception 'seedance26_refund_unconfirmed'; end if;
 update seedance26_recovery.attempts set customer_refunded_at=clock_timestamp(),supplier_state=case when p_definite_rejection is true then 'rejected' else 'unknown' end where task_id=p_task_id;
 return jsonb_build_object('ok',true,'code',r->>'code','supplier_state',case when p_definite_rejection is true then 'rejected' else 'unknown' end);
end; $$;

-- Fair bounded lease selector: committed lease rotates a failed item out of the
-- next immediate batch. Row state is rechecked by the separate refund RPC.
create function public.seedance26_due_unlinked(p_limit integer default 20) returns table(task_id uuid)
language sql security definer set search_path='' as $$
 with due as materialized (
   select a.task_id,a.claimed_at from seedance26_recovery.attempts a
    where a.prediction_id is null and a.customer_refunded_at is null
      and a.claimed_at<=clock_timestamp()-interval '2 hours'
      and a.reconcile_after<=clock_timestamp()
    order by a.claimed_at,a.task_id
    limit greatest(1,least(coalesce(p_limit,20),100))
    for update skip locked
 ), leased as (
   update seedance26_recovery.attempts a
      set reconcile_after=clock_timestamp()+interval '10 minutes'
     from due where a.task_id=due.task_id returning a.task_id
 )
 select leased.task_id from leased join due using(task_id) order by due.claimed_at,due.task_id;
$$;

-- Preclaim rows have no attempt; lease separately so failure does not block
-- other stale rows. Selector locks task rows, then lease rows, and commits
-- before the worker calls a separate task-locked refund operation.
create table seedance26_recovery.preclaim_leases (
 task_id uuid primary key references public.generation_tasks(id) on delete cascade,
 retry_after timestamptz not null
);
alter table seedance26_recovery.preclaim_leases enable row level security;
revoke all on seedance26_recovery.preclaim_leases from public,anon,authenticated,service_role;
create function public.seedance26_due_preclaim(p_limit integer default 20) returns table(task_id uuid)
language sql security definer set search_path='' as $$
 with due as materialized (
  select g.id as task_id,g.created_at from public.generation_tasks g
  left join seedance26_recovery.preclaim_leases l on l.task_id=g.id
  where g.model in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash') and g.api_provider='openrouter'
    and g.api_task_id is null and g.status in ('queued','processing')
    and g.created_at<=clock_timestamp()-interval '2 hours'
    and (l.retry_after is null or l.retry_after<=clock_timestamp())
    and not exists(select 1 from seedance26_recovery.attempts a where a.task_id=g.id)
  order by g.created_at,g.id
  limit greatest(1,least(coalesce(p_limit,20),100))
  for update of g skip locked
 ), leased as (
  insert into seedance26_recovery.preclaim_leases(task_id,retry_after)
  select due.task_id,clock_timestamp()+interval '10 minutes' from due
  on conflict(task_id) do update set retry_after=excluded.retry_after
  returning preclaim_leases.task_id
 )
 select leased.task_id from leased join due using(task_id) order by due.created_at,due.task_id;
$$;

-- Recheck stale, still-not-claimed state under the task lock. The queued
-- row may have been paid but was never allowed to POST without claim.
create function public.seedance26_refund_preclaim(p_task_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; r jsonb;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash')) then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
 if t.api_provider is distinct from 'openrouter' or t.api_task_id is not null
   or exists(select 1 from seedance26_recovery.attempts a where a.task_id=p_task_id) then
  return jsonb_build_object('ok',false,'code','already_claimed'); end if;
 if t.status not in ('queued','processing') then return jsonb_build_object('ok',false,'code','already_terminal'); end if;
 if t.created_at is null or t.created_at>clock_timestamp()-interval '2 hours' then return jsonb_build_object('ok',false,'code','not_due'); end if;
 r:=public.refund_generation_task_atomic(p_task_id,'Seedance 2.6 stopped before provider submission');
 if coalesce(r->>'code','') not in ('refunded','already_refunded','no_charge_found') or r->>'ok' is distinct from 'true' then raise exception 'seedance26_preclaim_refund_unconfirmed'; end if;
 return jsonb_build_object('ok',true,'code',r->>'code','supplier_state','not_started');
end; $$;

-- Exact task/token lookup, only after server signature verification. No raw token,
-- user ID, prompt or media URLs returned. Linking rechecks under the task lock.
create function public.seedance26_callback_attempt(p_task_id uuid,p_callback_hash text) returns jsonb
language sql security definer set search_path='' as $$
 select jsonb_build_object('endpoint',a.endpoint,'inputHash',a.input_hash,
    'callbackTokenHash',a.callback_hash,'providerId',a.prediction_id,
    'state','submitting','customerState',case when a.customer_refunded_at is not null or
      g.status not in ('queued','processing') or exists(
        select 1 from public.credit_transactions c where c.related_task_id=g.id and c.reason='generation_refund'
      ) then 'closed' else 'reserved' end)
 from seedance26_recovery.attempts a join public.generation_tasks g on g.id=a.task_id
 where a.task_id=p_task_id and a.callback_hash=p_callback_hash
   and g.model in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash') and g.api_provider='wavespeed';
$$;
revoke all on function public.seedance26_callback_attempt(uuid,text) from public,anon,authenticated;
grant execute on function public.seedance26_callback_attempt(uuid,text) to service_role;

revoke all on function public.seedance26_claim_submit(uuid,uuid,text,text,text,text,integer),public.seedance26_link_submit(uuid,text,text,text,text),public.seedance26_refund_unlinked(uuid,boolean),public.seedance26_due_unlinked(integer),public.seedance26_due_preclaim(integer),public.seedance26_refund_preclaim(uuid) from public,anon,authenticated;
grant execute on function public.seedance26_claim_submit(uuid,uuid,text,text,text,text,integer),public.seedance26_link_submit(uuid,text,text,text,text),public.seedance26_refund_unlinked(uuid,boolean),public.seedance26_due_unlinked(integer),public.seedance26_due_preclaim(integer),public.seedance26_refund_preclaim(uuid) to service_role;
-- Stable browser correlation, no duplicate charge if HTTP response was lost.
-- No change to the old shared reserve RPC (active-generation/cooldown checks
-- remain the source of truth). Closed requests cannot later become tasks.
create table seedance26_recovery.requests(
   user_id uuid not null references public.profiles(id) on delete cascade,
   request_id uuid not null,
   task_id uuid unique references public.generation_tasks(id) on delete set null,
   closed_without_reservation boolean not null default false check(not closed_without_reservation or task_id is null),
   created_at timestamptz not null default clock_timestamp(),
   primary key(user_id,request_id)
);
alter table seedance26_recovery.requests enable row level security;
revoke all on seedance26_recovery.requests from public,anon,authenticated,service_role;

create function public.seedance26_reserve_request(p_user_id uuid,p_request_id uuid,p_mode text,p_prompt text,p_resolution text,p_duration_secs integer,p_aspect_ratio text,p_credit_cost integer,p_model text default 'bytedance/seedance-2.6') returns jsonb
language plpgsql security definer set search_path='' as $$
declare old seedance26_recovery.requests%rowtype; r record;
begin
 if p_user_id is null or p_request_id is null then return jsonb_build_object('rejection_reason','invalid_request_id'); end if;
 if p_model is null or p_model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash') then return jsonb_build_object('rejection_reason','invalid_model'); end if;
 perform pg_advisory_xact_lock(hashtextextended('seedance26-request:'||p_user_id::text||':'||p_request_id::text,0));
 select * into old from seedance26_recovery.requests where user_id=p_user_id and request_id=p_request_id;
 if found then
  return jsonb_build_object('task_id',old.task_id,'rejection_reason',case when old.closed_without_reservation then 'request_closed' else 'request_replayed' end);
 end if;
 select * into r from public.reserve_generation_task(p_user_id,p_mode,p_model,p_prompt,p_resolution,p_duration_secs,p_aspect_ratio,p_credit_cost);
 if r.task_id is null then return jsonb_build_object('rejection_reason',r.rejection_reason,'retry_after_seconds',r.retry_after_seconds); end if;
 insert into seedance26_recovery.requests(user_id,request_id,task_id) values(p_user_id,p_request_id,r.task_id);
 return jsonb_build_object('task_id',r.task_id);
end; $$;

-- Read only the authenticated owner’s exact request or task. Failure/refund
-- is distinguished from unknown acknowledgement; no supplier URL returned.
create function public.seedance26_request_state(p_user_id uuid,p_request_id uuid default null,p_task_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare rid uuid; closed_without_task boolean; t public.generation_tasks%rowtype; charge bigint; creditback bigint;
begin
 if p_user_id is null or (p_request_id is null)=(p_task_id is null) then return jsonb_build_object('state','invalid'); end if;
 if p_request_id is not null then
  select task_id,closed_without_reservation into rid,closed_without_task from seedance26_recovery.requests where user_id=p_user_id and request_id=p_request_id;
  if not found then return jsonb_build_object('state','unknown'); end if;
  if rid is null then return jsonb_build_object('state',case when closed_without_task then 'closed' else 'retired' end); end if;
 else rid:=p_task_id;
 end if;
 select * into t from public.generation_tasks where id=rid and user_id=p_user_id and model in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash');
 if not found then return jsonb_build_object('state','unknown'); end if;
 if t.status in ('queued','processing') then
  if t.api_provider='wavespeed' and t.api_task_id ~ '^[A-Za-z0-9_-]{1,128}$'
    and t.polling_url='https://api.wavespeed.ai/api/v3/predictions/'||t.api_task_id||'/result' then
   return jsonb_build_object('state','linked','taskId',t.id,'jobId',t.api_task_id);
  end if;
  return jsonb_build_object('state','pending','taskId',t.id);
 end if;
 if t.status='completed' and t.api_provider='wavespeed' and t.api_task_id ~ '^[A-Za-z0-9_-]{1,128}$'
   and t.polling_url='https://api.wavespeed.ai/api/v3/predictions/'||t.api_task_id||'/result' then
  -- Reuse existing authenticated seedance-status to retrieve the saved output.
  return jsonb_build_object('state','linked','taskId',t.id,'jobId',t.api_task_id);
 end if;
 if t.status in ('failed','expired','cancelled','canceled') then
   select coalesce(sum(-amount) filter(where reason='video_generation' and amount<0),0),
          coalesce(sum(amount) filter(where reason='generation_refund' and amount>0),0)
    into charge,creditback from public.credit_transactions where related_task_id=t.id and user_id=p_user_id;
   return jsonb_build_object('state','failed','taskId',t.id,'refunded',charge>0 and charge=creditback,'noCharge',charge=0);
 end if;
 return jsonb_build_object('state','pending','taskId',t.id);
end; $$;

-- A user may explicitly close a still-unmapped request. The same lock used by
-- reservation proves exactly one won; an already reserved task is NOT cancelled.
create function public.seedance26_close_unmapped_request(p_user_id uuid,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_user_id is null or p_request_id is null then return jsonb_build_object('state','invalid'); end if;
 perform pg_advisory_xact_lock(hashtextextended('seedance26-request:'||p_user_id::text||':'||p_request_id::text,0));
 insert into seedance26_recovery.requests(user_id,request_id,task_id,closed_without_reservation) values(p_user_id,p_request_id,null,true)
   on conflict(user_id,request_id) do nothing;
 return public.seedance26_request_state(p_user_id,p_request_id,null);
end; $$;
revoke all on function public.seedance26_reserve_request(uuid,uuid,text,text,text,integer,text,integer,text),
 public.seedance26_request_state(uuid,uuid,uuid),public.seedance26_close_unmapped_request(uuid,uuid) from public,anon,authenticated;
grant execute on function public.seedance26_reserve_request(uuid,uuid,text,text,text,integer,text,integer,text),
 public.seedance26_request_state(uuid,uuid,uuid),public.seedance26_close_unmapped_request(uuid,uuid) to service_role;
commit;
