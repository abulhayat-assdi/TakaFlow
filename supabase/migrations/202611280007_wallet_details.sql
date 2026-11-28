begin;
create table public.wallet_details (
 wallet_id uuid primary key,
 user_id uuid not null,
 card_last_four text check (card_last_four ~ '^[0-9]{4}$'),
 mobile_number text check (mobile_number ~ '^01[0-9]{9}$'),
 check (num_nonnulls(card_last_four, mobile_number) = 1),
 foreign key (user_id, wallet_id) references public.wallets(user_id, id) on delete cascade
);
alter table public.wallet_details enable row level security;
alter table public.wallet_details force row level security;
revoke all on public.wallet_details from public, anon, authenticated, takaflow_operator;
grant select, insert, update, delete on public.wallet_details to takaflow_customer;
create policy customer_wallet_details on public.wallet_details for all to takaflow_customer
 using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update(name) on public.accounts to takaflow_customer;
commit;
