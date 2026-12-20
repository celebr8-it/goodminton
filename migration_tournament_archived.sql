-- Apply to existing databases before deploying the tournament list filters.
alter table public.tournaments
  add column if not exists archived boolean not null default false;
