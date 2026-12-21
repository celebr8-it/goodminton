import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEntry, autofillOpponent, validateSetScore, suggestOpponentScore, draftFromMatch, cleanScore, sameAsSaved, scoringFor } from './scoreEntry.js';

// 15-point single set with deuce: cap 21, the format most events use
const fifteen = { scoring_type: 'custom', win_points: 15, max_sets: 1, deuce: true, point_cap: 21 };
const bestOf3 = { scoring_type: 'standard_21' };
const noDeuce = { scoring_type: 'single_30' };

test('typing the losing score fills in the winner', () => {
    assert.equal(suggestOpponentScore(9, fifteen), 15);
    assert.equal(suggestOpponentScore(14, fifteen), 16);
    assert.equal(suggestOpponentScore(15, fifteen), null); // could be either side
    assert.equal(suggestOpponentScore(19, bestOf3), 21);
    assert.equal(suggestOpponentScore(25, noDeuce), 30);

    const draft = [{ a: '9', b: '' }];
    assert.deepEqual(autofillOpponent(draft, 0, 'a', '9', fifteen), [{ a: '9', b: '15' }]);
    // a box that already has a score is left alone
    assert.deepEqual(autofillOpponent([{ a: '9', b: '12' }], 0, 'a', '9', fifteen), [{ a: '9', b: '12' }]);
});

test('playoff scores past the target still save, up to the cap', () => {
    // 21–15 in a 15-point event: allowed with a "double-check" note, as before
    const v = validateSetScore(21, 15, fifteen);
    assert.equal(v.isValid, true);
    assert.equal(v.warnings.length, 1);
    assert.equal(validateSetScore(22, 15, fifteen).isValid, false);
    assert.equal(validateSetScore(16, 14, fifteen).warnings.length, 0);
});

test('a single set decides a one-set match', () => {
    const e = buildEntry([{ a: '15', b: '9' }], fifteen);
    assert.equal(e.winner, 'a');
    assert.deepEqual(e.sets, [{ a: 15, b: 9 }]);
    assert.equal(e.blocking, false);
});

test('best of three shows set 3 only at 1–1', () => {
    const two = buildEntry([{ a: '21', b: '15' }, { a: '21', b: '18' }, { a: '', b: '' }], bestOf3);
    assert.equal(two.rows.length, 2);
    assert.equal(two.winner, 'a');
    const split = buildEntry([{ a: '21', b: '15' }, { a: '15', b: '21' }, { a: '', b: '' }], bestOf3);
    assert.equal(split.rows.length, 3);
    assert.equal(split.winner, null);
});

test('half-typed or impossible sets block saving', () => {
    assert.equal(buildEntry([{ a: '15', b: '' }], fifteen).blocking, true);
    assert.equal(buildEntry([{ a: '15', b: '15' }], fifteen).blocking, true);
    assert.equal(buildEntry([{ a: '', b: '' }], fifteen).blocking, false);
});

test('drafts load from saved sets, and only digits are kept', () => {
    const match = { match_sets: [{ set_number: 1, score_team_a: 15, score_team_b: 11 }] };
    assert.deepEqual(draftFromMatch(match, 1), [{ a: '15', b: '11' }]);
    assert.equal(cleanScore('1a5x9'), '15');
    assert.equal(sameAsSaved([{ a: 15, b: 11 }], match), true);
    assert.equal(sameAsSaved([{ a: 15, b: 12 }], match), false);
});

test('playoffs can run past the cap and the target; the league cannot', () => {
    const playoff = scoringFor(fifteen, { stage: 'playoff' });
    const league = scoringFor(fifteen, { stage: 'league' });
    assert.equal(league, fifteen);
    for (const [a, b] of [[23, 21], [21, 15], [30, 28], [21, 19], [15, 9]]) {
        assert.ok(validateSetScore(a, b, playoff).isValid, `${a}-${b} playoff`);
    }
    assert.equal(validateSetScore(23, 21, league).isValid, false);
    // still not a tie, and the winner still reaches the target
    assert.equal(validateSetScore(21, 21, playoff).isValid, false);
    assert.equal(validateSetScore(12, 10, playoff).isValid, false);
    // a decided playoff entry
    const entry = buildEntry([{ a: '23', b: '21' }], playoff);
    assert.equal(entry.winner, 'a');
    assert.equal(entry.blocking, false);
});

test('no-deuce events also allow longer playoffs', () => {
    const playoff = scoringFor(noDeuce, { stage: 'playoff' });
    assert.ok(validateSetScore(32, 30, playoff).isValid);
    assert.equal(validateSetScore(32, 30, noDeuce).isValid, false);
});
