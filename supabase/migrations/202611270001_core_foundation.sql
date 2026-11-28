-- Core persistence foundation. No client financial mutation privileges.
begin;
create table public.profiles (
 user_id uuid primary key references auth.users(id),
 display_name text not null default '' check (length(display_name)<=80),
 locale text not null default 'en' check(locale in ('en','bn')),
 timezone text not null default 'Asia/Dhaka' check(timezone='Asia/Dhaka'),
 created_at timestamptz not null default now()
);
create table public.accounts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id),
 kind text not null check(kind in ('wallet','income','expense','equity','receivable','payable')),
 name text not null check(length(name) between 1 and 80),
 archived boolean not null default false,
 unique(user_id,id), unique(user_id,id,kind)
);
create table public.wallets (
 id uuid primary key,
 user_id uuid not null references public.profiles(user_id),
 account_kind text not null default 'wallet' check(account_kind='wallet'),
 type text not null check(type in ('cash','bank','bkash','nagad','rocket','custom')),
 version integer not null default 1 check(version>0),
 unique(user_id,id),
 foreign key(user_id,id,account_kind) references public.accounts(user_id,id,kind)
);
create table public.categories (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id),
 key text not null check(length(key) between 1 and 80),
 name text not null check(length(name) between 1 and 80),
 kind text not null check(kind in ('income','expense')),
 unique(user_id,id), unique(user_id,key)
);
create table public.commit_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id),
 request_key uuid not null,
 payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),
 response jsonb not null,
 created_at timestamptz not null default now(),
 unique(user_id,id), unique(user_id,request_key)
);
create table public.transactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id),
 request_id uuid not null,
 intent text not null check(intent in ('income','expense','transfer','opening_balance','lend','collect','borrow','repay','adjustment','reversal')),
 local_date date not null,
 category_id uuid,
 note text not null default '' check(length(note)<=1000),
 source text not null check(source in ('manual','text','voice','recurring','correction')),
 reverses_id uuid,
 created_at timestamptz not null default now(),
 unique(user_id,id), unique(user_id,reverses_id),
 check((intent='reversal')=(reverses_id is not null)),
 check(reverses_id is distinct from id),
 foreign key(user_id,request_id) references public.commit_requests(user_id,id),
 foreign key(user_id,category_id) references public.categories(user_id,id),
 foreign key(user_id,reverses_id) references public.transactions(user_id,id)
);
create table public.ledger_entries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id),
 transaction_id uuid not null,
 account_id uuid not null,
 amount_paisa bigint not null check(amount_paisa<>0 and amount_paisa between -99999999999999 and 99999999999999),
 unique(transaction_id,account_id),
 foreign key(user_id,transaction_id) references public.transactions(user_id,id),
 foreign key(user_id,account_id) references public.accounts(user_id,id)
);
create table public.audit_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id),
 transaction_id uuid not null,
 action text not null check(action in ('posted','reversed','corrected')),
 created_at timestamptz not null default now(),
 foreign key(user_id,transaction_id) references public.transactions(user_id,id)
);
create index transactions_history on public.transactions(user_id,local_date desc,id desc);
create index transactions_request on public.transactions(user_id,request_id);
create index transactions_category on public.transactions(user_id,category_id);
create index ledger_account on public.ledger_entries(user_id,account_id);
create index ledger_transaction on public.ledger_entries(user_id,transaction_id);
create index audit_transaction on public.audit_events(user_id,transaction_id);

-- A deferred trigger also checks events with zero entries.
create function public.check_balanced_event() returns trigger
language plpgsql set search_path='' as $$
declare event_id uuid; entry_count bigint; total numeric;
begin
 if TG_TABLE_NAME='transactions' then event_id:=NEW.id; else event_id:=NEW.transaction_id; end if;
 select count(*),coalesce(sum(amount_paisa),0) into entry_count,total
 from public.ledger_entries where transaction_id=event_id;
 if entry_count<2 or total<>0 then
  raise exception 'Unbalanced ledger event' using errcode='23514';
 end if;
 return null;
end $$;
create constraint trigger event_balance after insert on public.transactions
 deferrable initially deferred for each row execute function public.check_balanced_event();
create constraint trigger entries_balance after insert on public.ledger_entries
 deferrable initially deferred for each row execute function public.check_balanced_event();

create function public.reject_posted_mutation() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'Posted records are immutable' using errcode='23514'; end $$;
create trigger immutable_event before update or delete on public.transactions
 for each row execute function public.reject_posted_mutation();
create trigger immutable_entry before update or delete on public.ledger_entries
 for each row execute function public.reject_posted_mutation();
create trigger immutable_request before update or delete on public.commit_requests
 for each row execute function public.reject_posted_mutation();
create trigger immutable_audit before update or delete on public.audit_events
 for each row execute function public.reject_posted_mutation();
-- Account classifications cannot change historical report meaning.
create function public.protect_account_identity() returns trigger
language plpgsql set search_path='' as $$
begin
 if (NEW.id,NEW.user_id,NEW.kind) is distinct from (OLD.id,OLD.user_id,OLD.kind) then
  raise exception 'Account identity is immutable' using errcode='23514';
 end if;
 return NEW;
end $$;
create trigger account_identity before update on public.accounts
 for each row execute function public.protect_account_identity();

do $$
declare t text;
begin
 foreach t in array array['profiles','accounts','wallets','categories','commit_requests','transactions','ledger_entries','audit_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('alter table public.%I force row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_read on public.%I for select to authenticated using (user_id=(select auth.uid()))',t);
 end loop;
end $$;
revoke all on function public.check_balanced_event() from public,anon,authenticated;
revoke all on function public.reject_posted_mutation() from public,anon,authenticated;
revoke all on function public.protect_account_identity() from public,anon,authenticated;
commit;
