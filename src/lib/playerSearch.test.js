import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeName, searchPlayers, similarPlayers, matchPlayerName, editDistance, tidyName } from './playerSearch.js';

const players = [
    { id: 'rb', full_name: 'Rithihas Beereddy' },
    { id: 'kk', full_name: 'Karthikeya Kayithoju' },
    { id: 'sr', full_name: 'Srikar' },
    { id: 'sh', full_name: 'Shrikar Pandari' },
    { id: 'jo', full_name: 'José Álvarez' },
];

test('names compare without case, accents or punctuation', () => {
    assert.equal(normalizeName('  José   ÁLVAREZ! '), 'jose alvarez');
    assert.equal(normalizeName('Sai-Kiran'), 'sai kiran');
});

test('search ranks exact and prefix matches first', () => {
    assert.deepEqual(searchPlayers(players, 'srikar').map((p) => p.id), ['sr']);
    assert.deepEqual(searchPlayers(players, 'kar k').map((p) => p.id), ['kk']);
    assert.deepEqual(searchPlayers(players, 'jose').map((p) => p.id), ['jo']);
    assert.deepEqual(searchPlayers(players, '').length, 0);
    // "rikar" sits inside both names: still found, by containment
    assert.deepEqual(searchPlayers(players, 'rikar').map((p) => p.id).sort(), ['sh', 'sr']);
});

test('typo suggestions', () => {
    assert.equal(editDistance('srikr', 'srikar'), 1);
    assert.deepEqual(similarPlayers(players, 'Srikr').map((p) => p.id), ['sr']);
    assert.deepEqual(similarPlayers(players, 'Zzz'), []);
});

test('matching a typed name', () => {
    assert.equal(matchPlayerName(players, 'Rithihas').player.id, 'rb');
    assert.equal(matchPlayerName(players, 'shrikar pandari').player.id, 'sh');
    assert.equal(matchPlayerName(players, 'Nobody').status, 'none');
});

test('new player names are tidied', () => {
    assert.equal(tidyName('  ravi   KUMAR '), 'Ravi KUMAR');
});
