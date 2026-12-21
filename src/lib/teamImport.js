/**
 * Paste a team list, get teams. Pure functions.
 *
 * The usual shape, straight from a group chat:
 *
 *   member1
 *   member2
 *
 *   member3
 *   member4
 *
 * Every two names make a team; blank lines are optional. Also understood:
 *   "Ravi & Sahith" (or "and", ",", "/", "+") on one line,
 *   "Smashers: Ravi & Sahith" to name the team,
 *   a line ending in ":" naming the pair below it,
 *   list markers like "1.", "-", "•", and "Team 3" headings.
 */

import { matchPlayerName, normalizeName } from "./playerSearch.js";

const MARKER = /^\s*(?:\d+\s*[.)\]:-]\s*|[-*•·◦▪]\s*)/;
const TEAM_HEADING = /^\s*team\s*\d+\s*[:.)-]?\s*$/i;
const SPLIT = /\s*(?:&|\+|\/|,|\band\b|\bwith\b|\s-\s)\s*/i;

const clean = (line) => line.replace(MARKER, "").replace(/\s+/g, " ").trim();

/** Split "Ravi & Sahith" into two names, or null if the line is one name. */
function splitPair(text) {
  const parts = text.split(SPLIT).map((s) => s.trim()).filter(Boolean);
  return parts.length >= 2 ? parts : null;
}

/**
 * @returns {{ teams: Array<{ names: string[], name: string|null, line: number }>,
 *             problems: Array<{ line: number, message: string }> }}
 * `line` numbers are 1-based, for pointing at the pasted text.
 */
export function parseTeamList(text) {
  const teams = [];
  const problems = [];
  let pending = null; // a lone name waiting for a partner: { name, line }
  let pendingTeamName = null;

  const flushLonely = () => {
    if (pending) {
      problems.push({ line: pending.line, message: `${pending.name} has no partner` });
      pending = null;
    }
  };

  const lines = String(text ?? "").split(/\r?\n/);
  lines.forEach((raw, i) => {
    const lineNo = i + 1;
    if (!raw.trim()) {
      // a blank line ends a pair; an odd name out stays odd
      flushLonely();
      return;
    }
    if (TEAM_HEADING.test(raw)) {
      flushLonely();
      return;
    }

    let body = clean(raw);
    if (!body) return;

    // "Smashers:" on its own names the next pair
    if (/:$/.test(body)) {
      flushLonely();
      pendingTeamName = body.slice(0, -1).trim() || null;
      return;
    }

    // "Smashers: Ravi & Sahith"
    let teamName = null;
    const named = body.match(/^([^:]+):\s*(.+)$/);
    if (named) {
      teamName = named[1].trim();
      body = named[2].trim();
    }

    const pair = splitPair(body);
    if (pair) {
      flushLonely();
      if (pair.length > 2) {
        problems.push({ line: lineNo, message: `Teams are pairs, this line has ${pair.length} names` });
        return;
      }
      teams.push({ names: pair, name: teamName || pendingTeamName, line: lineNo });
      pendingTeamName = null;
      return;
    }

    if (pending) {
      teams.push({ names: [pending.name, body], name: teamName || pendingTeamName, line: pending.line });
      pending = null;
      pendingTeamName = null;
    } else {
      pending = { name: body, line: lineNo };
      if (teamName) pendingTeamName = teamName;
    }
  });
  flushLonely();

  return { teams, problems };
}

/**
 * Match every pasted name to a player.
 * @param {Array} parsedTeams - from parseTeamList
 * @param {Array} players - every player ({ id, full_name, email })
 * @param {Object} picks - choices already made, keyed by normalized name: player id, or 'new'
 * @returns Array of teams, each with `members: [{ typed, key, status, player, candidates }]`
 *   status: 'found' | 'ambiguous' | 'none' | 'new' (to be created) | 'duplicate'
 */
export function resolveTeams(parsedTeams, players, picks = {}) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const seen = new Map(); // player id or new-name key → first typed name

  return parsedTeams.map((team) => ({
    ...team,
    members: team.names.map((typed) => {
      const key = normalizeName(typed);
      const pick = picks[key];
      let result;
      if (pick === "new") result = { status: "new", candidates: [] };
      else if (pick && byId.has(pick)) result = { status: "found", player: byId.get(pick), candidates: [] };
      else result = matchPlayerName(players, typed);

      const identity = result.player ? result.player.id : result.status === "new" ? `new:${key}` : null;
      if (identity) {
        if (seen.has(identity)) return { typed, key, ...result, status: "duplicate", duplicateOf: seen.get(identity) };
        seen.set(identity, typed);
      }
      return { typed, key, ...result };
    }),
  }));
}

/** Ready when every name is a known or to-be-created player, used once. */
export const importReady = (resolved) =>
  resolved.length > 0 && resolved.every((t) => t.members.every((m) => m.status === "found" || m.status === "new"));

/** Names still needing a decision, in order */
export const unresolvedNames = (resolved) =>
  resolved.flatMap((t) => t.members.filter((m) => m.status === "ambiguous" || m.status === "none"));
