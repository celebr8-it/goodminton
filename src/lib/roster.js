/**
 * Who usually plays: the quick-add lists that replace groups. Pure functions.
 *
 * events: recent tournaments, newest first, each { id, name, created_at,
 * playerIds: string[] } (players in its teams, or on its roster if it has
 * no teams yet).
 */

/**
 * Players ranked by how many of the recent events they played, then by how
 * recently. Only players who came at least once.
 * @returns Array<{ id, events, lastIndex }> best first
 */
export function rankRegulars(events) {
  const stats = new Map();
  events.forEach((event, index) => {
    new Set(event.playerIds).forEach((id) => {
      const s = stats.get(id) || { id, events: 0, lastIndex: index };
      s.events += 1;
      s.lastIndex = Math.min(s.lastIndex, index);
      stats.set(id, s);
    });
  });
  return [...stats.values()].sort((a, b) => b.events - a.events || a.lastIndex - b.lastIndex);
}

/** The latest event that had any players, for "same players as last time" */
export const lastEventWithPlayers = (events) => events.find((e) => e.playerIds.length > 0) || null;

/** Events from the tournaments query (teams → team_members) with roster fallback */
export function eventsFromRows(rows, rosterByGroup = new Map()) {
  return rows.map((t) => {
    const fromTeams = (t.teams || []).flatMap((team) => (team.team_members || []).map((tm) => tm.player_id));
    const playerIds = fromTeams.length ? fromTeams : rosterByGroup.get(t.group_id) || [];
    const config = t.scoring_type
      ? { scoring_type: t.scoring_type, win_points: t.win_points, max_sets: t.max_sets, deuce: t.deuce, point_cap: t.point_cap }
      : null;
    return { id: t.id, name: t.name, created_at: t.created_at, config, playerIds: [...new Set(playerIds)] };
  });
}

/**
 * A new tournament's default name, e.g. "Sun 21 Dec". If that name is taken
 * today, "Sun 21 Dec · 2" and so on.
 */
export function defaultTournamentName(existingNames = [], now = new Date()) {
  const base = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(/,/g, "");
  const taken = new Set(existingNames.map((n) => String(n).trim().toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 50; i++) {
    const name = `${base} · ${i}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
  return base;
}
