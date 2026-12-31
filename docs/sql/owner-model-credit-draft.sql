begin;
-- Service-owned control, missing row = disabled. No grants or plan mutation.
create table public.owner_model_credit_control (
 control_key text primary key check(control_key='owner_model_credit'),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 enabled boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.owner_model_credit_control enable row level security;
revoke all on public.owner_model_credit_control from public,anon,authenticated;
grant select,insert,update,delete on public.owner_model_credit_control to service_role;

create function public.owner_model_credit_is_enabled(p_user_id uuid)
returns boolean language sql security invoker set search_path='' as $$
 select exists(select 1 from public.owner_model_credit_control c join public.profiles p on p.id=c.owner_id
  where c.control_key='owner_model_credit' and c.enabled=true and c.owner_id=p_user_id
  and p.role='admin' and lower(btrim(p.email))='hinaran53@gmail.com' and coalesce(p.account_status,'active')='active');
$$;
revoke all on function public.owner_model_credit_is_enabled(uuid) from public,anon,authenticated;
grant execute on function public.owner_model_credit_is_enabled(uuid) to service_role;

-- Delegate to the already deployed atomic free-credit debit (including risk
-- checks, ledger and exact refund pool support). Recheck owner and task at debit.
create function public.deduct_owner_model_credits_atomic(p_task_id uuid,p_user_id uuid,p_credit_cost integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t public.generation_tasks%rowtype;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or t.user_id is distinct from p_user_id or t.status is distinct from 'queued'
    or t.api_task_id is not null or t.api_provider is distinct from 'openrouter'
    or t.credit_cost is distinct from p_credit_cost or p_credit_cost is null or p_credit_cost not between 1 and 100000
    or t.settings->>'owner_model_credit_access' is distinct from 'true'
    or t.settings->>'free_credit_access' is distinct from 'true'
    or not public.owner_model_credit_is_enabled(p_user_id)
    or not coalesce((t.model in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash') and t.mode in ('text_to_video','image_to_video','reference_to_video'))
          or (t.model='kwaivgi/kling-v4.5-preview' and t.mode='reference_to_video' and t.resolution in ('480p','1080p')
              and t.duration_seconds between 3 and 45 and p_credit_cost=t.duration_seconds*(case t.resolution when '480p' then 15 else 35 end)),false)
 then return jsonb_build_object('ok',false,'code','owner_model_credit_not_allowed'); end if;
 return public.deduct_free_generation_credits_atomic(p_task_id,p_user_id,p_credit_cost);
end; $$;
revoke all on function public.deduct_owner_model_credits_atomic(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.deduct_owner_model_credits_atomic(uuid,uuid,integer) to service_role;

-- Same once-only submit protocol as the existing paid claim. The extra route
-- allows a free ledger row ONLY for the authorized exact owner and a marked task.
create function public.seedance26_claim_owner_submit(p_task_id uuid,p_user_id uuid,p_endpoint text,p_input_hash text,p_quote_hash text,p_callback_hash text,p_credits integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.generation_tasks%rowtype; total bigint; bad boolean; a seedance26_recovery.attempts%rowtype;
begin
 select * into t from public.generation_tasks where id=p_task_id for update;
 if not found or t.user_id is distinct from p_user_id or (t.model is null or t.model not in ('bytedance/seedance-2.6','bytedance/seedance-2.6-flash'))
   or t.settings->>'owner_model_credit_access' is distinct from 'true' or t.settings->>'free_credit_access' is distinct from 'true'
   or not public.owner_model_credit_is_enabled(p_user_id) then return jsonb_build_object('ok',false,'code','task_mismatch'); end if;
 select * into a from seedance26_recovery.attempts where task_id=p_task_id for update;
 if found then return jsonb_build_object('ok',false,'code','already_claimed'); end if;
 if t.status is distinct from 'queued' or t.created_at is null or t.created_at<=clock_timestamp()-interval '2 hours' or t.api_task_id is not null or t.api_provider is distinct from 'openrouter' or t.credit_cost is distinct from p_credits
   or p_endpoint is distinct from (t.model || '/' || replace(t.mode,'_','-'))
   or p_credits is null or p_credits not between 1 and 100000
   or p_input_hash is null or p_input_hash !~ '^[a-f0-9]{64}$' or p_quote_hash is null or p_quote_hash !~ '^[a-f0-9]{64}$' or p_callback_hash is null or p_callback_hash !~ '^[a-f0-9]{64}$' then
   return jsonb_build_object('ok',false,'code','claim_mismatch'); end if;
 select coalesce(sum(-amount),0),coalesce(bool_or(credit_type not in ('subscription','purchased','free') or credit_type is null or user_id is distinct from p_user_id),false) into total,bad
 from public.credit_transactions where related_task_id=p_task_id and reason='video_generation' and amount<0;
 if bad or total<>p_credits or exists(select 1 from public.credit_transactions where related_task_id=p_task_id and reason='generation_refund') then return jsonb_build_object('ok',false,'code','owner_debit_not_proven'); end if;
 insert into seedance26_recovery.attempts(task_id,endpoint,input_hash,quote_hash,callback_hash,credits) values(p_task_id,p_endpoint,p_input_hash,p_quote_hash,p_callback_hash,p_credits);
 update public.generation_tasks set api_provider='wavespeed',updated_at=now() where id=p_task_id;
 return jsonb_build_object('ok',true,'code','claimed');
end; $$;
revoke all on function public.seedance26_claim_owner_submit(uuid,uuid,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.seedance26_claim_owner_submit(uuid,uuid,text,text,text,text,integer) to service_role;
commit;
