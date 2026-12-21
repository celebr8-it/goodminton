import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSeason, pickPersona, displayName, CLOSE_GAME_MARGIN } from './computeSeason.js';
import { seasonRaw } from './testFixture.js';

const season = computeSeason(seasonRaw());
const p = (id) => season.playersById.get(id);

test('a close game is decided by 3 points or fewer', () => {
    assert.equal(CLOSE_GAME_MARGIN, 3);
    const close = season.matches.filter((m) => m.isClose).map((m) => m.id).sort();
    // m3 is won by exactly 3 (counts), m4 by 4 (does not)
    assert.deepEqual(close, ['m1', 'm3', 'm6', 'm8']);
    assert.equal(season.totals.closeGames, 4);
});

test('only decided matches in the given (non-archived) tournaments count', () => {
    assert.equal(season.totals.tournaments, 3);
    assert.equal(season.totals.matches, 9);
    assert.ok(!season.matches.some((m) => m.id === 'm10' || m.id === 'old'));
    assert.equal(season.totals.finals, 2);
});

test('play order follows the tournament date, not when the row was entered', () => {
    assert.deepEqual(
        season.matches.map((m) => m.id),
        ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9']
    );
});

test('player totals', () => {
    const a = p('A');
    assert.equal(a.matches, 7);
    assert.equal(a.wins, 5);
    assert.equal(a.losses, 2);
    assert.equal(a.pointsFor, 130);
    assert.equal(a.pointsAgainst, 119);
    assert.equal(a.pointDiff, 11);
    assert.equal(a.tournaments, 3);
    assert.equal(a.closeGames, 2);
    assert.equal(a.closeWins, 2);
    assert.equal(a.playoffsReached, 2);
    assert.equal(a.playoffWins, 3);
    assert.equal(a.playoffLosses, 0);
    assert.equal(a.leagueWinRate, 0.5);
});

test('a cup is a won final, a runner-up a lost one', () => {
    assert.deepEqual(p('A').titles.map((t) => t.tournamentName), ['January Smash', 'February Open']);
    assert.equal(p('A').runnerUps.length, 0);
    assert.deepEqual(p('B').titles.map((t) => t.tournamentId), ['T1']);
    assert.deepEqual(p('B').runnerUps.map((t) => t.tournamentId), ['T2']);
    assert.equal(p('B').finals, 2);
    assert.equal(p('E').runnerUps.length, 1);
    // a semi-final is not a final
    assert.equal(p('E').finals, 1);
});

test('streaks run in play order', () => {
    assert.equal(p('A').longestWinStreak, 3);
    assert.deepEqual(p('A').currentStreak, { won: false, length: 1 });
    assert.equal(p('B').longestWinStreak, 5);
    assert.deepEqual(p('B').currentStreak, { won: false, length: 2 });
});

test('partners, favourite partner and best win', () => {
    const a = p('A');
    assert.equal(a.partnerCount, 2);
    assert.equal(a.favouritePartner.id, 'B');
    assert.equal(a.favouritePartner.matches, 4);
    assert.equal(a.favouritePartner.wins, 3);
    assert.equal(a.bestWin.margin, 11);
    assert.equal(a.worstLoss.margin, 11);
    assert.deepEqual(a.worstLoss.opponents, ['Clex Cson', 'Dlex Dson']);
});

test('ranks share a place on ties', () => {
    assert.equal(p('A').ranks.wins, 1);
    assert.equal(p('B').ranks.wins, 1);
    assert.equal(p('C').ranks.wins, 3);
    assert.equal(p('A').ranks.titles, 1);
});

test('personas: first matching rule wins', () => {
    assert.equal(p('A').persona.title, 'Big-Game Player');
    assert.equal(p('B').persona.title, 'The Regular');
    const nobody = { titles: [], runnerUps: [], finals: 0, winRate: 0.3, matches: 3, closeGames: 0, closeWinRate: null, tournaments: 1, partnerCount: 1 };
    assert.equal(pickPersona(nobody, 10).title, 'The Grinder');
});

test('display names fall back to the email, then a placeholder', () => {
    assert.equal(displayName({ full_name: '  Ravi  ' }), 'Ravi');
    assert.equal(displayName({ email: 'sahith@example.com' }), 'sahith');
    assert.equal(displayName({}), 'Player');
});

test('tournament names are trimmed', () => {
    assert.equal(season.tournaments[0].name, 'January Smash');
});
