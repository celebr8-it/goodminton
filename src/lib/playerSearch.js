/**
 * Finding players by name: the search box, "did you mean" before creating a
 * new player, and matching names pasted from a chat. Pure functions.
 */

import { playerDisplayName } from "./names.js";

/** Case, accents, punctuation and extra spaces don't matter. Works for any script. */
export const normalizeName = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const words = (value) => normalizeName(value).split(" ").filter(Boolean);

/** Edit distance, for typo suggestions ("Srikr" → "Srikar") */
export function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/** How well a player fits a query, 0 = not at all */
function score(player, query) {
  const q = normalizeName(query);
  if (!q) return 0;
  const name = normalizeName(playerDisplayName(player));
  const nameWords = name.split(" ");
  const qWords = q.split(" ");
  const emailLocal = normalizeName(player?.email?.split("@")[0]);

  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (nameWords[0] && nameWords[0].startsWith(q)) return 75;
  // every typed word starts a word of the name: "karthik k" → "Karthikeya Kayithoju"
  if (qWords.every((w) => nameWords.some((nw) => nw.startsWith(w)))) return 60;
  if (emailLocal && emailLocal.startsWith(q.replace(/ /g, ""))) return 50;
  if (name.includes(q)) return 40;
  return 0;
}

/** Players matching a search, best first. Empty query → nothing. */
export function searchPlayers(players, query, { limit = 8 } = {}) {
  return players
    .map((p) => ({ p, s: score(p, query) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s || playerDisplayName(x.p).localeCompare(playerDisplayName(y.p)))
    .slice(0, limit)
    .map((x) => x.p);
}

/** Close spellings of a name (typos), for "did you mean". */
export function similarPlayers(players, query, { limit = 3 } = {}) {
  const qWords = words(query);
  if (!qWords.length) return [];
  const first = qWords[0];
  const tolerance = Math.max(1, Math.floor(first.length / 4));
  return players
    .map((p) => {
      const nameWords = words(playerDisplayName(p));
      const d = Math.min(...nameWords.map((w) => editDistance(first, w)));
      return { p, d };
    })
    .filter((x) => x.d <= tolerance)
    .sort((x, y) => x.d - y.d || playerDisplayName(x.p).localeCompare(playerDisplayName(y.p)))
    .slice(0, limit)
    .map((x) => x.p);
}

/**
 * Match one typed name to a player, the way a person would read it.
 *  - exact full name → that player
 *  - a single first name that only one player has → that player
 *  - a name only one player starts with → that player
 * Returns { status: 'found' | 'ambiguous' | 'none', player?, candidates }.
 * 'none' carries typo suggestions as candidates.
 */
export function matchPlayerName(players, typed) {
  const q = normalizeName(typed);
  if (!q) return { status: "none", candidates: [] };
  const qWords = q.split(" ");

  const tiers = [
    (p) => normalizeName(playerDisplayName(p)) === q,
    (p) => qWords.length === 1 && words(playerDisplayName(p))[0] === q,
    (p) => normalizeName(playerDisplayName(p)).startsWith(q),
    (p) => {
      const nameWords = words(playerDisplayName(p));
      return qWords.every((w) => nameWords.some((nw) => nw.startsWith(w)));
    },
  ];

  // A guess that stops mid-word ("Sahith" → "Sahithcolleague") is asked
  // about, not assumed: it is often a different person.
  const wholeWords = (p) => {
    const nameWords = words(playerDisplayName(p));
    // a lone letter counts as an initial: "Karthikeya K"
    return qWords.every((w) => nameWords.includes(w) || (w.length === 1 && nameWords.some((nw) => nw.startsWith(w))));
  };

  for (const test of tiers) {
    const hits = players.filter(test);
    if (hits.length === 1) {
      if (wholeWords(hits[0])) return { status: "found", player: hits[0], candidates: hits };
      return { status: "ambiguous", partial: true, candidates: hits };
    }
    if (hits.length > 1) return { status: "ambiguous", candidates: hits };
  }
  return { status: "none", candidates: similarPlayers(players, typed) };
}

/** Tidy a typed name for saving as a new player: "  ravi  KUMAR " → "Ravi KUMAR" */
export const tidyName = (value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\p{Ll}/u, (c) => c.toUpperCase());
