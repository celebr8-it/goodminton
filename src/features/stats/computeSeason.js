/**
 * Season stats engine — pure functions, no React, no Supabase.
 *
 * Input is the raw rows from seasonRepository.fetchSeasonRaw(); output is a
 * plain object the recap, the home page and the future analytics dashboard
 * all read from. Definitions match the 2026 stats sheet:
 *   - only decided matches (winner set) in non-archived tournaments count
 *   - points are summed across all sets of a match
 *   - a close game is a match decided by 3 points or fewer (total points)
 *   - a title is a won final (playoff match with round_size 2), a runner-up a lost one
 *   - score rate = points for / (points for + points against)
 */

export const CLOSE_GAME_MARGIN = 3;

const pct = (n, d) => (d > 0 ? n / d : null);

const emptyPlayer = (player) => ({
    id: player.id,
    name: player.name,
    tournamentIds: new Set(),
    playoffTournamentIds: new Set(),
    matches: 0,
    wins: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    closeGames: 0,
    closeWins: 0,
    leagueMatches: 0,
    leagueWins: 0,
    playoffMatches: 0,
    playoffWins: 0,
    titles: [],
    runnerUps: [],
    bestWin: null,
    worstLoss: null,
    partners: new Map(),
    opponents: new Map(),
    firstPlayed: null,
    lastPlayed: null,
});

const bump = (map, id, won) => {
    const row = map.get(id) || { id, matches: 0, wins: 0 };
    row.matches += 1;
    if (won) row.wins += 1;
    map.set(id, row);
};

/**
 * @param {{ year:number, tournaments:Array, teams:Array, matches:Array, players:Array }} raw
 */
export function computeSeason(raw) {
    const tournamentsById = new Map(raw.tournaments.map((t) => [t.id, t]));
    const playersById = new Map(
        raw.players.map((p) => [p.id, { id: p.id, name: displayName(p), raw: p }])
    );
    const membersByTeam = new Map(
        raw.teams.map((team) => [team.id, (team.team_members || []).map((tm) => tm.player_id)])
    );
    const teamsById = new Map(raw.teams.map((team) => [team.id, team]));

    const stats = new Map();
    const statFor = (playerId) => {
        if (!stats.has(playerId)) {
            const player = playersById.get(playerId) || { id: playerId, name: 'Unknown player' };
            stats.set(playerId, emptyPlayer(player));
        }
        return stats.get(playerId);
    };

    let decidedMatches = 0;
    let closeGamesTotal = 0;
    const matchLog = [];

    for (const match of raw.matches) {
        if (!match.winner_team_id) continue;
        const tournament = tournamentsById.get(match.tournament_id);
        if (!tournament) continue;
        decidedMatches += 1;

        const sets = match.match_sets || [];
        const totalA = sets.reduce((sum, s) => sum + (s.score_team_a || 0), 0);
        const totalB = sets.reduce((sum, s) => sum + (s.score_team_b || 0), 0);
        const isClose = Math.abs(totalA - totalB) <= CLOSE_GAME_MARGIN;
        if (isClose) closeGamesTotal += 1;
        const isPlayoff = match.stage === 'playoff';
        const isFinal = isPlayoff && match.round_size === 2;
        const date = tournament.created_at;
        const orderedSets = sets
            .slice()
            .sort((x, y) => x.set_number - y.set_number)
            .filter((set) => (set.score_team_a || 0) + (set.score_team_b || 0) > 0)
            .map((set) => [set.score_team_a || 0, set.score_team_b || 0]);
        matchLog.push({
            id: match.id,
            at: match.created_at || date,
            date,
            tournamentId: tournament.id,
            tournamentName: tournament.name.trim(),
            stage: match.stage,
            roundSize: match.round_size,
            isFinal,
            a: membersByTeam.get(match.team_a_id) || [],
            b: membersByTeam.get(match.team_b_id) || [],
            sets: orderedSets,
            totalA,
            totalB,
            winner: match.winner_team_id === match.team_a_id ? 'a' : 'b',
            margin: Math.abs(totalA - totalB),
            isClose,
        });

        for (const side of ['a', 'b']) {
            const teamId = side === 'a' ? match.team_a_id : match.team_b_id;
            const oppTeamId = side === 'a' ? match.team_b_id : match.team_a_id;
            const mine = membersByTeam.get(teamId) || [];
            const theirs = membersByTeam.get(oppTeamId) || [];
            const won = match.winner_team_id === teamId;
            const pf = side === 'a' ? totalA : totalB;
            const pa = side === 'a' ? totalB : totalA;

            for (const playerId of mine) {
                const s = statFor(playerId);
                s.tournamentIds.add(tournament.id);
                s.matches += 1;
                if (won) s.wins += 1;
                s.pointsFor += pf;
                s.pointsAgainst += pa;
                if (isClose) {
                    s.closeGames += 1;
                    if (won) s.closeWins += 1;
                }
                if (isPlayoff) {
                    s.playoffTournamentIds.add(tournament.id);
                    s.playoffMatches += 1;
                    if (won) s.playoffWins += 1;
                } else {
                    s.leagueMatches += 1;
                    if (won) s.leagueWins += 1;
                }
                if (isFinal) {
                    const entry = { tournamentId: tournament.id, tournamentName: tournament.name.trim(), date };
                    (won ? s.titles : s.runnerUps).push(entry);
                }

                const margin = pf - pa;
                const detail = {
                    matchId: match.id,
                    margin: Math.abs(margin),
                    score: sets
                        .slice()
                        .sort((x, y) => x.set_number - y.set_number)
                        .map((set) =>
                            side === 'a'
                                ? [set.score_team_a, set.score_team_b]
                                : [set.score_team_b, set.score_team_a]
                        ),
                    opponentIds: theirs,
                    partnerIds: mine.filter((id) => id !== playerId),
                    opponentTeamName: teamsById.get(oppTeamId)?.name?.trim() || null,
                    tournamentId: tournament.id,
                    tournamentName: tournament.name.trim(),
                    stage: match.stage,
                    roundSize: match.round_size,
                };
                if (won && (!s.bestWin || detail.margin > s.bestWin.margin)) s.bestWin = detail;
                if (!won && (!s.worstLoss || detail.margin > s.worstLoss.margin)) s.worstLoss = detail;

                for (const partnerId of mine) {
                    if (partnerId !== playerId) bump(s.partners, partnerId, won);
                }
                for (const oppId of theirs) bump(s.opponents, oppId, won);

                if (!s.firstPlayed || date < s.firstPlayed) s.firstPlayed = date;
                if (!s.lastPlayed || date > s.lastPlayed) s.lastPlayed = date;
            }
        }
    }

    // Play order: tournament date first (match rows can be entered or backfilled later), then entry order
    matchLog.sort(
        (x, y) =>
            String(x.date).localeCompare(String(y.date)) ||
            String(x.at).localeCompare(String(y.at)) ||
            String(x.id).localeCompare(String(y.id))
    );
    const streaks = computeStreaks(matchLog);

    const players = [...stats.values()].map((s) => ({ ...finalizePlayer(s, playersById), ...streaks.get(s.id) }));

    // League-wide ranks (1 = best) for a few headline numbers
    const rankBy = (key, valueOf) => {
        const sorted = [...players].sort((a, b) => valueOf(b) - valueOf(a));
        sorted.forEach((p, index) => {
            const prev = sorted[index - 1];
            p.ranks[key] = prev && valueOf(prev) === valueOf(p) ? prev.ranks[key] : index + 1;
        });
    };
    rankBy('wins', (p) => p.wins);
    rankBy('titles', (p) => p.titles.length);
    rankBy('matches', (p) => p.matches);
    rankBy('pointsFor', (p) => p.pointsFor);

    players.sort((a, b) => b.matches - a.matches || b.wins - a.wins || a.name.localeCompare(b.name));
    players.forEach((p) => {
        p.persona = pickPersona(p, raw.tournaments.length);
    });

    const champions = raw.tournaments
        .map((t) => ({ tournament: t, final: raw.matches.find((m) => m.tournament_id === t.id && m.stage === 'playoff' && m.round_size === 2 && m.winner_team_id) }))
        .filter((row) => row.final);

    return {
        year: raw.year,
        totals: {
            tournaments: raw.tournaments.length,
            matches: decidedMatches,
            closeGames: closeGamesTotal,
            players: players.length,
            finals: champions.length,
        },
        tournaments: raw.tournaments
            .slice()
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map((t) => ({ id: t.id, name: t.name.trim(), date: t.created_at })),
        players,
        playersById: new Map(players.map((p) => [p.id, p])),
        /** Every decided match, oldest first. Sides are arrays of player ids. */
        matches: matchLog,
    };
}

/** Longest run of wins in the season, and the run each player is on now. */
function computeStreaks(matchLog) {
    const out = new Map();
    const get = (id) => {
        if (!out.has(id)) out.set(id, { longestWinStreak: 0, longestWinStreakAt: null, currentStreak: { won: true, length: 0 } });
        return out.get(id);
    };
    for (const m of matchLog) {
        for (const side of ['a', 'b']) {
            const won = m.winner === side;
            for (const id of m[side]) {
                const row = get(id);
                const cur = row.currentStreak;
                row.currentStreak = cur.length > 0 && cur.won === won ? { won, length: cur.length + 1 } : { won, length: 1 };
                if (won && row.currentStreak.length > row.longestWinStreak) {
                    row.longestWinStreak = row.currentStreak.length;
                    row.longestWinStreakAt = `${m.date}|${m.at}`;
                }
            }
        }
    }
    return out;
}

function finalizePlayer(s, playersById) {
    const nameOf = (id) => playersById.get(id)?.name || 'Unknown player';
    const withNames = (rows) => rows.map((row) => ({ ...row, name: nameOf(row.id), losses: row.matches - row.wins }));

    const partners = withNames([...s.partners.values()]).sort(
        (a, b) => b.matches - a.matches || b.wins - a.wins || a.name.localeCompare(b.name)
    );
    const opponents = withNames([...s.opponents.values()]);

    // Best duo: highest win rate with at least 5 matches together
    const bestDuo = partners
        .filter((p) => p.matches >= 5)
        .sort((a, b) => b.wins / b.matches - a.wins / a.matches || b.matches - a.matches)[0] || null;

    // Nemesis: has the better head-to-head and beat this player the most
    const nemesis = opponents
        .filter((o) => o.losses >= 2 && o.losses > o.wins)
        .sort((a, b) => b.losses - a.losses || (b.losses - b.wins) - (a.losses - a.wins) || a.name.localeCompare(b.name))[0] || null;

    // Favourite victim: lost the head-to-head and was beaten the most
    const victim = opponents
        .filter((o) => o.wins >= 2 && o.wins > o.losses)
        .sort((a, b) => b.wins - a.wins || (b.wins - b.losses) - (a.wins - a.losses) || a.name.localeCompare(b.name))[0] || null;

    const describe = (detail) =>
        detail && {
            ...detail,
            opponents: detail.opponentIds.map(nameOf),
            partners: detail.partnerIds.map(nameOf),
        };

    return {
        id: s.id,
        name: s.name,
        tournaments: s.tournamentIds.size,
        tournamentIds: [...s.tournamentIds],
        playoffsReached: s.playoffTournamentIds.size,
        matches: s.matches,
        wins: s.wins,
        losses: s.matches - s.wins,
        winRate: pct(s.wins, s.matches),
        leagueWinRate: pct(s.leagueWins, s.leagueMatches),
        playoffWins: s.playoffWins,
        playoffLosses: s.playoffMatches - s.playoffWins,
        pointsFor: s.pointsFor,
        pointsAgainst: s.pointsAgainst,
        pointDiff: s.pointsFor - s.pointsAgainst,
        scoreRate: pct(s.pointsFor, s.pointsFor + s.pointsAgainst),
        closeGames: s.closeGames,
        closeWins: s.closeWins,
        closeWinRate: pct(s.closeWins, s.closeGames),
        titles: s.titles.sort((a, b) => a.date.localeCompare(b.date)),
        runnerUps: s.runnerUps.sort((a, b) => a.date.localeCompare(b.date)),
        finals: s.titles.length + s.runnerUps.length,
        bestWin: describe(s.bestWin),
        worstLoss: describe(s.worstLoss),
        partnerCount: partners.length,
        partners,
        favouritePartner: partners[0] || null,
        bestDuo,
        nemesis,
        victim,
        firstPlayed: s.firstPlayed,
        lastPlayed: s.lastPlayed,
        ranks: {},
    };
}

/**
 * One playful label per player. First rule that matches wins, so the order
 * goes from rarest to most common. Everyone gets something.
 */
export function pickPersona(p, tournamentCount) {
    const rules = [
        [p.titles.length >= 4, 'The Collector', 'Cups on the shelf, more on the way.'],
        [p.winRate >= 0.62 && p.matches >= 20, 'The Machine', 'Wins like it is a chore.'],
        [p.closeGames >= 10 && p.closeWinRate >= 0.6, 'Ice in the Veins', 'At 19–19, everyone wants to be you.'],
        [p.titles.length > 0 && p.titles.length === p.finals && p.finals >= 2, 'Big-Game Player', 'Reached the final, won the final. Every time.'],
        [p.runnerUps.length >= 2 && p.runnerUps.length > p.titles.length, 'Always the Bridesmaid', 'So many finals. So many speeches for someone else.'],
        [p.tournaments >= Math.ceil(tournamentCount * 0.75), 'The Regular', 'The venue staff know you by name.'],
        [p.partnerCount >= 12, 'Social Butterfly', 'Partnered half the group. Nobody escapes.'],
        [p.closeGames >= 8 && p.closeWinRate < 0.4, 'Heartbreak Specialist', 'Lost by two? Classic.'],
        [p.titles.length > 0, 'Cup Winner', 'Got your name on the sheet in red.'],
        [true, 'The Grinder', 'Turned up, ran around, had a laugh.'],
    ];
    const [, title, line] = rules.find(([ok]) => ok);
    return { title, line };
}

export function displayName(player) {
    return player?.full_name?.trim() || player?.email?.split('@')[0] || 'Player';
}
