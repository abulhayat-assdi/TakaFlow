\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into public.profiles(user_id) select id from auth.users on conflict(user_id) do nothing;
insert into public.accounts(id,user_id,kind,name) values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','wallet','Cash'),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','equity','Opening'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002','wallet','Other user');
insert into public.wallets(id,user_id,type) values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','cash');
insert into public.commit_requests(id,user_id,request_key,payload_hash,response) values
 ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',repeat('a',64),'{}');
begin;
insert into public.transactions(id,user_id,request_id,intent,local_date,source) values
 ('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','opening_balance','2026-11-27','manual');
insert into public.ledger_entries(user_id,transaction_id,account_id,amount_paisa) values
 ('00000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',1250000),
 ('00000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002',-1250000);
commit;
do $$
begin
 begin
  insert into public.ledger_entries(user_id,transaction_id,account_id,amount_paisa) values
   ('00000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003',100);
  raise exception 'FAIL: cross-owner reference accepted';
 exception when foreign_key_violation then null; end;
 begin
  update public.ledger_entries set amount_paisa=1;
  raise exception 'FAIL: ledger update accepted';
 exception when check_violation then null; end;
 begin
  delete from public.transactions;
  raise exception 'FAIL: event deletion accepted';
 exception when check_violation then null; end;
 begin
  insert into public.commit_requests(user_id,request_key,payload_hash,response) values
   ('00000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',repeat('b',64),'{}');
  raise exception 'FAIL: duplicate idempotency key accepted';
 exception when unique_violation then null; end;
 begin
  insert into public.transactions(user_id,request_id,intent,local_date,source) values
   ('00000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','expense','2026-11-27','manual');
  set constraints all immediate;
  raise exception 'FAIL: empty event accepted';
 exception when check_violation then null; end;

 begin
  insert into public.transactions(id,user_id,request_id,intent,local_date,source) values
   ('40000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','expense','2026-11-27','manual');
  insert into public.ledger_entries(user_id,transaction_id,account_id,amount_paisa) values
   ('00000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',100),
   ('00000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002',-99);
  set constraints all immediate;
  raise exception 'FAIL: unbalanced event accepted';
 exception when check_violation then null; end;
 begin
  update public.accounts set kind='income' where id='10000000-0000-0000-0000-000000000002';
  raise exception 'FAIL: account reclassification accepted';
 exception when check_violation then null; end;
 if (select count(*) from public.transactions)<>1 then raise exception 'FAIL: failed event survived'; end if;
 if (select sum(amount_paisa) from public.ledger_entries)<>0 then raise exception 'FAIL: balance'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$
begin
 if (select count(*) from public.accounts)<>1 then raise exception 'FAIL: account isolation'; end if;
 if exists(select 1 from public.transactions) then raise exception 'FAIL: event isolation'; end if;
 if exists(select 1 from public.ledger_entries) then raise exception 'FAIL: ledger isolation'; end if;
 begin
  insert into public.profiles(user_id) values ('00000000-0000-0000-0000-000000000003');
  raise exception 'FAIL: direct write accepted';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ begin
 if (select count(*) from public.transactions)<>1 then raise exception 'FAIL: owner read'; end if;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform * from public.accounts; raise exception 'FAIL: anonymous read';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'PASS: core constraints, atomic rollback, RLS, grants and immutability' as result;
