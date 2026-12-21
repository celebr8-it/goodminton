-- Player accounts: what a signed-in player (not the organiser) may do.
--
--   ✔ see everything (tournaments, tables, player cards, versus, recaps)
--   ✔ enter and fix scores, but only in LIVE tournaments (status 'active',
--     not archived); saving a playoff result may create or update the next
--     bracket match, and saving the final completes the tournament
--   ✘ edit scores of finished/archived tournaments
--   ✘ add players, delete players, delete tournaments, change teams
--
-- The organiser (owner of a tournament's group) keeps every right they have
-- today. Run this once in the Supabase SQL editor. It is safe to run again.
-- It only ADDS player rights to scoring and tightens one existing rule, so the
-- main branch keeps working unchanged.

begin;

-- ---------------------------------------------------------------- helpers

-- A signed-in user who has a player profile
create or replace function public.is_player()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.players where id = auth.uid());
$$;

-- A tournament that is being played right now
create or replace function public.is_live_tournament(tid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.tournaments
    where id = tid and status = 'active' and coalesce(archived, false) = false
  );
$$;

revoke all on function public.is_player() from public;
revoke all on function public.is_live_tournament(uuid) from public;
grant execute on function public.is_player() to authenticated;
grant execute on function public.is_live_tournament(uuid) to authenticated;

-- ---------------------------------------------------------------- scores

-- Enter or fix a result in a live tournament
drop policy if exists "Players can score live tournaments" on public.matches;
create policy "Players can score live tournaments"
on public.matches for update to authenticated
using (tournament_id is not null and public.is_player() and public.is_live_tournament(tournament_id))
with check (tournament_id is not null and public.is_player() and public.is_live_tournament(tournament_id));

-- Set scores of matches in a live tournament
drop policy if exists "Players can record sets in live tournaments" on public.match_sets;
create policy "Players can record sets in live tournaments"
on public.match_sets for all to authenticated
using (
  public.is_player() and exists (
    select 1 from public.matches m
    where m.id = match_sets.match_id
      and m.tournament_id is not null
      and public.is_live_tournament(m.tournament_id)
  )
)
with check (
  public.is_player() and exists (
    select 1 from public.matches m
    where m.id = match_sets.match_id
      and m.tournament_id is not null
      and public.is_live_tournament(m.tournament_id)
  )
);

-- Winning a playoff match creates the next round's match…
drop policy if exists "Players can add the next playoff round" on public.matches;
create policy "Players can add the next playoff round"
on public.matches for insert to authenticated
with check (
  stage = 'playoff' and tournament_id is not null
  and public.is_player() and public.is_live_tournament(tournament_id)
);

-- …and a fixed result may remove a next-round match nobody has played yet
drop policy if exists "Players can remove unplayed playoff rounds" on public.matches;
create policy "Players can remove unplayed playoff rounds"
on public.matches for delete to authenticated
using (
  stage = 'playoff' and winner_team_id is null and tournament_id is not null
  and public.is_player() and public.is_live_tournament(tournament_id)
);

-- ---------------------------------------------------------------- finishing

-- Deciding the final completes the tournament (clearing it re-opens it).
-- Done by the database so players never need the right to edit tournaments.
create or replace function public.sync_tournament_status_from_final()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.stage = 'playoff' and new.round_size = 2 and new.tournament_id is not null then
    update public.tournaments
       set status = case when new.winner_team_id is not null then 'completed' else 'active' end
     where id = new.tournament_id
       and status in ('active', 'completed')
       and status <> case when new.winner_team_id is not null then 'completed' else 'active' end;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_tournament_status_from_final on public.matches;
create trigger sync_tournament_status_from_final
after insert or update of winner_team_id on public.matches
for each row execute function public.sync_tournament_status_from_final();

-- ---------------------------------------------------------------- teams

-- Before: any group member could add people to any team of that tournament,
-- even a finished one. Now only the organiser can.
drop policy if exists "Team members can be inserted by group members" on public.team_members;
drop policy if exists "Organisers can add team members" on public.team_members;
create policy "Organisers can add team members"
on public.team_members for insert to authenticated
with check (
  exists (
    select 1 from public.teams t
    join public.tournaments tour on tour.id = t.tournament_id
    join public.groups g on g.id = tour.group_id
    where t.id = team_members.team_id and g.owner_id = auth.uid()
  )
);

-- ---------------------------------------------------------------- names

-- Signing in used to rename a player to their email prefix ("ravi.k" instead
-- of "Ravi Kumar"). Keep the real name whenever an update tries that.
create or replace function public.keep_player_name()
returns trigger
language plpgsql
as $$
begin
  if coalesce(old.full_name, '') <> ''
     and new.full_name is distinct from old.full_name
     and new.full_name = split_part(coalesce(new.email, old.email, ''), '@', 1) then
    new.full_name := old.full_name;
  end if;
  return new;
end;
$$;

drop trigger if exists keep_player_name on public.players;
create trigger keep_player_name
before update on public.players
for each row execute function public.keep_player_name();

commit;

-- Already true today and left as is:
--   * only the admin email can add players; nobody can delete players
--   * only a tournament's organiser can create, edit or delete it, its teams
--     and finished results
