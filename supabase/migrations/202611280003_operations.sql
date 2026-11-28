begin;
alter table public.wallet_providers add column logo_webp bytea check(octet_length(logo_webp)<=25600);
create table public.workspace_requests (
 user_id uuid not null references public.profiles(user_id), request_key uuid not null,
 payload_hash text not null, response jsonb not null, primary key(user_id,request_key)
);
alter table public.workspace_requests enable row level security;
alter table public.workspace_requests force row level security;
revoke all on public.workspace_requests from public,anon,authenticated;
create policy own_workspace_requests on public.workspace_requests for all to takaflow_customer
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert on public.workspace_requests to takaflow_customer;
create unique index admin_request_key on control.admin_audit_events(actor_id,request_id);
create function public.takaflow_decimal_display() returns boolean
language sql stable security definer set search_path='' as $$
 select show_whole_decimals from control.platform_configuration where id
$$;
revoke all on function public.takaflow_decimal_display() from public,anon,authenticated;
grant execute on function public.takaflow_decimal_display() to takaflow_customer;
commit;
