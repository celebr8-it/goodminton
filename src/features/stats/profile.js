/**
 * One player's season, shaped for the player card. Pure function of the
 * season object from computeSeason() plus (optionally) the belts from
 * computeTitles(), so it is cheap to test and has no I/O.
 *
 * Same rules as the rest of features/stats: decided matches in non-archived
 * tournaments, a close game is decided by CLOSE_GAME_MARGIN points or fewer,
 * a cup is a won final.
 */

import { computeTitles } from './titles.js';

export const TREND_WINDOW = 5; // smallest rolling window, for newer players
export const TREND_WINDOW_MAX = 15;

/** Rolling-window size for a player's trend line: about a tenth of their
 *  matches, kept between 5 and 15. A 5-match window only moves in 20% steps,
 *  which turns a long season into a jagged seismograph; a wider window keeps
 *  the shape of the season readable. */
export const trendWindow = (matches) => Math.min(TREND_WINDOW_MAX, Math.max(TREND_WINDOW, Math.round(matches / 10)));
export const FORM_LENGTH = 10;
export const RECENT_LENGTH = 8;
export const SMALL_SAMPLE = 5; // fewer meetings than this reads "small sample"

const rate = (n, d) => (d > 0 ? n / d : null);
const sideOf = (match, id) => (match.a.includes(id) ? 'a' : match.b.includes(id) ? 'b' : null);

/** What a player achieved in one event, best result first. */
export const EVENT_RESULTS = ['cup', 'runner-up', 'playoffs', 'league'];

/**
 * @param {object} season       computeSeason() output
 * @param {string} playerId
 * @param {{ titles?: Array }} [options] reuse computeTitles(season) if you already have it
 * @returns {object|null} null when the player has no decided match this season
 */
export function playerProfile(season, playerId, { titles } = {}) {
    const player = season.playersById.get(playerId);
    if (!player) return null;

    const mine = [];
    for (const m of season.matches) {
        const side = sideOf(m, playerId);
        if (side) mine.push({ m, side, won: m.winner === side });
    }

    // ---- form and trend -------------------------------------------------
    const outcomes = mine.map((x) => x.won);
    const form = outcomes.slice(-FORM_LENGTH);
    const windowSize = trendWindow(outcomes.length);
    const trend = [];
    for (let i = windowSize; i <= outcomes.length; i += 1) {
        trend.push(outcomes.slice(i - windowSize, i).filter(Boolean).length / windowSize);
    }

    // ---- league v playoffs ------------------------------------------------
    let leagueW = 0;
    let leagueN = 0;
    let playoffW = 0;
    let playoffN = 0;
    for (const { m, won } of mine) {
        if (m.stage === 'playoff') {
            playoffN += 1;
            if (won) playoffW += 1;
        } else {
            leagueN += 1;
            if (won) leagueW += 1;
        }
    }
    const leagueRate = rate(leagueW, leagueN);
    const playoffRate = rate(playoffW, playoffN);
    const bigMatch =
        leagueRate == null || playoffRate == null || playoffN < 3
            ? null
            : playoffRate - leagueRate >= 0.08
                ? 'rises'
                : leagueRate - playoffRate >= 0.08
                    ? 'fades'
                    : 'steady';

    // ---- season path: one stop per event played ----------------------------
    const byEvent = new Map();
    for (const { m, won } of mine) {
        const row = byEvent.get(m.tournamentId) || {
            id: m.tournamentId,
            name: m.tournamentName,
            date: m.date,
            matches: 0,
            wins: 0,
            playoffs: false,
            final: null,
        };
        row.matches += 1;
        if (won) row.wins += 1;
        if (m.stage === 'playoff') row.playoffs = true;
        if (m.isFinal) row.final = won ? 'won' : 'lost';
        byEvent.set(m.tournamentId, row);
    }
    const path = season.tournaments
        .filter((t) => byEvent.has(t.id))
        .map((t) => {
            const row = byEvent.get(t.id);
            const result = row.final === 'won' ? 'cup' : row.final === 'lost' ? 'runner-up' : row.playoffs ? 'playoffs' : 'league';
            return { ...row, losses: row.matches - row.wins, result };
        });
    const resultCounts = Object.fromEntries(EVENT_RESULTS.map((r) => [r, path.filter((p) => p.result === r).length]));

    // ---- people -----------------------------------------------------------
    const opponents = mine.reduce((map, { m, side, won }) => {
        for (const id of m[side === 'a' ? 'b' : 'a']) {
            const row = map.get(id) || { id, matches: 0, wins: 0 };
            row.matches += 1;
            if (won) row.wins += 1;
            map.set(id, row);
        }
        return map;
    }, new Map());
    const nameOf = (id) => season.playersById.get(id)?.name || 'Unknown player';
    const opponentList = [...opponents.values()]
        .map((o) => ({ ...o, name: nameOf(o.id), losses: o.matches - o.wins, winRate: rate(o.wins, o.matches), small: o.matches < SMALL_SAMPLE }))
        .sort((a, b) => b.matches - a.matches || b.wins - a.wins || a.name.localeCompare(b.name));
    const partnerList = player.partners.map((p) => ({ ...p, winRate: rate(p.wins, p.matches), small: p.matches < SMALL_SAMPLE }));

    // ---- recent matches, from this player's side --------------------------
    const recent = mine
        .slice(-RECENT_LENGTH)
        .reverse()
        .map(({ m, side, won }) => ({
            id: m.id,
            date: m.date,
            tournamentName: m.tournamentName,
            stage: m.stage,
            isFinal: m.isFinal,
            won,
            margin: m.margin,
            isClose: m.isClose,
            sets: m.sets.map(([x, y]) => (side === 'a' ? [x, y] : [y, x])),
            partners: m[side].filter((id) => id !== playerId),
            opponents: m[side === 'a' ? 'b' : 'a'],
        }));

    // ---- belts held right now ----------------------------------------------
    const belts = (titles || computeTitles(season))
        .map((t, index) => ({ ...t, index }))
        .filter((t) => t.holders.some((h) => h.ids.includes(playerId)))
        .map((t) => ({ key: t.key, name: t.name, index: t.index, display: t.holders.find((h) => h.ids.includes(playerId)).display }));

    return {
        player,
        attendance: rate(player.tournaments, season.totals.tournaments),
        form,
        trend,
        trendWindow: windowSize,
        currentStreak: player.currentStreak,
        split: { leagueW, leagueN, leagueRate, playoffW, playoffN, playoffRate, bigMatch },
        path,
        resultCounts,
        partners: partnerList,
        opponents: opponentList,
        recent,
        belts,
    };
}
