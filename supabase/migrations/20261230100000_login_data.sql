-- Supabase Auth takes extra data from anyone who asks for a code, and puts it in every login token of that account.
-- A stranger could add so much for somebody's email that every request of that person fails. AHA uses none of it.
create function private.remove_login_data() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.raw_user_meta_data := '{}';
  return new;
end $$;
create trigger remove_login_data before insert or update of raw_user_meta_data on auth.users
  for each row execute function private.remove_login_data();
update auth.users set raw_user_meta_data = '{}' where raw_user_meta_data <> '{}';
