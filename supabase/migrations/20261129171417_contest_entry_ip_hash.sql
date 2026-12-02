-- One entry per connection for a contest. The address itself is not stored:
-- ip_hash is a hex sha256 of a fixed prefix and the client address. Null when
-- the server cannot see an address; those rows stay out of the unique index.

alter table public.contest_entries
  add column ip_hash text;

alter table public.contest_entries
  add constraint contest_entries_ip_hash_format check (
    ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$'
  );

create unique index contest_entries_unique_ip
  on public.contest_entries (contest_key, ip_hash)
  where ip_hash is not null;

-- The admin list of one contest, newest first.
create index contest_entries_contest_created_idx
  on public.contest_entries (contest_key, created_at desc);
