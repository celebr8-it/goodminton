import assert from 'node:assert/strict';
import test from 'node:test';
import { buildWeeklyActivity, summarizeParticipation, summarizeTournament } from './analytics.js';

const format = { maxSets: 3, setsToWin: 2, winPoints: 21, deuce: true, cap: 30 };
const match = {
    id: 'final', team_a_id: 'a', team_b_id: 'b', winner_team_id: 'a', status: 'completed',
    stage: 'playoff', round_size: 2,
    match_sets: [[18, 21], [21, 17], [24, 22]].map(([a, b], i) => ({
        set_number: i + 1, score_team_a: a, score_team_b: b,
    })),
};

test('comeback final counts a decider and keeps incomplete scorecards out of margins', () => {
    const result = summarizeTournament([
        match,
        { ...match, id: 'historical', stage: 'league', match_sets: match.match_sets.slice(0, 2) },
        { ...match, id: 'pending', round_size: 4, winner_team_id: null },
        { ...match, id: 'cancelled', status: 'cancelled' },
    ], format);
    assert.equal(result.completed.length, 2);
    assert.equal(result.pending, 1);
    assert.equal(result.scored, 1);
    assert.equal(result.final.id, 'final');
    assert.equal(result.deciders, 1);
    assert.equal(result.comebacks, 1);
    assert.equal(result.close, 1);
    assert.equal(result.moderate, 2);
});

test('single-set format has no decider rate', () => {
    const result = summarizeTournament([{ ...match, match_sets: [{ set_number: 1, score_team_a: 21, score_team_b: 19 }] }],
        { ...format, maxSets: 1, setsToWin: 1 });
    assert.equal(result.scored, 1);
    assert.equal(result.close, 1);
    assert.equal(result.deciders, null);
});

test('a doubles pair counts once across matches and each player gets their team result', () => {
    const team = (id, players) => ({ id, team_members: players.map(player => ({ player_id: player, players: { id: player } })) });
    const first = { ...match, team_a: team('a', ['maya', 'arjun']), team_b: team('b', ['neha', 'kabir']) };
    const second = { ...first, id: 'second', winner_team_id: 'b', team_a: team('a', ['arjun', 'maya']) };
    const summary = summarizeParticipation([first, second]);
    assert.equal(summary.distinctPairs, 2);
    const maya = summary.players.find(row => row.player.id === 'maya');
    assert.deepEqual([maya.played, maya.wins, maya.partners.get('arjun').played], [2, 1, 2]);
});

test('weekly activity groups dated results by UTC Monday and omits future and undated matches', () => {
    const matches = [
        { id: 'a', end_time: '2026-12-14T00:00:00Z', tournament_id: 'event' },
        { id: 'b', end_time: '2026-12-13T23:59:59Z' },
        { id: 'c', end_time: '2026-12-18T00:00:00Z' },
        { id: 'd' },
    ];
    const { series, dated } = buildWeeklyActivity(matches, 2, new Date('2026-12-17T12:00:00Z'));
    assert.deepEqual(series.map(({ casual, tournaments }) => [casual, tournaments]), [[1, 0], [0, 1]]);
    assert.deepEqual(dated.map(row => row.id), ['a', 'b']);
});
