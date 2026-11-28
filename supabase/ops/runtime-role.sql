-- Apply after migrations as the project database administrator.
begin;
do $$
begin
  if not exists (select from pg_roles where rolname = 'takaflow_runtime') then
    create role takaflow_runtime login noinherit;
  end if;
  if exists (
    select from pg_roles
    where rolname = 'takaflow_runtime'
      and (not rolcanlogin or rolinherit or rolsuper or rolbypassrls or
           rolcreaterole or rolcreatedb or rolreplication)
  ) then
    raise exception 'takaflow_runtime must be a restricted NOINHERIT login';
  end if;
end
$$;
grant takaflow_customer, takaflow_operator, takaflow_billing to takaflow_runtime;
commit;
