import { MATCH_STAGE } from './constants.js';

export const percentage = (count, total) => total ? Math.round(count * 100 / total) + '%' : '—';

const isFixture = match => match.status !== 'cancelled' && match.team_a_id && match.team_b_id;
export const isCompletedResult = match => Boolean(isFixture(match) &&
    (match.winner_team_id === match.team_a_id || match.winner_team_id === match.team_b_id));

export function scoreResult(match, format) {
    const sets = [...(match.match_sets ?? [])].sort((a, b) => a.set_number - b.set_number);
    const winningSide = match.winner_team_id === match.team_a_id ? 'a' : 'b';
    if (!sets.length || sets.length > format.maxSets) return null;
    const margins = sets.map(set => set.score_team_a - set.score_team_b);
    const valid = sets.every((set, index) => {
        const { score_team_a: a, score_team_b: b } = set;
        if (set.set_number !== index + 1 || !Number.isInteger(a) || !Number.isInteger(b) || Math.min(a, b) < 0 || a === b) return false;
        const high = Math.max(a, b);
        if (!format.deuce) return high === format.winPoints;
        if (high < format.winPoints || high > format.cap) return false;
        return high === format.winPoints ? Math.abs(a - b) >= 2 : Math.abs(a - b) === 2 || (high === format.cap && Math.abs(a - b) === 1);
    });
    const won = margin => winningSide === 'a' ? margin > 0 : margin < 0;
    if (!valid || margins.filter(won).length !== format.setsToWin || !won(margins.at(-1))) return null;
    return { sets, margins: margins.map(Math.abs), comeback: !won(margins[0]) };
}

export function summarizeTournament(matches, format) {
    const fixtures = matches.filter(isFixture);
    const completed = fixtures.filter(isCompletedResult);
    const scored = completed.map(match => scoreResult(match, format)).filter(Boolean);
    const margins = scored.flatMap(match => match.margins);
    const playoffs = completed.filter(match => match.stage === MATCH_STAGE.PLAYOFF);
    return {
        completed, pending: fixtures.length - completed.length, playoffs,
        final: playoffs.find(match => match.stage === MATCH_STAGE.PLAYOFF && match.round_size === 2),
        scored: scored.length, sets: margins.length,
        points: scored.flatMap(match => match.sets).reduce((sum, set) => sum + set.score_team_a + set.score_team_b, 0),
        close: margins.filter(value => value <= 2).length,
        moderate: margins.filter(value => value >= 3 && value <= 5).length,
        wide: margins.filter(value => value >= 6).length,
        deciders: format.maxSets > 1 ? scored.filter(match => match.sets.length === format.maxSets).length : null,
        comebacks: scored.filter(match => match.comeback).length,
        sweeps: format.maxSets > 1 ? scored.filter(match => match.sets.length === format.setsToWin).length : null,
    };
}

export function summarizeParticipation(matches) {
    const players = new Map();
    const pairs = new Set();
    for (const match of matches) {
        for (const team of [match.team_a, match.team_b]) {
            if (!team) continue;
            const members = [...new Map((team.team_members ?? [])
                .map(member => [member.player_id, member.players])
                .filter(([, player]) => player)).values()];
            if (members.length === 2) pairs.add(members.map(player => player.id).sort().join('/'));
            for (const player of members) {
                if (!players.has(player.id)) players.set(player.id, { player, played: 0, wins: 0, partners: new Map() });
                const row = players.get(player.id);
                row.played++;
                const won = match.winner_team_id === team.id;
                if (won) row.wins++;
                for (const partner of members) {
                    if (player.id === partner.id) continue;
                    const pair = row.partners.get(partner.id) ?? { player: partner, played: 0, wins: 0 };
                    pair.played++;
                    if (won) pair.wins++;
                    row.partners.set(partner.id, pair);
                }
            }
        }
    }
    return { players: [...players.values()], distinctPairs: pairs.size };
}

const weekLength = 7 * 24 * 60 * 60 * 1000;
export function buildWeeklyActivity(matches, weeks, now = new Date()) {
    const monday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(),
        now.getUTCDate() - (now.getUTCDay() + 6) % 7);
    const start = monday - (weeks - 1) * weekLength;
    const series = Array.from({ length: weeks }, (_, index) => ({
        date: new Date(start + index * weekLength), casual: 0, tournaments: 0,
    }));
    const dated = matches.filter(match => {
        const time = Date.parse(match.end_time);
        const index = Math.floor((time - start) / weekLength);
        if (!series[index] || time > now.getTime()) return false;
        series[index][match.tournament_id ? 'tournaments' : 'casual']++;
        return true;
    });
    return { series, dated };
}
