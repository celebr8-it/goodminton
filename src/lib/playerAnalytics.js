import { buildWeeklyActivity, isCompletedResult, scoreResult } from './analytics.js';
import { playerDisplayName } from './names.js';
import { resolveFormat } from './scoringFormat.js';
import { compareStanding, leagueStandings } from './leagueStandings.js';

export const ratio = (count, total) => total ? count / total : null;
export const timestamp = match => Date.parse(match.end_time) || 0;
export const matchOrder = (a, b) => timestamp(a) - timestamp(b) || a.id.localeCompare(b.id);
const byName = (a, b) => playerDisplayName(a).localeCompare(playerDisplayName(b)) || a.id.localeCompare(b.id);
const members = team => [...new Map((team?.team_members ?? [])
    .filter(member => member.players).map(member => [member.player_id, member.players])).values()];

export function prepareAnalytics(dataset) {
    const tournaments = new Map(dataset.tournaments.map(item => [item.id, { ...item }]));
    const players = new Map();
    if (dataset.self) players.set(dataset.self.id, dataset.self);
    for (const { players: player } of dataset.memberships) {
        if (player) players.set(player.id, player);
    }
    const matches = dataset.matches.filter(isCompletedResult).map(match => {
        const event = tournaments.get(match.tournament_id);
        const format = resolveFormat(event ?? match);
        const a = members(match.team_a);
        const b = members(match.team_b);
        for (const player of [...a, ...b]) players.set(player.id, player);
        return { ...match, a, b, event, group: event ? event.group_id : match.group_id,
            score: scoreResult(match, format), format };
    }).sort(matchOrder);
    // Establish league-only placements before period filters can change the table.
    const byEvent = new Map();
    for (const match of matches) {
        if (match.event?.status !== 'completed') continue;
        if (!byEvent.has(match.event)) byEvent.set(match.event, []);
        byEvent.get(match.event).push(match);
    }
    for (const [event, results] of byEvent) {
        if (results.some(match => match.stage === 'playoff')) continue;
        const teams = new Map();
        for (const match of results) {
            for (const team of [match.team_a, match.team_b]) if (team) teams.set(team.id, team);
        }
        if (results.some(match => !teams.has(match.team_a_id) || !teams.has(match.team_b_id))) continue;
        const [first, second] = leagueStandings([...teams.values()], results);
        if (second && compareStanding(first, second)) event.leagueChampion = first.team;
    }
    return { ...dataset, matches, players: [...players.values()].sort(byName), tournamentsById: tournaments };
}

export function filterResults(matches, params, defaultType = 'all') {
    const group = params.get('group');
    const type = params.get('type') ?? defaultType;
    const weeks = Number(params.get('weeks') ?? 12);
    const eligible = matches.filter(match => (!group || match.group === group) &&
        (type === 'tournaments' ? match.tournament_id : type === 'casual' ? !match.tournament_id : true));
    return [4, 8, 12].includes(weeks) ? buildWeeklyActivity(eligible, weeks).dated : eligible;
}

export function playerSide(match, playerId) {
    if (match.a.some(player => player.id === playerId)) return 'a';
    if (match.b.some(player => player.id === playerId)) return 'b';
    return null;
}

export function playerRecord(matches, playerId) {
    const result = { matches: [], w: 0, sw: 0, sl: 0, pf: 0, pa: 0, outcomes: [],
        close: [0, 0], deciders: [0, 0], comebacks: [0, 0] };
    for (const match of matches) {
        const side = playerSide(match, playerId);
        if (!side) continue;
        const won = match.winner_team_id === match[`team_${side}_id`];
        result.matches.push(match);
        result.outcomes.push(won);
        if (won) result.w++;
        if (!match.score) continue;
        const other = side === 'a' ? 'b' : 'a';
        const sets = match.score.sets;
        for (const set of sets) {
            const a = set[`score_team_${side}`], b = set[`score_team_${other}`];
            result.pf += a;
            result.pa += b;
            if (a > b) result.sw++; else result.sl++;
            if (Math.abs(a - b) <= 2) {
                result.close[1]++;
                if (a > b) result.close[0]++;
            }
        }
        if (match.format.maxSets > 1 && sets.length === match.format.maxSets) {
            result.deciders[1]++;
            if (won) result.deciders[0]++;
        }
        if (match.format.maxSets > 1 && sets[0][`score_team_${side}`] < sets[0][`score_team_${other}`]) {
            result.comebacks[1]++;
            if (won) result.comebacks[0]++;
        }
    }
    const n = result.matches.length;
    return { ...result, n, l: n - result.w, win: ratio(result.w, n), pd: result.pf - result.pa,
        sd: result.sw - result.sl, setRate: ratio(result.sw, result.sw + result.sl),
        pointRate: ratio(result.pf, result.pf + result.pa) };
}

export function relationships(matches, playerId, together) {
    const rows = new Map();
    for (const match of matches) {
        const side = playerSide(match, playerId);
        if (!side) continue;
        const target = together ? side : side === 'a' ? 'b' : 'a';
        const won = match.winner_team_id === match[`team_${side}_id`];
        for (const player of match[target]) {
            if (player.id === playerId) continue;
            const row = rows.get(player.id) ?? { player, n: 0, w: 0 };
            row.n++;
            if (won) row.w++;
            rows.set(player.id, row);
        }
    }
    return [...rows.values()].sort((a, b) => b.n - a.n || b.w - a.w || byName(a.player, b.player));
}

export function buildPlayerRows(matches, players) {
    const matchesByPlayer = new Map();
    for (const match of matches) {
        for (const id of new Set([...match.a, ...match.b].map(player => player.id))) {
            if (!matchesByPlayer.has(id)) matchesByPlayer.set(id, []);
            matchesByPlayer.get(id).push(match);
        }
    }
    return players.filter(player => matchesByPlayer.has(player.id)).map(player => {
        const list = matchesByPlayer.get(player.id);
        const record = playerRecord(list, player.id);
        const distinctEvents = matches => new Set(matches.map(match => match.tournament_id).filter(Boolean)).size;
        const won = match => match.winner_team_id === match[`team_${playerSide(match, player.id)}_id`];
        const playoffs = list.filter(match => match.stage === 'playoff');
        const finals = playoffs.filter(match => match.round_size === 2);
        const league = list.filter(match => match.tournament_id && match.stage !== 'playoff');
        const leagueTitles = distinctEvents(league.filter(match =>
            match.event?.leagueChampion?.id === match[`team_${playerSide(match, player.id)}_id`]));
        const entries = distinctEvents(list), finalWins = finals.filter(won).length, playoffW = playoffs.filter(won).length;
        const titles = finalWins + leagueTitles;
        const partners = relationships(list, player.id, true);
        const favourite = partners[0];
        const days = [...new Set(list.map(timestamp).filter(Boolean).map(time => new Date(time).toISOString().slice(0, 10)))];
        return {
            ...record, player, name: playerDisplayName(player), entries, titles, finals: finals.length,
            seconds: finals.length - finalWins, qualified: distinctEvents(playoffs),
            titleRate: ratio(titles, entries), finalRate: ratio(finalWins, finals.length),
            leagueRate: ratio(league.filter(won).length, league.length), playoffW,
            playoffL: playoffs.length - playoffW, playoffRate: ratio(playoffW, playoffs.length),
            closeRate: ratio(...record.close), deciderRate: ratio(...record.deciders), comebacks: record.comebacks[0],
            recent: record.n >= 5 ? ratio(record.outcomes.slice(-5).filter(Boolean).length, 5) : null,
            partners: partners.length, favourite, topPartner: favourite ? playerDisplayName(favourite.player) : null,
            pairN: favourite?.n ?? null, pairRate: favourite ? ratio(favourite.w, favourite.n) : null,
            firstDay: days[0] ?? null, lastDay: days.at(-1) ?? null, playDays: days.length,
            search: [player, ...partners.map(partner => partner.player)].map(person => playerDisplayName(person).toLocaleLowerCase()),
        };
    });
}
