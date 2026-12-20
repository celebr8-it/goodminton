import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { buildWeeklyActivity } from './analytics.js';
import { columns } from './analyticsColumns.js';
import { buildPlayerRows, filterResults, prepareAnalytics, relationships } from './playerAnalytics.js';

// Fixed 20 December 2026 history from design/analytics/index.html. No production imports.
const fixture = JSON.parse(readFileSync(new URL('./analytics.fixture.json', import.meta.url)));
const tournaments = new Map();
function team(ids) {
    return {
        id: ids.join('-'),
        team_members: ids.map(index => ({
            player_id: String(index), players: { id: String(index), full_name: fixture.players[index] },
        })),
    };
}
const matches = fixture.matches.map(([day, event, group, stage, winners, losers, scores], index) => {
    const group_id = group == null ? null : String(group);
    if (event) tournaments.set(event, { id: event, group_id, status: 'completed', scoring_type: 'standard_21' });
    const a = team(winners), b = team(losers);
    return {
        id: String(index), tournament_id: event, group_id: event ? null : group_id, status: 'completed',
        team_a: a, team_b: b, team_a_id: a.id, team_b_id: b.id, winner_team_id: a.id,
        end_time: new Date(Date.UTC(2026, 8, 28 + day)).toISOString(),
        stage: stage.includes('inal') ? 'playoff' : 'league', round_size: stage === 'Final' ? 2 : 4,
        scoring_type: scores.length === 1 ? 'single_21' : 'standard_21',
        match_sets: scores.map(([score_team_a, score_team_b], i) => ({ set_number: i + 1, score_team_a, score_team_b })),
    };
});
const data = prepareAnalytics({ tournaments: [...tournaments.values()], matches, memberships: [] });
const select = query => filterResults(data.matches, new URLSearchParams('weeks=0&' + query));

test('approved history reproduces weekly, host, group and player totals', () => {
    const now = new Date('2026-12-20T23:59:59Z');
    assert.deepEqual([12, 8, 4].map(n => buildWeeklyActivity(data.matches, n, now).dated.length), [404, 279, 156]);
    assert.equal(data.players.length, 36);
    assert.equal(select('type=casual').length, 233);
    assert.equal(select('type=tournaments').filter(match => match.group === null).length, 63);
    assert.equal(select('group=0').length, 141);
    assert.equal(select('group=0&type=tournaments').length, 54);
    assert.ok(data.matches.every(match => match.score));
});

test('both sides receive the right result and every leaderboard column has a value and hint', () => {
    const rows = buildPlayerRows(data.matches, data.players);
    const maya = rows.find(row => row.player.id === '0');
    assert.deepEqual([maya.topPartner, maya.pairN, maya.favourite.w], ['Arjun Nair', 21, 16]);
    const partner = relationships(select('type=tournaments'), '0', true)[0];
    assert.deepEqual([partner.player.id, partner.n, partner.w], ['1', 14, 11]);
    assert.equal(rows.reduce((total, row) => total + row.w, 0), 808);
    assert.equal(rows.reduce((total, row) => total + row.pd, 0), 0);
    assert.equal(new Set(columns.map(column => column.key)).size, 35);
    for (const column of columns) assert.ok(column.hint && maya[column.key] !== undefined, column.key);
});

test('Winter Open title is awarded to the playoff winners', () => {
    const winter = data.matches.filter(match => match.tournament_id === 'Winter Open');
    const rows = buildPlayerRows(winter, data.players);
    assert.deepEqual(rows.filter(row => row.titles).map(row => row.name).sort(), ['Arjun Nair', 'Maya Rao']);
    assert.equal(rows.filter(row => row.seconds).length, 2);
    assert.equal(winter.find(match => match.round_size === 2).score.comeback, true);
});

test('league champions get titles without final appearances and unresolved ties have no champion', () => {
    const fixture = { ...matches[0], tournament_id: 'league', scoring_type: 'standard_21' };
    const makeRows = matches => {
        const result = prepareAnalytics({ memberships: [], matches, tournaments: [{ id: 'league', status: 'completed' }] });
        return buildPlayerRows(result.matches, result.players);
    };
    const winners = makeRows([fixture]).filter(row => row.titles);
    assert.equal(winners.length, 2);
    assert.ok(winners.every(row => row.finals === 0 && row.seconds === 0 && row.finalRate === null));
    const rematch = { ...fixture, id: 'return', winner_team_id: fixture.team_b_id,
        match_sets: fixture.match_sets.map(set => ({ ...set, score_team_a: set.score_team_b, score_team_b: set.score_team_a })) };
    assert.ok(makeRows([fixture, rematch]).every(row => !row.titles));
});
