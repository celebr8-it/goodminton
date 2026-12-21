import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRecord } from './record.js';

test('records read as wins and losses', () => {
    assert.equal(formatRecord(5, 12), '5W – 12L');
    assert.equal(formatRecord(0, 0), '0W – 0L');
    assert.equal(formatRecord(undefined, 3), '0W – 3L');
});
