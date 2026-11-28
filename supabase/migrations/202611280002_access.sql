begin;
create function public.takaflow_access() returns table(expires_at timestamptz)
language sql stable security definer set search_path='' as $$
 select max(g.expires_at) from control.entitlement_grants g
 where g.user_id=auth.uid() and g.starts_at<=now() and g.expires_at>now()
$$;
create function public.takaflow_redeem(code_digest text) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare p control.promotion_codes%rowtype; expiry timestamptz; subject uuid:=auth.uid();
begin
 if subject is null or not exists(select 1 from public.profiles where user_id=subject and not suspended) then return null; end if;
 select * into p from control.promotion_codes where digest=code_digest for update;
 if not found then return null; end if;
 select expires_at into expiry from control.entitlement_grants where user_id=subject and code_id=p.id;
 if found then return expiry; end if;
 if not p.active or p.expires_at<=now() or (select count(*) from control.entitlement_grants where code_id=p.id)>=p.max_uses then return null; end if;
 expiry:=now()+make_interval(days=>p.duration_days);
 insert into control.entitlement_grants(user_id,code_id,expires_at) values(subject,p.id,expiry);
 return expiry;
end $$;
revoke all on function public.takaflow_access(), public.takaflow_redeem(text) from public,anon,authenticated;
grant execute on function public.takaflow_access(), public.takaflow_redeem(text) to takaflow_customer;
commit;
