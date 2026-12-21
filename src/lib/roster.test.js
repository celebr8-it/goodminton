import test from 'node:test';
import assert from 'node:assert/strict';
import { rankRegulars, lastEventWithPlayers, eventsFromRows, defaultTournamentName } from './roster.js';

const events = [
    { id: 'e3', name: 'Newest', playerIds: [] },
    { id: 'e2', name: 'Middle', playerIds: ['a', 'b', 'c'] },
    { id: 'e1', name: 'Oldest', playerIds: ['a', 'd', 'a'] },
];

test('regulars: most events first, then most recent', () => {
    assert.deepEqual(rankRegulars(events).map((r) => [r.id, r.events]), [['a', 2], ['b', 1], ['c', 1], ['d', 1]]);
});

test('last event skips one with nobody in it yet', () => {
    assert.equal(lastEventWithPlayers(events).id, 'e2');
    assert.equal(lastEventWithPlayers([]), null);
});

test('events read players from teams, or from the roster before teams exist', () => {
    const rows = [
        { id: 't1', name: 'A', group_id: 'g1', teams: [{ team_members: [{ player_id: 'x' }, { player_id: 'y' }] }] },
        { id: 't2', name: 'B', group_id: 'g2', teams: [] },
    ];
    const out = eventsFromRows(rows, new Map([['g2', ['z']]]));
    assert.deepEqual(out.map((e) => e.playerIds), [['x', 'y'], ['z']]);
});

test('default names come from the date and avoid clashes', () => {
    const day = new Date('2026-12-20T10:00:00');
    const base = defaultTournamentName([], day);
    assert.match(base, /Sun 20 Dec/);
    assert.equal(defaultTournamentName([base], day), `${base} · 2`);
    assert.equal(defaultTournamentName([base, `${base} · 2`], day), `${base} · 3`);
});
