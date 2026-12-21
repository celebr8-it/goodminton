import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSeason } from './computeSeason.js';
import { computeTitles, RATE_MIN_MATCHES } from './titles.js';
import { seasonRaw } from './testFixture.js';

const titles = computeTitles(computeSeason(seasonRaw()));
const belt = (key) => titles.find((t) => t.key === key);
const holderIds = (key) => belt(key).holders.flatMap((h) => h.ids).sort();

test('ten belts, always in the same order', () => {
    assert.deepEqual(
        titles.map((t) => t.key),
        ['silverware', 'machine', 'ice', 'lungs', 'smash', 'wall', 'fire', 'bulldozer', 'butterfly', 'duo']
    );
});

test('most cups holds the Silverware; the challenger is someone else', () => {
    assert.deepEqual(holderIds('silverware'), ['A']);
    assert.equal(belt('silverware').holders[0].display, '2 cups');
    assert.ok(!belt('silverware').challenger.ids.includes('A'));
});

test('rate belts stay vacant below the minimum sample', () => {
    assert.ok(RATE_MIN_MATCHES > 7);
    for (const key of ['machine', 'smash', 'wall']) assert.equal(belt(key).holders.length, 0, key);
});

test('an undated tie shares the belt', () => {
    // A and B both played 7
    assert.deepEqual(holderIds('lungs'), ['A', 'B']);
});

test('a dated tie goes to whoever got there first', () => {
    // m2 (Jan, A & B) and m9 (Mar, C & D) are both won by 11
    const b = belt('bulldozer');
    assert.deepEqual(holderIds('bulldozer'), ['A', 'B']);
    assert.equal(b.matchedBy, 1);
    assert.equal(b.holders[0].display, '+11');
});

test('longest run of wins holds On Fire', () => {
    assert.deepEqual(holderIds('fire'), ['B']);
    assert.equal(belt('fire').holders[0].value, 5);
});
