import test from 'node:test';
import assert from 'node:assert/strict';
import { csvField, toCsv } from './tableExport.js';

test('plain values pass straight through', () => {
    assert.equal(csvField('Ravi'), 'Ravi');
    assert.equal(csvField(42, 'number'), '42');
    assert.equal(csvField(null), '');
});

test('commas, quotes and line breaks are quoted', () => {
    assert.equal(csvField('Rao, Sahith'), '"Rao, Sahith"');
    assert.equal(csvField('The "Wall"'), '"The ""Wall"""');
    assert.equal(csvField('two\nlines'), '"two\nlines"');
});

test('text that looks like a formula is defused', () => {
    assert.equal(csvField('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
    assert.equal(csvField('+44 shuttle'), '"\'+44 shuttle"');
    assert.equal(csvField('@everyone'), '"\'@everyone"');
});

test('negative numbers are numbers, not formulas', () => {
    assert.equal(csvField(-142, 'number'), '-142');
});

test('a table becomes a header line plus one line per row', () => {
    const csv = toCsv(
        [
            { header: 'Player', kind: 'text', value: (r) => r.name },
            { header: 'Wins', value: (r) => r.wins },
        ],
        [
            { name: 'Ravi', wins: 3 },
            { name: '=cmd', wins: 0 },
        ]
    );
    assert.equal(csv, 'Player,Wins\r\nRavi,3\r\n"\'=cmd",0\r\n');
});
