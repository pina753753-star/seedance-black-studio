begin;

-- Isolate the 2.6 policy instead of changing any existing model's debit order.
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
  if (v_task.model is null or v_task.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash'))
     or v_task.mode not in ('text_to_video', 'image_to_video', 'reference_to_video')
     or (v_task.resolution is null or (v_task.model='bytedance/seedance-2.6' and v_task.resolution not in ('720p','1080p','4k')) or (v_task.model='bytedance/seedance-2.6-flash' and v_task.resolution not in ('480p','720p','1080p')))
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

revoke all on function public.deduct_seedance26_paid_generation_credits_atomic(uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.deduct_seedance26_paid_generation_credits_atomic(uuid, uuid, integer) to service_role;

commit;
