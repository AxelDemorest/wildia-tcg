-- CYR-124 — a Code de parrainage typed at sign-up makes a Parrainage: the pending link from the
-- Parrain who holds the code to the Filleul who typed it. No coin moves here: the reward is
-- deferred to the Filleul's first booster opening (ADR 0006, CYR-125 sets `rewarded_at`).
--
-- One row per Filleul, made when the account is created and never moved afterwards. It is read
-- by the server only: RLS is on with no policy, and the API roles have no grant. The Parrain
-- is nulled when their account is deleted (the Filleul's pending reward stays); the Filleul's
-- deletion deletes the row.
--
-- Two ways in, both soft: an unknown, empty or own code makes no row and never fails a sign-up.
--   - e-mail: the code travels in the sign-up metadata `referral_code`; a trigger on auth.users
--     reads it (a visitor chooses the metadata freely, hence the checks on its type and value);
--   - OAuth: the provider sign-in cannot carry metadata, so the callback calls attach_referral
--     for an account it just saw created.

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referee_id uuid not null unique references auth.users (id) on delete cascade,
  referrer_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  check (referrer_id <> referee_id)
);

alter table public.referrals enable row level security;

revoke all on public.referrals from anon, authenticated;

-- The owner of a code, as typed (any case, spaces around); null when no account holds it.
create or replace function private.referral_code_owner(p_code text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select user_id from public.referral_codes where code = upper(btrim(p_code));
$$;

-- Makes the Parrainage of `p_user_id` to the owner of `p_code`; true when it was made. False for
-- a code nobody holds, the account's own code, or an account that already has a Parrain: none of
-- them is an error, since none may fail a sign-up.
create or replace function private.create_referral(p_user_id uuid, p_code text)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_referrer_id uuid := private.referral_code_owner(p_code);
begin
  if v_referrer_id is null or v_referrer_id = p_user_id then
    return false;
  end if;

  insert into public.referrals (referee_id, referrer_id)
  values (p_user_id, v_referrer_id)
  on conflict (referee_id) do nothing;
  return found;
end;
$$;

-- The new-user trigger: its own function and trigger, not a third copy of handle_new_user. It is
-- named after handle_new_user's trigger, so it fires after it. A failure must never refuse the
-- sign-up: the account is worth more than the link.
create or replace function private.referral_on_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb) -> 'referral_code';
begin
  if jsonb_typeof(v_code) = 'string' then
    begin
      perform private.create_referral(new.id, v_code #>> '{}');
    exception when unique_violation or check_violation or foreign_key_violation then
      null;
    end;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created_referral
  after insert on auth.users
  for each row
  execute function private.referral_on_new_user();

-- Server only: they tell which codes exist, and attach_referral writes for any account.
create or replace function public.referral_code_known(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.referral_code_owner(p_code) is not null;
$$;

create or replace function public.attach_referral(p_user_id uuid, p_code text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.create_referral(p_user_id, p_code);
$$;

-- The Parrainage of an account whose address was never confirmed is forgotten when a provider
-- identity is linked to it, like its acceptance (20261204100100): the address may belong to
-- someone else, who did not choose the Parrain. A confirmed account keeps it.
create or replace function private.forget_referral_on_takeover()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.referrals r
  using auth.users u
  where u.id = new.user_id
    and r.referee_id = u.id
    and u.email_confirmed_at is null;

  return new;
end;
$$;

create trigger forget_referral_on_takeover
  after insert on auth.identities
  for each row
  when (new.provider <> 'email')
  execute function private.forget_referral_on_takeover();

revoke execute on function private.referral_code_owner(text) from public, anon, authenticated;
revoke execute on function private.create_referral(uuid, text) from public, anon, authenticated;
revoke execute on function private.referral_on_new_user() from public, anon, authenticated;
revoke execute on function private.forget_referral_on_takeover() from public, anon, authenticated;
revoke execute on function public.referral_code_known(text) from public, anon, authenticated;
revoke execute on function public.attach_referral(uuid, text) from public, anon, authenticated;
grant execute on function public.referral_code_known(text) to service_role;
grant execute on function public.attach_referral(uuid, text) to service_role;
