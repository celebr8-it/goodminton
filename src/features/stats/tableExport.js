/**
 * The Table as CSV. Pure, so it is easy to test; the page only turns the
 * string into a download.
 *
 * Fields that start with = + - @ (or a tab / carriage return) are prefixed
 * with ' when they are text, so a spreadsheet never runs a player's name as a
 * formula. Numbers (including negative point differences) are left alone.
 */

const FORMULA_START = /^[\s]*[=+\-@\t\r]/;

export function csvField(value, kind = 'text') {
    if (value == null) return '';
    const literal = String(value);
    const safe = kind === 'text' && FORMULA_START.test(literal) ? `'${literal}` : literal;
    return /[",\r\n]/.test(safe) || safe !== literal ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * @param {Array<{ header: string, kind?: 'text'|'number', value: (row) => any }>} columns
 * @param {Array} rows
 * @returns {string} CSV with a header line, CRLF line endings
 */
export function toCsv(columns, rows) {
    const lines = [columns.map((c) => csvField(c.header)).join(',')];
    for (const row of rows) lines.push(columns.map((c) => csvField(c.value(row), c.kind ?? 'number')).join(','));
    return `${lines.join('\r\n')}\r\n`;
}
