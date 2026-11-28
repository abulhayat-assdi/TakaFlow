-- Catalog + operator foundation. Production admin/billing commands remain unavailable.
begin;
create schema control;
revoke all on schema control from public,anon,authenticated;
create table control.operator_memberships (
 user_id uuid primary key references auth.users(id),
 role text not null check(role in ('owner','support','catalog','billing','auditor')),
 active boolean not null default true,
 version integer not null default 1 check(version>0),
 created_at timestamptz not null default now()
);
create table public.wallet_providers (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code ~ '^[a-z][a-z0-9_-]{1,63}$'),
 name_en text not null check(length(name_en) between 1 and 80),
 name_bn text not null check(length(name_bn) between 1 and 80),
 kind text not null check(kind in ('cash','mobile','bank')),
 logo_asset_id uuid, -- Reference to a future sanitized asset table; no arbitrary URL.
 active boolean not null default true,
 version integer not null default 1 check(version>0),
 created_at timestamptz not null default now()
);
create table public.category_templates (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code ~ '^[a-z][a-z0-9_-]{1,63}$'),
 kind text not null check(kind in ('income','expense')),
 name_en text not null check(length(name_en) between 1 and 80),
 name_bn text not null check(length(name_bn) between 1 and 80),
 active boolean not null default true,
 version integer not null default 1 check(version>0),
 unique(id,kind)
);
alter table public.wallets add column provider_id uuid references public.wallet_providers(id);
alter table public.categories add column template_id uuid;
alter table public.categories add constraint template_kind foreign key(template_id,kind) references public.category_templates(id,kind);
create unique index category_owner_template on public.categories(user_id,template_id) where template_id is not null;
create index wallets_provider on public.wallets(provider_id);
create table public.income_sources (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id),
 name text not null check(length(name) between 1 and 80),
 archived boolean not null default false,
 unique(user_id,id)
);
alter table public.transactions add column income_source_id uuid;
alter table public.transactions add constraint owned_income_source foreign key(user_id,income_source_id) references public.income_sources(user_id,id);
alter table public.transactions add constraint income_source_kind check(income_source_id is null or intent in ('income','reversal'));
create index transaction_income_source on public.transactions(user_id,income_source_id);
create table control.plan_versions (
 id uuid primary key default gen_random_uuid(),
 plan_code text not null check(plan_code in ('free','pro')),
 version integer not null check(version>0),
 price_paisa bigint check(price_paisa>=0 and price_paisa<=99999999999999),
 currency text not null default 'BDT' check(currency='BDT'),
 ai_enabled boolean not null,
 wallet_cap integer check(wallet_cap>0),
 published boolean not null default false,
 unique(plan_code,version),
 check(plan_code<>'free' or (price_paisa is not null and price_paisa=0))
);
create table control.platform_configuration (
 id boolean primary key default true check(id),
 enforcement text not null default 'observe' check(enforcement='observe'),
 currency text not null default 'BDT' check(currency='BDT'),
 show_whole_decimals boolean not null default true,
 version integer not null default 1 check(version>0)
);
insert into control.platform_configuration(id) values (true);
create table control.admin_audit_events (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null references auth.users(id),
 action text not null check(length(action) between 1 and 80),
 target_id uuid,
 reason text not null check(length(reason) between 8 and 500),
 request_id uuid not null,
 created_at timestamptz not null default now()
);
create index admin_audit_actor_date on control.admin_audit_events(actor_id,created_at desc,id desc);
create trigger immutable_admin_audit before update or delete on control.admin_audit_events
 for each row execute function public.reject_posted_mutation();

-- Avoid history reclassification through a renamed identity/type.
create function control.protect_catalog_identity() returns trigger language plpgsql set search_path='' as $$
begin
 if (NEW.id,NEW.code,NEW.kind) is distinct from (OLD.id,OLD.code,OLD.kind) then
  raise exception 'Catalog identity and kind are immutable' using errcode='23514';
 end if;
 return NEW;
end $$;
create trigger template_identity before update on public.category_templates
 for each row execute function control.protect_catalog_identity();
create trigger provider_identity before update on public.wallet_providers
 for each row execute function control.protect_catalog_identity();
revoke all on function control.protect_catalog_identity() from public,anon,authenticated;

do $$ declare t text; begin
 foreach t in array array['operator_memberships','plan_versions','platform_configuration','admin_audit_events'] loop
  execute format('alter table control.%I enable row level security',t);
  execute format('alter table control.%I force row level security',t);
  execute format('revoke all on control.%I from public,anon,authenticated',t);
 end loop;
 foreach t in array array['wallet_providers','category_templates','income_sources'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('alter table public.%I force row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
create policy published_providers on public.wallet_providers for select to authenticated
 using(active or exists(select 1 from public.wallets w where w.provider_id=wallet_providers.id and w.user_id=(select auth.uid())));
create policy published_categories on public.category_templates for select to authenticated
 using(active or exists(select 1 from public.categories c where c.template_id=category_templates.id and c.user_id=(select auth.uid())));
create policy own_income_sources on public.income_sources for select to authenticated using(user_id=(select auth.uid()));
-- No public admin RPC, code redemption or subscription DML is granted in this migration.
commit;
