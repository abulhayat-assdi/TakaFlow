begin;
create role takaflow_billing nologin;
grant usage on schema public to takaflow_billing;
create table control.billing_orders (
 id uuid primary key default gen_random_uuid(),
 provider_reference text generated always as (left(replace(id::text,'-',''),30)) stored unique,
 user_id uuid not null references public.profiles(user_id),
 plan_version_id uuid not null references control.plan_versions(id),
 request_key uuid not null, unique(user_id,request_key),
 amount_paisa bigint not null check(amount_paisa>0),
 currency text not null default 'BDT' check(currency='BDT'),
 status text not null default 'pending' check(status in ('pending','paid','refunded')),
 created_at timestamptz not null default now(),
 paid_at timestamptz, expires_at timestamptz,
 provider_payment_id text unique,
 gateway_url text
);
alter table control.billing_orders enable row level security;
alter table control.billing_orders force row level security;
revoke all on control.billing_orders from public,anon,authenticated;
create policy operator_billing_read on control.billing_orders for select to takaflow_operator using(true);
grant select on control.billing_orders to takaflow_operator;
create index billing_owner on control.billing_orders(user_id,created_at desc);

create function public.takaflow_bill_start(request_id uuid)
returns table(order_id uuid, amount text, gateway text, state text, reference text)
language plpgsql security definer set search_path='' as $$
declare subject uuid:=auth.uid(); existing control.billing_orders%rowtype; plan control.plan_versions%rowtype;
begin
 if subject is null or not exists(select 1 from public.profiles where user_id=subject and not suspended) then return; end if;
 select * into existing from control.billing_orders where user_id=subject and request_key=request_id;
 if not found then
  select * into plan from control.plan_versions where plan_code='pro' order by version desc limit 1;
  if not found or not plan.published or plan.price_paisa is null or plan.price_paisa<=0 then return; end if;
  if (select count(*) from control.billing_orders where user_id=subject and created_at>now()-interval '10 minutes')>=5 then return; end if;
  insert into control.billing_orders(user_id,plan_version_id,request_key,amount_paisa)
   values(subject,plan.id,request_id,plan.price_paisa) returning * into existing;
 end if;
 return query select existing.id,existing.amount_paisa::text,existing.gateway_url,existing.status,existing.provider_reference;
end $$;
create function public.takaflow_bill_gateway(order_id uuid, url text) returns void
language sql security definer set search_path='' as $$
 update control.billing_orders set gateway_url=url where id=order_id and user_id=auth.uid() and status='pending'
$$;
create function public.takaflow_bill_confirm(reference text, paid_amount bigint, payment_id text) returns boolean
language plpgsql security definer set search_path='' as $$
declare target control.billing_orders%rowtype; renewal timestamptz;
begin
 select * into target from control.billing_orders where provider_reference=reference;
 if not found then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(target.user_id::text,0));
 select * into target from control.billing_orders where id=target.id for update;
 if target.amount_paisa<>paid_amount then return false; end if;
 if target.status='paid' then return target.provider_payment_id=payment_id; end if;
 if target.status<>'pending' then return false; end if;
 select max(expires_at) into renewal from control.billing_orders where user_id=target.user_id and status='paid';
 update control.billing_orders set status='paid',paid_at=now(),provider_payment_id=payment_id,
 expires_at=greatest(now(),renewal)+interval '30 days' where id=target.id;
 return true;
end $$;
create or replace function public.takaflow_access() returns table(expires_at timestamptz)
language sql stable security definer set search_path='' as $$
 select max(item.expiry) from (
  select g.expires_at expiry from control.entitlement_grants g where g.user_id=auth.uid() and g.starts_at<=now()
  union all
  select o.expires_at from control.billing_orders o where o.user_id=auth.uid() and o.status='paid'
 ) item where item.expiry>now()
$$;
create function public.takaflow_bills() returns table(id uuid, status text, amount text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path='' as $$
 select o.id,o.status,o.amount_paisa::text,o.created_at,o.expires_at from control.billing_orders o
 where o.user_id=auth.uid() order by o.created_at desc limit 100
$$;
revoke all on function public.takaflow_bill_start(uuid),public.takaflow_bill_gateway(uuid,text),
 public.takaflow_bill_confirm(text,bigint,text),public.takaflow_bills() from public,anon,authenticated;
grant execute on function public.takaflow_bill_start(uuid),public.takaflow_bill_gateway(uuid,text),public.takaflow_bills() to takaflow_customer;
grant execute on function public.takaflow_bill_confirm(text,bigint,text) to takaflow_billing;
create function public.takaflow_pro_price() returns text
language sql stable security definer set search_path='' as $$
 select case when p.published and p.price_paisa>0 then p.price_paisa::text end
 from control.plan_versions p where p.plan_code='pro' order by p.version desc limit 1
$$;
revoke all on function public.takaflow_pro_price() from public,anon,authenticated;
grant execute on function public.takaflow_pro_price() to takaflow_customer;
commit;
