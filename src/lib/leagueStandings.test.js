import test from 'node:test';
import assert from 'node:assert/strict';
import { compareStanding, leagueStandings } from './leagueStandings.js';
import { seasonRaw } from '../features/stats/testFixture.js';

const raw = seasonRaw();
const teams = raw.teams.filter((t) => t.tournament_id === 'T1');
const matches = raw.matches.filter((m) => m.tournament_id === 'T1');

test('only league games count; the final does not', () => {
    const table = leagueStandings(teams, matches);
    assert.deepEqual(
        table.map((row) => [row.team.id, row.matchesWon, row.matchesLost, row.points]),
        [
            ['t1x', 2, 0, 4],
            ['t1z', 1, 1, 2],
            ['t1y', 0, 2, 0],
        ]
    );
    const x = table[0];
    assert.equal(x.pointsWon, 42);
    assert.equal(x.pointsLost, 29);
    assert.equal(x.setsWon, 2);
});

test('undecided matches are skipped', () => {
    const table = leagueStandings(teams, [{ ...matches[0], winner_team_id: null }]);
    assert.ok(table.every((row) => row.matchesPlayed === 0));
});

test('ties break on wins, then set difference, then point difference', () => {
    const row = (over) => ({ points: 4, matchesWon: 2, setsWon: 2, setsLost: 1, pointsWon: 60, pointsLost: 50, ...over });
    assert.ok(compareStanding(row(), row({ points: 2 })) < 0);
    assert.ok(compareStanding(row({ setsLost: 2 }), row()) > 0);
    assert.ok(compareStanding(row({ pointsLost: 40 }), row()) < 0);
    assert.equal(compareStanding(row(), row()), 0);
});
