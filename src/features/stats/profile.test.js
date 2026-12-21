import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSeason } from './computeSeason.js';
import { playerProfile, TREND_WINDOW, TREND_WINDOW_MAX, trendWindow } from './profile.js';
import { seasonRaw } from './testFixture.js';

const season = computeSeason(seasonRaw());
const a = playerProfile(season, 'A');

test('unknown players have no profile', () => {
    assert.equal(playerProfile(season, 'nobody'), null);
});

test('form is the latest results, oldest first', () => {
    assert.deepEqual(a.form, [true, true, true, false, true, true, false]);
});

test('trend is a rolling win rate over the last few matches', () => {
    assert.equal(TREND_WINDOW, 5);
    assert.equal(a.trendWindow, 5);
    assert.deepEqual(a.trend, [0.8, 0.8, 0.6]);
});

test('the trend window grows with matches played, within bounds', () => {
    assert.equal(trendWindow(7), TREND_WINDOW);
    assert.equal(trendWindow(60), 6);
    assert.equal(trendWindow(117), 12);
    assert.equal(trendWindow(400), TREND_WINDOW_MAX);
});

test('league and playoff records are split, with a big-match verdict', () => {
    assert.deepEqual(
        { lw: a.split.leagueW, ln: a.split.leagueN, pw: a.split.playoffW, pn: a.split.playoffN },
        { lw: 2, ln: 4, pw: 3, pn: 3 }
    );
    assert.equal(a.split.bigMatch, 'rises');
    // too few playoff matches for a verdict
    assert.equal(playerProfile(season, 'E').split.bigMatch, null);
});

test('season path: one stop per event, best result for each', () => {
    assert.deepEqual(
        a.path.map((s) => [s.id, s.result, s.wins, s.losses]),
        [
            ['T1', 'cup', 3, 0],
            ['T2', 'cup', 2, 1],
            ['T3', 'league', 0, 1],
        ]
    );
    assert.equal(a.resultCounts.cup, 2);
    assert.deepEqual(
        playerProfile(season, 'B').path.map((s) => s.result),
        ['cup', 'runner-up', 'league']
    );
    assert.deepEqual(
        playerProfile(season, 'C').path.map((s) => s.result),
        ['league', 'cup', 'league']
    );
});

test('attendance is events played out of all events', () => {
    assert.equal(a.attendance, 1);
    assert.equal(playerProfile(season, 'E').attendance, 2 / 3);
});

test('opponents, most played first, with a small-sample flag', () => {
    assert.equal(a.opponents[0].id, 'D');
    assert.equal(a.opponents[0].matches, 4);
    assert.equal(a.opponents[0].wins, 2);
    assert.equal(a.opponents[0].small, true);
    assert.equal(a.partners[0].id, 'B');
});

test('recent matches are newest first, from the player\'s side', () => {
    assert.equal(a.recent[0].id, 'm9');
    assert.equal(a.recent[0].won, false);
    assert.deepEqual(a.recent[0].opponents, ['C', 'D']);
    const final = a.recent.find((r) => r.id === 'm8');
    assert.deepEqual(final.sets, [[21, 19]]);
    assert.equal(final.isFinal, true);
});

test('belts held right now', () => {
    // butterfly is shared: A, B, C and D each had two partners
    assert.deepEqual(a.belts.map((b) => b.key), ['silverware', 'lungs', 'bulldozer', 'butterfly']);
    assert.deepEqual(playerProfile(season, 'E').belts, []);
});
