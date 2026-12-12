-- CYR-103, scenario: someone pre-registers another person's address by e-mail and ticks the box
-- of the sign-up form, which records an acceptance for that account. The address is never
-- confirmed, so the account stays unconfirmed. The real owner then signs in with Google or
-- Discord: since CYR-119 (20261127100000_relax_provider_identity_guard.sql, B2) the provider
-- identity is linked to that unconfirmed account and the pre-registrant loses it. The owner must
-- not inherit an acceptance they never gave: it is deleted when the provider identity is
-- inserted, and the acceptance screen shows at their first page.
--
-- A separate trigger, not a side effect of private.guard_provider_identity (a guard that only
-- allows or refuses). `after insert`, so it only runs once the guard has let the identity in.
-- Deleting a row that does not exist is no error: it never makes a sign-in fail for an account
-- without an acceptance.
--
-- The function deletes from public.legal_acceptances (no API role may), so it is SECURITY
-- DEFINER, in a schema the Data API does not expose, and no API role may execute it (a trigger
-- fires without that privilege).
create schema if not exists private;

create or replace function private.forget_acceptance_on_takeover()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.legal_acceptances a
  using auth.users u
  where u.id = new.user_id
    and a.user_id = u.id
    and u.email_confirmed_at is null;

  return new;
end;
$$;

revoke all on function private.forget_acceptance_on_takeover()
  from public, anon, authenticated, service_role;

create trigger forget_acceptance_on_takeover
  after insert on auth.identities
  for each row
  when (new.provider <> 'email')
  execute function private.forget_acceptance_on_takeover();
