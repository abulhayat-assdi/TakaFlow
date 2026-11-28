\set ON_ERROR_STOP on
insert into public.wallet_providers(id,code,name_en,name_bn,kind,active) values
 ('50000000-0000-0000-0000-000000000001','fixture-cash','Cash','নগদ','cash',true),
 ('50000000-0000-0000-0000-000000000002','old-bank','Old Bank','পুরোনো ব্যাংক','bank',false);
update public.wallets set provider_id='50000000-0000-0000-0000-000000000002' where id='10000000-0000-0000-0000-000000000001';
insert into public.category_templates(id,code,kind,name_en,name_bn) values ('60000000-0000-0000-0000-000000000001','fixture-salary','income','Salary','বেতন');
insert into public.income_sources(user_id,name) values ('00000000-0000-0000-0000-000000000001','Private employer');
insert into control.admin_audit_events(actor_id,action,reason,request_id) values ('00000000-0000-0000-0000-000000000001','test','Fixture verification',gen_random_uuid());
do $$ begin
 begin update public.category_templates set kind='expense'; raise exception 'FAIL: template reclassification'; exception when check_violation then null; end;
 begin insert into public.categories(user_id,key,name,kind,template_id) values ('00000000-0000-0000-0000-000000000001','bad','Bad','expense','60000000-0000-0000-0000-000000000001');raise exception 'FAIL: template kind mismatch';exception when foreign_key_violation then null;end;
 begin update control.platform_configuration set enforcement='enforce';raise exception 'FAIL: commercial enforcement enabled';exception when check_violation then null;end;
 begin update control.platform_configuration set currency='USD';raise exception 'FAIL: currency relabelled';exception when check_violation then null;end;
 begin delete from control.admin_audit_events;raise exception 'FAIL: audit deletion';exception when check_violation then null;end;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 if (select count(*) from public.wallet_providers where code in ('fixture-cash','old-bank'))<>1 then raise exception 'FAIL: unpublished provider visible';end if;
 if exists(select 1 from public.income_sources) then raise exception 'FAIL: private income source visible';end if;
 begin insert into public.category_templates(code,kind,name_en,name_bn) values('attack','expense','Bad','ভুল');raise exception 'FAIL: customer catalog write';exception when insufficient_privilege then null;end;
 begin perform * from control.operator_memberships;raise exception 'FAIL: operator metadata visible';exception when insufficient_privilege then null;end;
 begin insert into control.operator_memberships(user_id,role) values('00000000-0000-0000-0000-000000000002','owner');raise exception 'FAIL: self elevation';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ begin
 if(select count(*) from public.wallet_providers where code in ('fixture-cash','old-bank'))<>2 then raise exception 'FAIL: archived provider history inaccessible';end if;
 if(select count(*) from public.income_sources)<>1 then raise exception 'FAIL: own source inaccessible';end if;
end $$;
reset role;
select 'PASS: catalog visibility, historical references, income-source isolation, operator denial, audit and observe-mode constraints' as result;
