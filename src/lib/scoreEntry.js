/**
 * Score entry rules, shared by the match page and the inline editor on the
 * tournament page. Pure functions: no React, no Supabase.
 *
 * A draft is one { a, b } pair of strings per possible set, as typed.
 */

import { resolveFormat } from "./scoringFormat.js";

/** '' → null, '15' → 15 */
export const toNumber = (value) => (value === "" || value == null ? null : parseInt(value, 10));

export const emptySets = (count) => Array.from({ length: count }, () => ({ a: "", b: "" }));

/** Saved match_sets → a draft sized for the format */
export function draftFromMatch(match, maxSets) {
  const sets = emptySets(maxSets);
  [...(match?.match_sets || [])]
    .sort((x, y) => x.set_number - y.set_number)
    .slice(0, maxSets)
    .forEach((s, i) => {
      sets[i] = { a: String(s.score_team_a), b: String(s.score_team_b) };
    });
  return sets;
}

/**
 * The scoring rules for one match. Playoff matches are flexible: the group
 * often plays knockouts longer than the league (to 21 in a 15-point event),
 * so they skip the cap and deuce checks.
 */
export const scoringFor = (config, match) =>
  match?.stage === "playoff" ? { ...config, playoff: true } : config;

/**
 * Check one set against the format. Errors block saving (impossible under the
 * rules); warnings flag scores that break deuce etiquette but are allowed.
 * Playoffs (config.playoff) accept any untied score once the winner reaches
 * the target: 21–19, 23–21 or 30–28 in a 15-point event all save.
 */
export function validateSetScore(scoreA, scoreB, config) {
  const { winPoints, deuce, cap } = resolveFormat(config);
  const errors = [];
  const warnings = [];

  if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB)) {
    errors.push("Enter both scores");
  } else if (scoreA < 0 || scoreB < 0) {
    errors.push("Scores cannot be negative");
  } else if (scoreA === scoreB) {
    errors.push("A set can't end in a tie");
  } else {
    const winner = Math.max(scoreA, scoreB);
    const loser = Math.min(scoreA, scoreB);

    if (config?.playoff) {
      if (winner < winPoints) errors.push(`The set winner needs at least ${winPoints} points`);
    } else if (winner < winPoints) {
      errors.push(`The set winner needs ${winPoints} points`);
    } else if (!deuce && winner > winPoints) {
      errors.push(`No deuce in this format: the set ends at ${winPoints}`);
    } else if (deuce && winner > cap) {
      errors.push(`Scores are capped at ${cap}`);
    } else if (deuce) {
      const standard =
        (winner === winPoints && loser <= winPoints - 2) ||
        winner - loser === 2 ||
        (winner === cap && loser === cap - 1);
      if (!standard) {
        warnings.push(
          winner === winPoints
            ? `At ${winPoints - 1}-all you need a 2-point lead (e.g. ${winPoints + 1}–${winPoints - 1})`
            : `After ${winPoints - 1}-all the set is won by exactly 2 (or ${cap}–${cap - 1}), please double-check`
        );
      }
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * The opponent's score when the typed score can only be the loser's,
 * e.g. 15 → 21 and 20 → 22 for 21-point sets with deuce. Winning scores are ambiguous.
 */
export function suggestOpponentScore(score, config) {
  const { winPoints, deuce } = resolveFormat(config);
  if (!Number.isInteger(score) || score < 0) return null;
  if (!deuce) return score < winPoints ? winPoints : null;
  if (score <= winPoints - 2) return winPoints;
  if (score === winPoints - 1) return winPoints + 1;
  return null;
}

/**
 * Which set rows to show (set 3 only at 1–1), per-set validation, and what
 * saving would do.
 */
export function buildEntry(draft, config) {
  const format = resolveFormat(config);
  const rows = [];
  let winsA = 0;
  let winsB = 0;

  for (let i = 0; i < format.maxSets; i++) {
    const raw = draft[i] || { a: "", b: "" };
    const a = toNumber(raw.a);
    const b = toNumber(raw.b);
    const filled = a !== null && b !== null;
    const empty = a === null && b === null;
    const validation = filled ? validateSetScore(a, b, config) : null;
    rows.push({ index: i, a, b, filled, empty, validation });

    if (!filled || !validation.isValid) break;
    if (a > b) winsA++;
    else winsB++;
    if (winsA >= format.setsToWin || winsB >= format.setsToWin) break;
  }

  const blocking = rows.some((r) => (!r.filled && !r.empty) || (r.filled && !r.validation.isValid));
  const sets = rows.filter((r) => r.filled).map((r) => ({ a: r.a, b: r.b }));
  const winner = winsA >= format.setsToWin ? "a" : winsB >= format.setsToWin ? "b" : null;

  return { rows, sets, winner, winsA, winsB, blocking, format };
}

/** Keep only digits, at most two of them */
export const cleanScore = (raw) => String(raw ?? "").replace(/\D/g, "").slice(0, 2);

/** Set one box in a draft */
export const setField = (draft, setIndex, side, value) =>
  draft.map((s, i) => (i === setIndex ? { ...s, [side]: value } : s));

/**
 * Leaving a box (Enter, or two digits typed): if the opponent's box is still
 * empty and the typed score can only be the loser's, fill in the winner's.
 * Returns the new draft.
 */
export function autofillOpponent(draft, setIndex, side, value, config) {
  const other = side === "a" ? "b" : "a";
  const current = draft[setIndex] || { a: "", b: "" };
  if (current[other] !== "") return draft;
  const suggestion = suggestOpponentScore(toNumber(value), config);
  return suggestion === null ? draft : setField(draft, setIndex, other, String(suggestion));
}

/** "Lost to … 15–21"-style hint for the rules line under the boxes */
export function autofillHint(config) {
  const { deuce, winPoints } = resolveFormat(config);
  if (config?.playoff) {
    return `Type the losing score and we fill in ${winPoints}. Playing longer? Any score past ${winPoints} is fine in playoffs.`;
  }
  return deuce
    ? `Type the losing score: up to ${winPoints - 2} fills in ${winPoints}, ${winPoints - 1} fills in ${winPoints + 1}.`
    : `Type the losing score and we fill in ${winPoints} for the winner.`;
}

/** Same sets as already saved? (nothing to save) */
export function sameAsSaved(sets, match) {
  const saved = [...(match?.match_sets || [])].sort((x, y) => x.set_number - y.set_number);
  return (
    saved.length === sets.length &&
    saved.every((s, i) => s.score_team_a === sets[i].a && s.score_team_b === sets[i].b)
  );
}
