import test from 'node:test';
import assert from 'node:assert/strict';
import { pairSeeds, describePairing, pairingModesFor, detectPairing, seedOrder } from './playoffPairing.js';

const sorted = (pairs) => pairs.map((p) => p.join('v')).sort();

test('four teams: the three ways to pair', () => {
    assert.deepEqual(pairSeeds(4, 'top-bottom'), [[1, 4], [2, 3]]);
    assert.deepEqual(pairSeeds(4, 'neighbours'), [[1, 2], [3, 4]]);
    assert.deepEqual(pairSeeds(4, 'halves'), [[1, 3], [2, 4]]);
});

test('eight teams use the same modes', () => {
    assert.deepEqual(sorted(pairSeeds(8, 'top-bottom')), sorted([[1, 8], [2, 7], [3, 6], [4, 5]]));
    assert.deepEqual(sorted(pairSeeds(8, 'neighbours')), sorted([[1, 2], [3, 4], [5, 6], [7, 8]]));
    assert.deepEqual(sorted(pairSeeds(8, 'halves')), sorted([[1, 5], [2, 6], [3, 7], [4, 8]]));
    assert.equal(describePairing(8, 'halves'), '1v5 · 2v6 · 3v7 · 4v8');
});

test('classic seeding keeps the old bracket layout, so started playoffs read the same', () => {
    assert.deepEqual(pairSeeds(8, 'top-bottom').flat(), seedOrder(8));
    assert.deepEqual(pairSeeds(4, 'top-bottom').flat(), seedOrder(4));
    assert.deepEqual(pairSeeds(16, 'top-bottom').flat(), seedOrder(16));
});

test('the best pair is kept away from the second-best pair until the final', () => {
    // 1v2 winner meets 7v8 winner in the semis, not 3v4
    assert.deepEqual(pairSeeds(8, 'neighbours').slice(0, 2), [[1, 2], [7, 8]]);
});

test('a final has only one way to pair; others offer three', () => {
    assert.equal(pairingModesFor(2).length, 1);
    assert.equal(pairingModesFor(4).length, 3);
    assert.equal(pairingModesFor(8).length, 3);
});

test('a started bracket tells which mode it uses', () => {
    assert.equal(detectPairing(4, [[1, 3], [2, 4]]), 'halves');
    assert.equal(detectPairing(4, [[2, 1], [4, 3]]), 'neighbours');
    assert.equal(detectPairing(8, pairSeeds(8, 'top-bottom')), 'top-bottom');
    assert.equal(detectPairing(4, [[1, 2], [3, 5]]), null);
});

test('bad sizes are refused', () => {
    assert.throws(() => pairSeeds(6), /2, 4, 8 or 16/);
});
