-- Every new auth user gets a profile with no role (no access).
-- The lifter role is set once by hand; the coach role is set by the invite
-- server action using the service role key. User-editable metadata is never
-- trusted for roles.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, split_part(new.email, '@', 1));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- The signed-in user's role, or null. Used by every policy.
create function public.app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

revoke all on function public.app_role() from public, anon;
grant execute on function public.app_role() to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
