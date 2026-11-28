begin;
create role takaflow_customer nologin;
create role takaflow_operator nologin;
grant usage on schema public,auth to takaflow_customer,takaflow_operator;
grant execute on function auth.uid() to takaflow_customer;
grant usage on schema control to takaflow_operator;

alter table public.profiles add column suspended boolean not null default false;
alter table public.profiles add column contact_email text;
alter table public.transactions add column posting_xid xid8 not null default pg_current_xact_id();
create function public.require_new_posting() returns trigger
language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.transactions
 where id=new.transaction_id and user_id=new.user_id and posting_xid=pg_current_xact_id()) then
 raise exception 'Posting requires a new transaction' using errcode='23503';
 end if;
 return new;
end $$;
create trigger new_event_only before insert on public.ledger_entries
 for each row execute function public.require_new_posting();
revoke all on function public.require_new_posting() from public;

create table public.budgets (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id),
 category_id uuid not null, month date not null check(extract(day from month)=1),
 limit_paisa bigint not null check(limit_paisa between 1 and 99999999999999),
 foreign key(user_id,category_id) references public.categories(user_id,id),
 unique(user_id,category_id,month)
);
create table public.goals (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id),
 name text not null check(length(name) between 1 and 80), target_paisa bigint not null check(target_paisa between 1 and 99999999999999),
 allocated_paisa bigint not null default 0 check(allocated_paisa between 0 and target_paisa)
);
create table public.recurring_rules (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id),
 label text not null check(length(label) between 1 and 80), next_date date not null,
 cadence text not null check(cadence in ('weekly','monthly')), draft jsonb not null, active boolean not null default true
);
create table public.support_cases (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id),
 subject text not null check(length(subject) between 1 and 80), message text not null check(length(message) between 1 and 1000),
 resolved boolean not null default false, created_at timestamptz not null default now()
);
create table control.promotion_codes (
 id uuid primary key default gen_random_uuid(), digest text not null unique, suffix text not null,
 expires_at timestamptz not null, duration_days int not null check(duration_days between 1 and 366),
 max_uses int not null check(max_uses between 1 and 100000), active boolean not null default true
);
create table control.entitlement_grants (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id),
 code_id uuid references control.promotion_codes(id), starts_at timestamptz not null default now(),
 expires_at timestamptz not null, unique(user_id,code_id)
);
create index entitlement_owner on control.entitlement_grants(user_id,expires_at);
create table control.reset_requests (
 id uuid primary key default gen_random_uuid(), actor_id uuid not null references auth.users(id),
 user_id uuid not null references public.profiles(user_id), status text not null default 'pending' check(status in ('pending','sent','failed')),
 created_at timestamptz not null default now()
);

do $$ declare t text; begin
 foreach t in array array['budgets','goals','recurring_rules','support_cases'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('alter table public.%I force row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
 foreach t in array array['profiles','accounts','wallets','categories','commit_requests','transactions','ledger_entries','audit_events','income_sources','budgets','goals','recurring_rules','support_cases'] loop
  execute format('create policy customer_scope on public.%I for all to takaflow_customer using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))', t);
  execute format('grant select, insert on public.%I to takaflow_customer', t);
 end loop;
 foreach t in array array['profiles','accounts','wallets','categories','income_sources','transactions','ledger_entries','support_cases'] loop
  execute format('create policy operator_read on public.%I for select to takaflow_operator using (true)',t);
  execute format('grant select on public.%I to takaflow_operator',t);
 end loop;
 foreach t in array array['wallet_providers','category_templates'] loop
  execute format('create policy operator_catalog on public.%I for all to takaflow_operator using (true) with check (true)',t);
  execute format('create policy customer_catalog on public.%I for select to takaflow_customer using (true)',t);
  execute format('grant select on public.%I to takaflow_customer',t);
  execute format('grant select,insert,update on public.%I to takaflow_operator',t);
 end loop;
 foreach t in array array['operator_memberships','plan_versions','platform_configuration','admin_audit_events','promotion_codes','entitlement_grants','reset_requests'] loop
  execute format('alter table control.%I enable row level security',t);
  execute format('alter table control.%I force row level security',t);
  execute format('revoke all on control.%I from public,anon,authenticated',t);
  execute format('create policy operator_scope on control.%I for all to takaflow_operator using (true) with check(true)',t);
  execute format('grant select on control.%I to takaflow_operator',t);
 end loop;
end $$;
grant update(display_name,locale,contact_email) on public.profiles to takaflow_customer;
grant update(archived) on public.accounts,public.income_sources to takaflow_customer;
grant update(limit_paisa) on public.budgets to takaflow_customer;
grant update(allocated_paisa) on public.goals to takaflow_customer;
grant update(next_date,active) on public.recurring_rules to takaflow_customer;
grant update(suspended) on public.profiles to takaflow_operator;
create policy operator_suspend on public.profiles for update to takaflow_operator using(true) with check(true);
grant update(resolved) on public.support_cases to takaflow_operator;
create policy operator_resolve on public.support_cases for update to takaflow_operator using(true) with check(true);
grant insert on control.plan_versions,control.admin_audit_events,control.promotion_codes,control.entitlement_grants,control.reset_requests to takaflow_operator;
grant update(active) on control.promotion_codes to takaflow_operator;
grant update(status) on control.reset_requests to takaflow_operator;
grant update(show_whole_decimals,version) on control.platform_configuration to takaflow_operator;

create policy active_profile_guard on public.profiles as restrictive for select to authenticated using(not suspended);
do $$ declare t text; begin
 foreach t in array array['accounts','wallets','categories','commit_requests','transactions','ledger_entries','audit_events','income_sources'] loop
  execute format('create policy active_customer_guard on public.%I as restrictive for select to authenticated using (exists(select 1 from public.profiles p where p.user_id=(select auth.uid()) and not p.suspended))',t);
 end loop;
end $$;

insert into public.wallet_providers(code,name_en,name_bn,kind) values
 ('cash','Cash','নগদ টাকা','cash'),('bkash','bKash','বিকাশ','mobile'),('nagad','Nagad','নগদ','mobile'),
 ('rocket','Rocket','রকেট','mobile'),('bank','Bank','ব্যাংক','bank'),('custom','Other wallet','অন্য ওয়ালেট','mobile')
 on conflict(code) do nothing;
insert into public.category_templates(code,kind,name_en,name_bn) values
 ('food','expense','Food & groceries','খাবার ও বাজার'),('transport','expense','Transport','যাতায়াত'),
 ('bills','expense','Bills & utilities','বিল ও পরিষেবা'),('health','expense','Health','স্বাস্থ্য'),
 ('salary','income','Salary','বেতন'),('sales','income','Sales','বিক্রয়'),('freelance','income','Freelance','ফ্রিল্যান্সিং')
 on conflict(code) do nothing;
insert into control.plan_versions(plan_code,version,price_paisa,ai_enabled) values ('free',1,0,false),('pro',1,null,true);
commit;
