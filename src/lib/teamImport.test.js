import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTeamList, resolveTeams, importReady, unresolvedNames } from './teamImport.js';

const players = [
    { id: 'rb', full_name: 'Rithihas Beereddy' },
    { id: 'kk', full_name: 'Karthikeya Kayithoju' },
    { id: 'sr', full_name: 'Srikar' },
    { id: 'sp', full_name: 'Sruthi Pinniti' },
    { id: 'sh1', full_name: 'Shrikar Pandari' },
    { id: 'ab1', full_name: 'Abhishek Pasupunuri' },
    { id: 'ab2', full_name: 'Abhishek Reddy' },
    { id: 'he', full_name: null, email: 'helensadhe@example.com' },
];

test('pairs separated by blank lines, as pasted from a chat', () => {
    const { teams, problems } = parseTeamList('Rithihas\nSrikar\n\nKarthikeya\nSruthi\n');
    assert.deepEqual(problems, []);
    assert.deepEqual(teams.map((t) => t.names), [['Rithihas', 'Srikar'], ['Karthikeya', 'Sruthi']]);
    assert.deepEqual(teams.map((t) => t.line), [1, 4]);
});

test('blank lines are optional: every two names make a team', () => {
    const { teams } = parseTeamList('a\nb\nc\nd');
    assert.deepEqual(teams.map((t) => t.names), [['a', 'b'], ['c', 'd']]);
});

test('one-line pairs, list markers, names and headings', () => {
    const text = [
        'Team 1',
        '1. Ravi & Sahith',
        '- Anand and Maya',
        'Smashers: Kiran / Teja',
        'Night Owls:',
        'Uma',
        'Vik',
        '• Lee, Kim',
    ].join('\n');
    const { teams, problems } = parseTeamList(text);
    assert.deepEqual(problems, []);
    assert.deepEqual(teams.map((t) => [t.names, t.name]), [
        [['Ravi', 'Sahith'], null],
        [['Anand', 'Maya'], null],
        [['Kiran', 'Teja'], 'Smashers'],
        [['Uma', 'Vik'], 'Night Owls'],
        [['Lee', 'Kim'], null],
    ]);
});

test('hyphenated and "and"-containing names are not split', () => {
    const { teams } = parseTeamList('Jean-Luc\nAnand\n');
    assert.deepEqual(teams[0].names, ['Jean-Luc', 'Anand']);
});

test('an odd name out is reported with its line', () => {
    const { teams, problems } = parseTeamList('a\nb\nc\n\nd\ne');
    assert.deepEqual(teams.map((t) => t.names), [['a', 'b'], ['d', 'e']]);
    assert.deepEqual(problems, [{ line: 3, message: 'c has no partner' }]);
});

test('three names on one line is a problem, not a team', () => {
    const { teams, problems } = parseTeamList('a & b & c');
    assert.equal(teams.length, 0);
    assert.equal(problems[0].line, 1);
});

test('names resolve by full name, unique first name, or prefix', () => {
    const { teams } = parseTeamList('rithihas beereddy\nKarthikeya k\n\nsruthi\nhelensadhe');
    const resolved = resolveTeams(teams, players);
    assert.deepEqual(resolved[0].members.map((m) => [m.status, m.player?.id]), [['found', 'rb'], ['found', 'kk']]);
    assert.deepEqual(resolved[1].members.map((m) => [m.status, m.player?.id]), [['found', 'sp'], ['found', 'he']]);
    assert.ok(importReady(resolved));
});

test('a shared first name needs a choice; a typo gets suggestions', () => {
    const { teams } = parseTeamList('Abhishek\nSrikr');
    const resolved = resolveTeams(teams, players);
    const [abhishek, typo] = resolved[0].members;
    assert.equal(abhishek.status, 'ambiguous');
    assert.deepEqual(abhishek.candidates.map((p) => p.id).sort(), ['ab1', 'ab2']);
    assert.equal(typo.status, 'none');
    assert.equal(typo.candidates[0].id, 'sr');
    assert.equal(importReady(resolved), false);
    assert.deepEqual(unresolvedNames(resolved).map((m) => m.typed), ['Abhishek', 'Srikr']);
});

test('choices settle ambiguity, and new players can be created', () => {
    const { teams } = parseTeamList('Abhishek\nZara');
    const resolved = resolveTeams(teams, players, { abhishek: 'ab2', zara: 'new' });
    assert.deepEqual(resolved[0].members.map((m) => [m.status, m.player?.id]), [['found', 'ab2'], ['new', undefined]]);
    assert.ok(importReady(resolved));
});

test('the same player twice is flagged', () => {
    const { teams } = parseTeamList('Srikar\nSruthi\n\nsrikar\nKarthikeya');
    const resolved = resolveTeams(teams, players);
    assert.equal(resolved[1].members[0].status, 'duplicate');
    assert.equal(resolved[1].members[0].duplicateOf, 'Srikar');
    assert.equal(importReady(resolved), false);
});

test('a name that only matches part of a word is asked about, not assumed', () => {
    const { teams } = parseTeamList('Karthik\nSruthi');
    const [karthik] = resolveTeams(teams, players)[0].members;
    assert.equal(karthik.status, 'ambiguous');
    assert.equal(karthik.partial, true);
    assert.deepEqual(karthik.candidates.map((p) => p.id), ['kk']);
    const settled = resolveTeams(teams, players, { karthik: 'kk' });
    assert.equal(settled[0].members[0].player.id, 'kk');
});
