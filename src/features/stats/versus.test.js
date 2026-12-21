import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSeason } from './computeSeason.js';
import { headToHead, partnership, frequentOpponents, recentForm } from './versus.js';
import { seasonRaw } from './testFixture.js';

const season = computeSeason(seasonRaw());

test('head to head counts only matches on opposite sides', () => {
    const h = headToHead(season, 'A', 'D');
    assert.equal(h.meetings, 4);
    assert.equal(h.a.wins, 2);
    assert.equal(h.b.wins, 2);
    assert.equal(h.closeGames, 2);
    assert.equal(h.a.closeWins, 2);
    assert.equal(h.finals, 1);
    assert.equal(h.a.finalsWon, 1);
    // newest first, scores from A's side
    assert.equal(h.log[0].id, 'm9');
    assert.deepEqual(h.log[0].sets, [[10, 21]]);
    assert.deepEqual(h.log.find((e) => e.id === 'm8').sets, [[21, 19]]);
});

test('partners never meet themselves', () => {
    assert.equal(headToHead(season, 'A', 'B').meetings, 2); // m5 and m8, the event they were split up
});

test('partnership and chemistry', () => {
    const t = partnership(season, 'A', 'B');
    assert.equal(t.matches, 4);
    assert.equal(t.wins, 3);
    assert.equal(t.losses, 1);
    assert.equal(t.tournaments, 2);
    assert.equal(t.titles.length, 1);
    assert.equal(t.longestStreak, 3);
    assert.equal(t.aSolo.matches, 3);
    assert.equal(t.aSolo.wins, 2);
    assert.equal(t.bSolo.wins, 2);
    assert.ok(Math.abs(t.chemistry - (0.75 - 2 / 3)) < 1e-9);
});

test('frequent opponents, most first', () => {
    const top = frequentOpponents(season, 'A', 2);
    assert.equal(top[0].matches, 4);
    assert.ok(['D'].includes(top[0].id));
});

test('recent form keeps the last n, oldest first', () => {
    const form = recentForm(season, 3);
    assert.deepEqual(form.get('A'), [true, true, false]); // m7 W, m8 W, m9 L
    assert.deepEqual(form.get('E'), [false, false, false]);
});
