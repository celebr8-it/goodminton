/**
 * A tiny hand-checked season for the stats tests (not used by the app).
 *
 * Six players, three events, nine decided matches. Every expected number in
 * the tests can be worked out by hand from the list below.
 *
 *   T1 (Jan)  x=[A,B] y=[C,D] z=[E,F]
 *     m1 league x v y 21–19  x by 2 (close)
 *     m2 league x v z 21–10  x by 11
 *     m3 league y v z 18–21  z by 3 (close: the boundary counts)
 *     m4 FINAL  x v z 21–17  x by 4  -> A,B cup; E,F runner-up
 *   T2 (Feb)  x=[A,C] y=[B,D] z=[E,F]
 *     m5 league x v y 15–21  y by 6
 *     m6 league y v z 21–20  y by 1 (close)
 *     m7 semi   x v z 21–12  x by 9
 *     m8 FINAL  y v x 19–21  x by 2 (close) -> A,C cup; B,D runner-up
 *   T3 (Mar)  x=[A,B] y=[C,D]
 *     m9 league x v y 10–21  y by 11 (row entered early: created 1 Jan)
 *     m10 undecided               -> ignored
 *   archived event: one decided match  -> ignored (not in tournaments)
 */

const set = (a, b, n = 1) => ({ set_number: n, score_team_a: a, score_team_b: b });

const team = (id, tournamentId, ...playerIds) => ({
    id,
    tournament_id: tournamentId,
    name: `Team ${id}`,
    team_members: playerIds.map((player_id) => ({ player_id })),
});

const match = (id, tournamentId, a, b, winner, sets, { stage = 'league', roundSize = null, at } = {}) => ({
    id,
    tournament_id: tournamentId,
    team_a_id: a,
    team_b_id: b,
    winner_team_id: winner,
    stage,
    round_size: roundSize,
    created_at: at,
    match_sets: sets,
});

export function seasonRaw() {
    return {
        year: 2026,
        tournaments: [
            { id: 'T1', name: ' January Smash ', created_at: '2026-01-10T09:00:00Z', group_id: 'g', status: 'completed' },
            { id: 'T2', name: 'February Open', created_at: '2026-02-10T09:00:00Z', group_id: 'g', status: 'completed' },
            { id: 'T3', name: 'March Mixer', created_at: '2026-03-10T09:00:00Z', group_id: 'g', status: 'in_progress' },
        ],
        teams: [
            team('t1x', 'T1', 'A', 'B'),
            team('t1y', 'T1', 'C', 'D'),
            team('t1z', 'T1', 'E', 'F'),
            team('t2x', 'T2', 'A', 'C'),
            team('t2y', 'T2', 'B', 'D'),
            team('t2z', 'T2', 'E', 'F'),
            team('t3x', 'T3', 'A', 'B'),
            team('t3y', 'T3', 'C', 'D'),
        ],
        matches: [
            match('m1', 'T1', 't1x', 't1y', 't1x', [set(21, 19)], { at: '2026-01-10T10:00:00Z' }),
            match('m2', 'T1', 't1x', 't1z', 't1x', [set(21, 10)], { at: '2026-01-10T11:00:00Z' }),
            match('m3', 'T1', 't1y', 't1z', 't1z', [set(18, 21)], { at: '2026-01-10T12:00:00Z' }),
            match('m4', 'T1', 't1x', 't1z', 't1x', [set(21, 17)], { stage: 'playoff', roundSize: 2, at: '2026-01-10T13:00:00Z' }),
            match('m5', 'T2', 't2x', 't2y', 't2y', [set(15, 21)], { at: '2026-02-10T10:00:00Z' }),
            match('m6', 'T2', 't2y', 't2z', 't2y', [set(21, 20)], { at: '2026-02-10T11:00:00Z' }),
            match('m7', 'T2', 't2x', 't2z', 't2x', [set(21, 12)], { stage: 'playoff', roundSize: 4, at: '2026-02-10T12:00:00Z' }),
            match('m8', 'T2', 't2y', 't2x', 't2x', [set(19, 21)], { stage: 'playoff', roundSize: 2, at: '2026-02-10T13:00:00Z' }),
            match('m9', 'T3', 't3x', 't3y', 't3y', [set(10, 21)], { at: '2026-01-01T00:00:00Z' }),
            match('m10', 'T3', 't3x', 't3y', null, [], { at: '2026-03-10T11:00:00Z' }),
            match('old', 'ARCHIVED', 't1x', 't1y', 't1x', [set(21, 5)], { at: '2026-01-05T10:00:00Z' }),
        ],
        players: ['A', 'B', 'C', 'D', 'E', 'F'].map((id) => ({ id, full_name: `${id}lex ${id}son` })),
    };
}
