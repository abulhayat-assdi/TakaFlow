-- Use psql with -v owner_email='the verified production owner address'.
begin;
select count(*) = 1 as verified_owner
from auth.users
where lower(email) = lower(:'owner_email') and email_confirmed_at is not null \gset
\if :verified_owner
insert into control.operator_memberships(user_id, role)
select id, 'owner'
from auth.users
where lower(email) = lower(:'owner_email') and email_confirmed_at is not null
on conflict (user_id) do update set role = 'owner', active = true
returning user_id, role, active;
\else
do $$ begin raise exception 'Expected one verified Auth account for the owner email'; end $$;
\endif
commit;
