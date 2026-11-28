begin;
create role takaflow_privacy nologin;
grant usage on schema public to takaflow_privacy;
alter table control.billing_orders alter column user_id drop not null;
alter table control.entitlement_grants alter column user_id drop not null;
create table control.account_erasures (
 user_id uuid primary key,
 requested_at timestamptz not null,
 erased_at timestamptz not null default now()
);
alter table control.account_erasures enable row level security;
alter table control.account_erasures force row level security;
revoke all on control.account_erasures from public,anon,authenticated;

-- Only the dedicated privacy command has delete grants through its definer.
-- Posted data remains immutable for customer and operator commands.
create or replace function public.reject_posted_mutation() returns trigger
language plpgsql set search_path='' as $$
begin
 if TG_OP='DELETE'
  and TG_TABLE_SCHEMA='public'
  and TG_TABLE_NAME in ('transactions','ledger_entries','commit_requests','audit_events')
  and current_setting('takaflow.erasure_subject',true) = (to_jsonb(OLD)->>'user_id')
 then return OLD; end if;
 raise exception 'Posted records are immutable' using errcode='23514';
end $$;

create function public.takaflow_erase_account(subject uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare requested timestamptz;
begin
 perform pg_advisory_xact_lock(hashtextextended(subject::text,0));
 if exists(select 1 from control.account_erasures where user_id=subject) then return true; end if;
 select deletion_requested_at into requested from public.profiles where user_id=subject for update;
 if requested is null then return false; end if;
 -- Operator offboarding involves preserving security audit and must be reviewed separately.
 if exists(select 1 from control.operator_memberships where user_id=subject)
   or exists(select 1 from control.admin_audit_events where actor_id=subject)
   or exists(select 1 from control.reset_requests where actor_id=subject)
 then return false; end if;
 perform set_config('takaflow.erasure_subject',subject::text,true);
 update control.billing_orders set user_id=null,gateway_url=null where user_id=subject;
 delete from control.entitlement_grants where user_id=subject and code_id is null;
 update control.entitlement_grants set user_id=null where user_id=subject and code_id is not null;
 delete from control.reset_requests where user_id=subject;
 delete from public.audit_events where user_id=subject;
 delete from public.ledger_entries where user_id=subject;
 delete from public.transactions where user_id=subject;
 delete from public.commit_requests where user_id=subject;
 delete from public.workspace_requests where user_id=subject;
 delete from public.budgets where user_id=subject;
 delete from public.goals where user_id=subject;
 delete from public.recurring_rules where user_id=subject;
 delete from public.support_cases where user_id=$1;
 delete from public.income_sources where user_id=subject;
 delete from public.wallets where user_id=subject;
 delete from public.categories where user_id=subject;
 delete from public.accounts where user_id=subject;
 delete from public.profiles where user_id=subject;
 delete from auth.users where id=subject;
 insert into control.account_erasures(user_id,requested_at) values(subject,requested);
 perform set_config('takaflow.erasure_subject','',true);
 return true;
end $$;
revoke all on function public.takaflow_erase_account(uuid) from public,anon,authenticated,takaflow_customer,takaflow_operator,takaflow_billing;
grant execute on function public.takaflow_erase_account(uuid) to takaflow_privacy;
commit;
