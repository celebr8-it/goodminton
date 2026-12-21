/**
 * Two-player comparisons, computed from season.matches (pure, no I/O).
 *   headToHead(season, a, b)  — matches where a and b were on opposite sides
 *   partnership(season, a, b) — matches where a and b played on the same side
 */

const sideOf = (match, id) => (match.a.includes(id) ? 'a' : match.b.includes(id) ? 'b' : null);
const other = (side) => (side === 'a' ? 'b' : 'a');
const rate = (n, d) => (d > 0 ? n / d : null);

/** Score lines from one side's point of view. */
const orient = (match, side) => ({
    sets: match.sets.map(([x, y]) => (side === 'a' ? [x, y] : [y, x])),
    pf: side === 'a' ? match.totalA : match.totalB,
    pa: side === 'a' ? match.totalB : match.totalA,
});

export function headToHead(season, aId, bId) {
    const log = [];
    const res = {
        meetings: 0,
        a: { wins: 0, points: 0, sets: 0, closeWins: 0, finalsWon: 0, biggestWin: null },
        b: { wins: 0, points: 0, sets: 0, closeWins: 0, finalsWon: 0, biggestWin: null },
        closeGames: 0,
        finals: 0,
    };
    for (const m of season.matches) {
        const sa = sideOf(m, aId);
        const sb = sideOf(m, bId);
        if (!sa || !sb || sa === sb) continue;
        const { sets, pf, pa } = orient(m, sa);
        const aWon = m.winner === sa;
        const winner = aWon ? res.a : res.b;
        res.meetings += 1;
        winner.wins += 1;
        res.a.points += pf;
        res.b.points += pa;
        for (const [x, y] of sets) {
            if (x > y) res.a.sets += 1;
            else if (y > x) res.b.sets += 1;
        }
        if (m.isClose) {
            res.closeGames += 1;
            winner.closeWins += 1;
        }
        if (m.isFinal) {
            res.finals += 1;
            winner.finalsWon += 1;
        }
        const entry = {
            id: m.id,
            date: m.date,
            tournamentName: m.tournamentName,
            stage: m.stage,
            isFinal: m.isFinal,
            aWon,
            sets,
            margin: m.margin,
            aPartners: m[sa].filter((id) => id !== aId),
            bPartners: m[sb].filter((id) => id !== bId),
        };
        if (!winner.biggestWin || m.margin > winner.biggestWin.margin) winner.biggestWin = entry;
        log.push(entry);
    }
    res.log = log.reverse();
    res.form = res.log.slice(0, 6).map((e) => e.aWon);
    return res;
}

/** Win rate of a player in matches where `withoutId` was not on their side. */
function soloRecord(season, id, withoutId) {
    let matches = 0;
    let wins = 0;
    for (const m of season.matches) {
        const s = sideOf(m, id);
        if (!s || m[s].includes(withoutId)) continue;
        matches += 1;
        if (m.winner === s) wins += 1;
    }
    return { matches, wins, winRate: rate(wins, matches) };
}

export function partnership(season, aId, bId) {
    const log = [];
    const res = {
        matches: 0,
        wins: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        closeGames: 0,
        closeWins: 0,
        titles: [],
        runnerUps: [],
        bestWin: null,
        longestStreak: 0,
    };
    let streak = 0;
    const tournaments = new Set();
    for (const m of season.matches) {
        const s = sideOf(m, aId);
        if (!s || !m[s].includes(bId)) continue;
        const { sets, pf, pa } = orient(m, s);
        const won = m.winner === s;
        res.matches += 1;
        tournaments.add(m.tournamentId);
        if (won) res.wins += 1;
        res.pointsFor += pf;
        res.pointsAgainst += pa;
        if (m.isClose) {
            res.closeGames += 1;
            if (won) res.closeWins += 1;
        }
        if (m.isFinal) (won ? res.titles : res.runnerUps).push({ tournamentName: m.tournamentName, date: m.date });
        streak = won ? streak + 1 : 0;
        res.longestStreak = Math.max(res.longestStreak, streak);
        const entry = {
            id: m.id,
            date: m.date,
            tournamentName: m.tournamentName,
            stage: m.stage,
            isFinal: m.isFinal,
            won,
            sets,
            margin: m.margin,
            opponents: m[other(s)],
        };
        if (won && (!res.bestWin || m.margin > res.bestWin.margin)) res.bestWin = entry;
        log.push(entry);
    }
    res.losses = res.matches - res.wins;
    res.tournaments = tournaments.size;
    res.winRate = rate(res.wins, res.matches);
    res.closeWinRate = rate(res.closeWins, res.closeGames);
    res.aSolo = soloRecord(season, aId, bId);
    res.bSolo = soloRecord(season, bId, aId);
    const soloRates = [res.aSolo.winRate, res.bSolo.winRate].filter((r) => r != null);
    res.chemistry =
        res.winRate != null && soloRates.length > 0
            ? res.winRate - soloRates.reduce((x, y) => x + y, 0) / soloRates.length
            : null;
    res.log = log.reverse();
    return res;
}

/** The people a player has faced most, for quick picks in the versus screen. */
export function frequentOpponents(season, id, limit = 4) {
    const counts = new Map();
    for (const m of season.matches) {
        const s = sideOf(m, id);
        if (!s) continue;
        for (const opp of m[other(s)]) counts.set(opp, (counts.get(opp) || 0) + 1);
    }
    return [...counts.entries()]
        .sort((x, y) => y[1] - x[1])
        .slice(0, limit)
        .map(([oppId, n]) => ({ id: oppId, matches: n }));
}

/** Last `n` results for every player (true = win), oldest first. */
export function recentForm(season, n = 5) {
    const form = new Map();
    for (const m of season.matches) {
        for (const side of ['a', 'b']) {
            for (const id of m[side]) {
                const list = form.get(id) || [];
                list.push(m.winner === side);
                if (list.length > n) list.shift();
                form.set(id, list);
            }
        }
    }
    return form;
}
