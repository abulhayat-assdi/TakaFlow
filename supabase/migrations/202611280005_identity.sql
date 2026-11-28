begin;
alter table public.profiles add column email_verified boolean not null default false;
alter table public.profiles add column deletion_requested_at timestamptz;
create function public.takaflow_sync_identity() returns trigger
language plpgsql security definer set search_path='' as $$
declare payload jsonb:=to_jsonb(new);
begin
 insert into public.profiles(user_id,display_name,contact_email,email_verified)
 values(new.id,left(coalesce(payload #>> '{raw_user_meta_data,display_name}',''),80),payload->>'email',(payload->>'email_confirmed_at') is not null)
 on conflict(user_id) do update set contact_email=excluded.contact_email,email_verified=excluded.email_verified
 where (public.profiles.contact_email,public.profiles.email_verified) is distinct from (excluded.contact_email,excluded.email_verified);
 return new;
end $$;
revoke all on function public.takaflow_sync_identity() from public,anon,authenticated;
create trigger takaflow_identity_sync after insert or update on auth.users
 for each row execute function public.takaflow_sync_identity();
insert into public.profiles(user_id,display_name,contact_email,email_verified)
 select id,left(coalesce(to_jsonb(u) #>> '{raw_user_meta_data,display_name}',''),80),to_jsonb(u)->>'email',(to_jsonb(u)->>'email_confirmed_at') is not null from auth.users u
 on conflict(user_id) do update set contact_email=excluded.contact_email,email_verified=excluded.email_verified
 where excluded.contact_email is not null;
grant update(deletion_requested_at) on public.profiles to takaflow_customer;
commit;
