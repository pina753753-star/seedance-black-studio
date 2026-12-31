begin;
-- Add one strict paid-only model to the existing durable WaveSpeed recovery.
-- Do not change the original migrations, existing tasks, ACLs, or refund logic.
-- ALTER drops/re-adds only the reviewed exact endpoint allowlist constraint.
alter table seedance26_recovery.attempts drop constraint attempts_endpoint_check;
alter table seedance26_recovery.attempts add constraint attempts_endpoint_check check (endpoint in ('bytedance/seedance-2.6/text-to-video','bytedance/seedance-2.6/image-to-video','bytedance/seedance-2.6/reference-to-video','bytedance/seedance-2.6-flash/text-to-video','bytedance/seedance-2.6-flash/image-to-video','bytedance/seedance-2.6-flash/reference-to-video','alibaba/happywan/text-to-video','alibaba/happywan/image-to-video','alibaba/happywan/reference-to-video'));

create or replace function public.deduct_seedance26_paid_generation_credits_atomic(
  p_task_id uuid, p_user_id uuid, p_credit_cost integer
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_task public.generation_tasks%rowtype;
  v_balance public.credit_balances%rowtype;
  v_profile public.profiles%rowtype;
  v_purchase_error text;
  v_sub integer := 0;
  v_purchase integer := 0;
  v_debit_sub integer := 0;
  v_debit_purchase integer := 0;
  v_charge_rows integer;
  v_prior_free bigint;
  v_prior_sub bigint;
  v_prior_purchase bigint;
begin
  if p_credit_cost is null or p_credit_cost <= 0 or p_credit_cost > 100000 then
    return jsonb_build_object('ok', false, 'code', 'invalid_credit_cost');
  end if;

  select * into v_task from public.generation_tasks where id = p_task_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'task_not_found');
  end if;
  if v_task.user_id is distinct from p_user_id then
    return jsonb_build_object('ok', false, 'code', 'task_owner_mismatch');
  end if;
  if (v_task.model is null or v_task.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan'))
     or v_task.mode not in ('text_to_video', 'image_to_video', 'reference_to_video')
     or (v_task.resolution is null or (v_task.model='bytedance/seedance-2.6' and v_task.resolution not in ('720p','1080p','4k')) or (v_task.model='bytedance/seedance-2.6-flash' and v_task.resolution not in ('480p','720p','1080p')))
     or (v_task.model='alibaba/happywan' and (v_task.mode is null or v_task.resolution is null or v_task.resolution not in ('480p','720p','1080p') or v_task.duration_seconds is null or v_task.duration_seconds not between 2 and 45))
     or v_task.status is distinct from 'queued'
     or v_task.api_task_id is not null
     or v_task.api_provider is distinct from 'openrouter' then
    return jsonb_build_object('ok', false, 'code', 'task_not_chargeable');
  end if;
  if v_task.credit_cost is distinct from p_credit_cost then
    return jsonb_build_object('ok', false, 'code', 'credit_cost_mismatch');
  end if;

  -- Same ordering as the current Standard path: task, payment ledger,
  -- then credit_balances. Use the existing checks for purchased spillover.
  v_purchase_error := public.check_purchase_credit_access_locked(p_user_id);
  select * into v_balance from public.credit_balances where user_id = p_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'balance_not_found');
  end if;

  select count(*),
    coalesce(sum(abs(amount)) filter (where credit_type = 'free'), 0),
    coalesce(sum(abs(amount)) filter (where credit_type = 'subscription'), 0),
    coalesce(sum(abs(amount)) filter (where credit_type = 'purchased'), 0)
    into v_charge_rows, v_prior_free, v_prior_sub, v_prior_purchase
    from public.credit_transactions
   where user_id = p_user_id and related_task_id = p_task_id
     and reason = 'video_generation' and amount < 0;

  if v_charge_rows > 0 then
    if v_prior_free <> 0 or v_prior_sub + v_prior_purchase <> p_credit_cost
       or v_charge_rows <> (case when v_prior_sub > 0 then 1 else 0 end)
                       + (case when v_prior_purchase > 0 then 1 else 0 end) then
      raise exception 'seedance26_charge_state_inconsistent' using errcode = 'data_exception';
    end if;
    return jsonb_build_object('ok', true, 'code', 'already_deducted', 'deducted', p_credit_cost,
      'new_balance', coalesce(v_balance.subscription_credits, 0) + coalesce(v_balance.purchased_credits, 0),
      'from_subscription', v_prior_sub, 'from_purchased', v_prior_purchase, 'from_free', 0);
  end if;

  select * into v_profile from public.profiles where id = p_user_id;
  if not found or coalesce(v_profile.account_status, 'active') <> 'active' then
    return jsonb_build_object('ok', false, 'code', 'account_restricted');
  end if;
  if v_balance.subscription_expires_at > now()
     and lower(btrim(coalesce(v_profile.plan, ''))) in ('standard','premium','ultimate','team','scale') then
    v_sub := greatest(coalesce(v_balance.subscription_credits, 0), 0);
  elsif v_task.resolution in ('1080p','4k') then
    return jsonb_build_object('ok', false, 'code', 'resolution_subscription_required');
  end if;
  if v_purchase_error is null and v_balance.purchased_expires_at > now() then
    v_purchase := greatest(coalesce(v_balance.purchased_credits, 0), 0);
  end if;

  if v_sub + v_purchase < p_credit_cost then
    return jsonb_build_object('ok', false,
      'code', case when v_purchase_error = 'payment_risk_hold' then v_purchase_error else 'insufficient_credits' end,
      'balance', v_sub + v_purchase, 'required', p_credit_cost);
  end if;
  v_debit_sub := least(v_sub, p_credit_cost);
  v_debit_purchase := p_credit_cost - v_debit_sub;

  -- Never write free_credits. Only debit valid paid pools and reuse standard
  -- ledger reason/types so existing task rechecks and refunds stay idempotent.
  update public.credit_balances
     set subscription_credits = subscription_credits - v_debit_sub,
         purchased_credits = purchased_credits - v_debit_purchase,
         updated_at = now()
   where user_id = p_user_id;

  if v_debit_sub > 0 then
    insert into public.credit_transactions (user_id, amount, credit_type, reason, related_task_id)
    values (p_user_id, -v_debit_sub, 'subscription', 'video_generation', p_task_id);
  end if;
  if v_debit_purchase > 0 then
    insert into public.credit_transactions (user_id, amount, credit_type, reason, related_task_id)
    values (p_user_id, -v_debit_purchase, 'purchased', 'video_generation', p_task_id);
  end if;

  return jsonb_build_object('ok', true, 'code', 'deducted', 'deducted', p_credit_cost,
    'new_balance', v_sub + v_purchase - p_credit_cost,
    'from_subscription', v_debit_sub, 'from_purchased', v_debit_purchase, 'from_free', 0);
end;
$function$;

create or replace function public.seedance26_claim_submit(p_task_id uuid,p_user_id uuid,p_endpoint text,p_input_hash text,p_quote_hash text,p_callback_hash text,p_credits integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; total bigint; bad boolean; a seedance26_recovery.attempts%rowtype;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or t.user_id is distinct from p_user_id or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan')) then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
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

create or replace function public.seedance26_link_submit(p_task_id uuid,p_endpoint text,p_input_hash text,p_callback_hash text,p_prediction_id text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; a seedance26_recovery.attempts%rowtype; refunded boolean;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan')) or t.api_provider is distinct from 'wavespeed' then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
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

create or replace function public.seedance26_refund_unlinked(p_task_id uuid,p_definite_rejection boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; a seedance26_recovery.attempts%rowtype; r jsonb;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan')) or t.api_provider is distinct from 'wavespeed' then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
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

create or replace function public.seedance26_due_preclaim(p_limit integer default 20) returns table(task_id uuid)
language sql security definer set search_path='' as $$
 with due as materialized (
  select g.id as task_id,g.created_at from public.generation_tasks g
  left join seedance26_recovery.preclaim_leases l on l.task_id=g.id
  where g.model in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan') and g.api_provider='openrouter'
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

create or replace function public.seedance26_refund_preclaim(p_task_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; r jsonb;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan')) then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
 if t.api_provider is distinct from 'openrouter' or t.api_task_id is not null
   or exists(select 1 from seedance26_recovery.attempts a where a.task_id=p_task_id) then
  return jsonb_build_object('ok',false,'code','already_claimed'); end if;
 if t.status not in ('queued','processing') then return jsonb_build_object('ok',false,'code','already_terminal'); end if;
 if t.created_at is null or t.created_at>clock_timestamp()-interval '2 hours' then return jsonb_build_object('ok',false,'code','not_due'); end if;
 r:=public.refund_generation_task_atomic(p_task_id,'Seedance 2.6 stopped before provider submission');
 if coalesce(r->>'code','') not in ('refunded','already_refunded','no_charge_found') or r->>'ok' is distinct from 'true' then raise exception 'seedance26_preclaim_refund_unconfirmed'; end if;
 return jsonb_build_object('ok',true,'code',r->>'code','supplier_state','not_started');
end; $$;

create or replace function public.seedance26_callback_attempt(p_task_id uuid,p_callback_hash text) returns jsonb
language sql security definer set search_path='' as $$
 select jsonb_build_object('endpoint',a.endpoint,'inputHash',a.input_hash,
    'callbackTokenHash',a.callback_hash,'providerId',a.prediction_id,
    'state','submitting','customerState',case when a.customer_refunded_at is not null or
      g.status not in ('queued','processing') or exists(
        select 1 from public.credit_transactions c where c.related_task_id=g.id and c.reason='generation_refund'
      ) then 'closed' else 'reserved' end)
 from seedance26_recovery.attempts a join public.generation_tasks g on g.id=a.task_id
 where a.task_id=p_task_id and a.callback_hash=p_callback_hash
   and g.model in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan') and g.api_provider='wavespeed';
$$;

create or replace function public.seedance26_reserve_request(p_user_id uuid,p_request_id uuid,p_mode text,p_prompt text,p_resolution text,p_duration_secs integer,p_aspect_ratio text,p_credit_cost integer,p_model text default 'bytedance/seedance-2.6') returns jsonb
language plpgsql security definer set search_path='' as $$
declare old seedance26_recovery.requests%rowtype; r record;
begin
 if p_user_id is null or p_request_id is null then return jsonb_build_object('rejection_reason','invalid_request_id'); end if;
 if p_model is null or p_model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan') then return jsonb_build_object('rejection_reason','invalid_model'); end if;
 if p_model='alibaba/happywan' and (p_resolution is null or p_resolution not in ('480p','720p','1080p') or p_duration_secs is null or p_duration_secs not between 2 and 45 or p_mode is null or p_mode not in ('text_to_video','image_to_video','reference_to_video')) then return jsonb_build_object('rejection_reason','invalid_model_options'); end if;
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

create or replace function public.seedance26_request_state(p_user_id uuid,p_request_id uuid default null,p_task_id uuid default null) returns jsonb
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
 select * into t from public.generation_tasks where id=rid and user_id=p_user_id and model in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash','alibaba/happywan');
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

commit;
