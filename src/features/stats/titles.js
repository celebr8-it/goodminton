/**
 * The belts: ten titles, each held by whoever leads that stat in the live
 * season right now. Pure function of the season object.
 *
 * Each title returns { key, name, blurb, rule, holders[], challenger }.
 * Holders are every entry tied for first; the challenger is the best entry
 * that is not tied for first. An entry is { ids, value, display, sub? }.
 */

import { formatRecord } from '../../lib/record.js';

export const RATE_MIN_MATCHES = 20;
export const CLOSE_MIN = 8;
export const DUO_MIN = 8;

const pct = (v) => `${Math.round(v * 100)}%`;
const one = (v) => v.toFixed(1);

function rankPlayers(players, valueOf, display, { filter = () => true, sub, lowerIsBetter = false, atOf } = {}) {
    return players
        .filter(filter)
        .map((p) => ({ ids: [p.id], value: valueOf(p), p }))
        .filter((e) => e.value != null && Number.isFinite(e.value))
        .sort((x, y) => (lowerIsBetter ? x.value - y.value : y.value - x.value) || y.p.matches - x.p.matches)
        .map((e) => ({ ids: e.ids, value: e.value, display: display(e.value, e.p), sub: sub?.(e.p), at: atOf?.(e.p) }));
}

function biggestWins(season) {
    return season.matches
        .map((m) => {
            const won = m.winner;
            const lost = won === 'a' ? 'b' : 'a';
            return {
                ids: m[won],
                value: m.margin,
                at: `${m.date}|${m.at}`,
                display: `+${m.margin}`,
                sub: { against: m[lost], tournamentName: m.tournamentName, sets: m.sets.map(([x, y]) => (won === 'a' ? [x, y] : [y, x])) },
            };
        })
        .filter((e) => e.ids.length > 0)
        .sort((x, y) => y.value - x.value);
}

function duos(season) {
    const pairs = new Map();
    for (const m of season.matches) {
        for (const side of ['a', 'b']) {
            const team = m[side];
            if (team.length !== 2) continue;
            const key = [...team].sort().join('|');
            const row = pairs.get(key) || { ids: [...team].sort(), matches: 0, wins: 0 };
            row.matches += 1;
            if (m.winner === side) row.wins += 1;
            pairs.set(key, row);
        }
    }
    return [...pairs.values()]
        .filter((r) => r.matches >= DUO_MIN)
        .map((r) => ({ ids: r.ids, value: r.wins / r.matches, display: pct(r.wins / r.matches), sub: `${formatRecord(r.wins, r.matches - r.wins)} together`, matches: r.matches }))
        .sort((x, y) => y.value - x.value || y.matches - x.matches);
}

const keyOf = (e) => [...e.ids].sort().join('|');

/**
 * Top value wins the belt. Ties on a dated feat (a streak, a margin) go to
 * whoever got there first, like a real belt: you have to beat it, not equal
 * it. Undated ties share the belt. The same people never appear twice.
 */
function crown(entries) {
    const seen = new Set();
    const unique = entries.filter((e) => {
        const k = keyOf(e);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
    if (unique.length === 0) return { holders: [], challenger: null, matchedBy: 0 };
    const top = unique[0].value;
    let tied = unique.filter((e) => e.value === top);
    let matchedBy = 0;
    if (tied.length > 1 && tied.every((e) => e.at)) {
        tied = [...tied].sort((x, y) => String(x.at).localeCompare(String(y.at)));
        matchedBy = tied.length - 1;
        tied = tied.slice(0, 1);
    }
    // The challenger is someone else: not tied, and not sharing a holder.
    const holderIds = new Set(tied.flatMap((e) => e.ids));
    const challenger = unique.find((e) => e.value !== top && !e.ids.some((id) => holderIds.has(id))) || null;
    return { holders: tied, challenger, matchedBy };
}

export function computeTitles(season) {
    const players = season.players;
    const regular = (p) => p.matches >= RATE_MIN_MATCHES;

    const defs = [
        {
            key: 'silverware',
            name: 'The Silverware',
            blurb: 'Most cups lifted this season.',
            rule: 'Won finals',
            entries: rankPlayers(players.filter((p) => p.titles.length > 0), (p) => p.titles.length, (v) => `${v} ${v === 1 ? 'cup' : 'cups'}`, {
                sub: (p) => (p.runnerUps.length ? `Plus ${p.runnerUps.length} ${p.runnerUps.length === 1 ? 'final' : 'finals'} lost` : null),
            }),
        },
        {
            key: 'machine',
            name: 'The Machine',
            blurb: 'Best win rate. Wins like it is a chore.',
            rule: `Win rate, ${RATE_MIN_MATCHES}+ matches`,
            entries: rankPlayers(players, (p) => p.winRate, (v) => pct(v), { filter: regular, sub: (p) => formatRecord(p.wins, p.losses) }),
        },
        {
            key: 'ice',
            name: 'Ice in the Veins',
            blurb: 'Best record when it is 19-all.',
            rule: `Close-game win rate, ${CLOSE_MIN}+ nail-biters`,
            entries: rankPlayers(players, (p) => p.closeWinRate, (v) => pct(v), {
                filter: (p) => p.closeGames >= CLOSE_MIN,
                sub: (p) => `${p.closeWins} of ${p.closeGames} close ones`,
            }),
        },
        {
            key: 'lungs',
            name: 'Iron Lungs',
            blurb: 'Played more matches than anyone.',
            rule: 'Matches played',
            entries: rankPlayers(players, (p) => p.matches, (v) => `${v} matches`, { sub: (p) => `${p.tournaments} tournaments` }),
        },
        {
            key: 'smash',
            name: 'Smash Factory',
            blurb: 'Most points scored per match.',
            rule: `Points per match, ${RATE_MIN_MATCHES}+ matches`,
            entries: rankPlayers(players, (p) => p.pointsFor / p.matches, (v) => `${one(v)} a match`, {
                filter: regular,
                sub: (p) => `${p.pointsFor.toLocaleString('en-GB')} points in all`,
            }),
        },
        {
            key: 'wall',
            name: 'The Brick Wall',
            blurb: 'Gives away the fewest points per match.',
            rule: `Points conceded per match, ${RATE_MIN_MATCHES}+ matches`,
            entries: rankPlayers(players, (p) => p.pointsAgainst / p.matches, (v) => `${one(v)} a match`, {
                filter: regular,
                lowerIsBetter: true,
                sub: (p) => `${p.pointsAgainst.toLocaleString('en-GB')} conceded`,
            }),
        },
        {
            key: 'fire',
            name: 'On Fire',
            blurb: 'Longest winning run of the season.',
            rule: 'Wins in a row',
            entries: rankPlayers(players, (p) => p.longestWinStreak, (v) => `${v} in a row`, {
                filter: (p) => p.longestWinStreak > 0,
                atOf: (p) => p.longestWinStreakAt,
                sub: (p) => (p.currentStreak?.won && p.currentStreak.length >= 3 ? `On ${p.currentStreak.length} right now` : null),
            }),
        },
        {
            key: 'bulldozer',
            name: 'The Bulldozer',
            blurb: 'Biggest winning margin in a single match.',
            rule: 'Points won by, one match',
            entries: biggestWins(season),
        },
        {
            key: 'butterfly',
            name: 'Social Butterfly',
            blurb: 'Partnered the most different people.',
            rule: 'Different partners',
            entries: rankPlayers(players, (p) => p.partnerCount, (v) => `${v} partners`),
        },
        {
            key: 'duo',
            name: 'Dynamic Duo',
            blurb: 'The pair that wins most often together.',
            rule: `Pair win rate, ${DUO_MIN}+ matches together`,
            entries: duos(season),
        },
    ];

    return defs.map(({ entries, ...def }) => ({ ...def, ...crown(entries) }));
}
