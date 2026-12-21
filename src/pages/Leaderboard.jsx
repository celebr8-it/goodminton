import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Search, ArrowDown, ArrowUp, ListOrdered, Download } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useSeason, RECAP_YEAR, recentForm, toCsv } from '../features/stats';
import PlayerMark from '../components/ui/PlayerMark';
import CountUp from '../components/ui/CountUp';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { EASE_OUT, EASE_IN_OUT } from '../lib/motion';
import { useFlipList } from '../lib/useFlipList';
import { useMediaQuery } from '../lib/useMediaQuery';
import '../styles/stats.css';

import { formatRecord } from '../lib/record';
const REGULAR_MIN = 10;

/** Every sortable column. `low` marks stats where smaller is better. */
const COLUMNS = [
    { key: 'tournaments', label: 'Events', short: 'Ev', value: (p) => p.tournaments, hint: 'Tournaments played this season. Archived events do not count.' },
    { key: 'matches', label: 'Matches', short: 'MP', value: (p) => p.matches, hint: 'Decided matches played, league and knockouts together.' },
    { key: 'wins', label: 'Wins', short: 'W', value: (p) => p.wins, hint: 'Matches won. In doubles both partners get the win.' },
    { key: 'losses', label: 'Losses', short: 'L', value: (p) => p.losses, low: true, hint: 'Matches lost. Fewer is better, so this sorts low to high first.' },
    { key: 'winRate', label: 'Win rate', short: 'Win %', value: (p) => p.winRate, format: 'pct0', hint: 'Wins divided by matches played.' },
    { key: 'titles', label: 'Cups', short: 'Cups', value: (p) => p.titles.length, hint: 'Finals won. Every partner in the winning team lifts one.' },
    { key: 'finals', label: 'Finals', short: 'Fin', value: (p) => p.finals, hint: 'Finals reached, won or lost.' },
    { key: 'pointsFor', label: 'Points scored', short: 'PF', value: (p) => p.pointsFor, hint: 'Every point their side scored, all sets added up.' },
    { key: 'pointsAgainst', label: 'Points conceded', short: 'PA', value: (p) => p.pointsAgainst, low: true, hint: 'Every point scored against their side. Fewer is better.' },
    { key: 'pointDiff', label: 'Point difference', short: '+/−', value: (p) => p.pointDiff, format: 'signed', hint: 'Points scored minus points conceded.' },
    { key: 'closeWinRate', label: 'Close-game win rate', short: 'Clutch', value: (p) => p.closeWinRate, format: 'pct0', hint: 'Share of close games won. A close game is decided by 3 points or fewer.' },
    { key: 'longestWinStreak', label: 'Best win streak', short: 'Streak', value: (p) => p.longestWinStreak, hint: 'Longest run of wins in a row this season.' },
];

const FORM_HINT = 'Last five matches, newest on the right. Filled is a win.';

const pctNumber = (v) => (v == null ? null : Math.round(v * 1000) / 10);

/** Everything on the table plus a few extras, as spreadsheet-friendly numbers. */
const CSV_COLUMNS = [
    { header: 'Rank', value: (r) => r.rank },
    { header: 'Player', kind: 'text', value: (r) => r.p.name },
    ...COLUMNS.map((c) => ({
        header: c.format === 'pct0' ? `${c.label} (%)` : c.label,
        value: (r) => (c.format === 'pct0' ? pctNumber(c.value(r.p)) : c.value(r.p)),
    })),
    { header: 'Runner-ups', value: (r) => r.p.runnerUps.length },
    { header: 'Playoffs reached', value: (r) => r.p.playoffsReached },
    { header: 'Knockout wins', value: (r) => r.p.playoffWins },
    { header: 'Knockout losses', value: (r) => r.p.playoffLosses },
    { header: 'League win rate (%)', value: (r) => pctNumber(r.p.leagueWinRate) },
    { header: 'Point share (%)', value: (r) => pctNumber(r.p.scoreRate) },
    { header: 'Close games', value: (r) => r.p.closeGames },
    { header: 'Partners', value: (r) => r.p.partnerCount },
    { header: 'Favourite partner', kind: 'text', value: (r) => r.p.favouritePartner?.name ?? '' },
    { header: 'Last 5', kind: 'text', value: (r) => (r.form || []).map((w) => (w ? 'W' : 'L')).join('') },
];

function downloadCsv(filename, csv) {
    // BOM so Excel reads the names as UTF-8
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

const CHIP_KEYS = ['wins', 'winRate', 'titles', 'matches', 'pointDiff', 'closeWinRate', 'longestWinStreak', 'finals', 'pointsFor', 'tournaments'];

const NUM = new Intl.NumberFormat('en-GB'); // one formatter; toLocaleString builds one per call

const fmt = (v, format) => {
    if (v == null) return '—';
    if (format === 'pct0') return `${Math.round(v * 100)}%`;
    if (format === 'signed') return v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0';
    return NUM.format(v);
};

// Every number in a column gets the same box width (widest value in that
// column), so the box can sit centred under its heading while the digits
// inside stay right-aligned and line up by place value.
const colWidths = (players, cells) =>
    Object.fromEntries(
        COLUMNS.map((c, ci) => {
            const longest = Math.max(1, ...players.map((p) => cells.get(p.id)[ci].length));
            return [`--w-${c.key}`, `calc(${longest}ch + 0.4em)`];
        })
    );

const layoutSpring = { type: 'spring', duration: 0.5, bounce: 0.12 };

function Podium({ rows, col }) {
    const reduce = useReducedMotion();
    const top = rows.slice(0, 3);
    if (top.length < 3) return null;
    // silver, gold, bronze
    const order = [top[1], top[0], top[2]];
    const heights = [108, 140, 92];
    const places = ['2nd', '1st', '3rd'];
    return (
        <div className="podium" aria-label={`Top three by ${col.label.toLowerCase()}`}>
            {order.map((row, i) => (
                <Link
                    key={`${col.key}-${row.p.id}`}
                    to={`/players/${row.p.id}`}
                    className={`podium-step is-${places[i][0]}`}
                >
                    <motion.div
                        initial={reduce ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.35 + [0.1, 0.25, 0][i] }}
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0, maxWidth: '100%' }}
                    >
                        <PlayerMark id={row.p.id} name={row.p.name} size={i === 1 ? 52 : 42} />
                        <span className="podium-name">{row.p.name}</span>
                    </motion.div>
                    <motion.div
                        className="podium-block"
                        style={{ height: heights[i] }}
                        initial={reduce ? false : { scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.6, ease: EASE_IN_OUT, delay: [0.1, 0.2, 0][i] }}
                    >
                        <CountUp className="podium-value" value={row.value} format={col.format} delay={0.3} duration={0.9} />
                        <span className="podium-place">{places[i]}</span>
                    </motion.div>
                </Link>
            ))}
            <span className="podium-floor" aria-hidden="true" />
        </div>
    );
}

function FormDots({ form }) {
    if (!form?.length) return null;
    return (
        <span className="form-dots" aria-label={`Last ${form.length}: ${form.map((w) => (w ? 'W' : 'L')).join(' ')}`}>
            {form.map((w, i) => (
                <i key={i} className={w ? 'w' : ''} />
            ))}
        </span>
    );
}

export default function Leaderboard() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const reduce = useReducedMotion();
    const { status, season, error, reload } = useSeason(RECAP_YEAR);
    const [sort, setSort] = useState({ key: 'wins', dir: 'desc' });
    const [scope, setScope] = useState('regulars');
    const [query, setQuery] = useState('');
    const wide = useMediaQuery('(min-width: 960px)');
    const listRef = useRef(null);
    const hintRef = useRef(null);

    const col = COLUMNS.find((c) => c.key === sort.key);
    const form = useMemo(() => (season ? recentForm(season, 5) : new Map()), [season]);
    // Formatted table cells never change with the sort, so build them once.
    const cells = useMemo(
        () => new Map((season?.players ?? []).map((p) => [p.id, COLUMNS.map((c) => fmt(c.value(p), c.format))])),
        [season]
    );

    const rows = useMemo(() => {
        if (!season) return [];
        const q = query.trim().toLowerCase();
        const sign = sort.dir === 'desc' ? -1 : 1;
        return season.players
            .filter((p) => scope === 'all' || p.matches >= REGULAR_MIN)
            .map((p) => ({ p, value: col.value(p) }))
            .sort((x, y) => {
                if (x.value == null && y.value == null) return 0;
                if (x.value == null) return 1;
                if (y.value == null) return -1;
                return sign * (x.value - y.value) || y.p.wins - x.p.wins || x.p.name.localeCompare(y.p.name);
            })
            .map((row, i, list) => ({ ...row, rank: i > 0 && list[i - 1].value === row.value ? null : i + 1 }))
            .map((row, i, list) => ({ ...row, rank: row.rank ?? list.slice(0, i).reverse().find((r) => r.rank)?.rank }))
            .filter((row) => !q || row.p.name.toLowerCase().includes(q));
    }, [season, sort, scope, query, col]);

    // Column widths depend on who is shown, not on the order.
    const widths = useMemo(
        () => colWidths(rows.map((r) => r.p), cells),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [cells, scope, query, rows.length]
    );

    // Re-sorts animate with a compositor-run FLIP (see useFlipList) rather
    // than per-row layout animations, which got janky with ~50 rows.
    const orderKey = `${wide}|${rows.map((r) => r.p.id).join(',')}`;
    useFlipList(listRef, orderKey, { enabled: !reduce });

    if (status === 'loading') return <LoadingSpinner label="Totting up the table…" />;
    if (status === 'error') {
        return (
            <EmptyState
                icon={ListOrdered}
                title="Couldn’t load the table"
                description={error?.message || 'Check your connection and try again.'}
                action={{ label: 'Try again', onClick: reload }}
            />
        );
    }

    const values = rows.map((r) => r.value).filter((v) => v != null);
    const maxAbs = Math.max(1, ...values.map((v) => Math.abs(v)));
    const minV = Math.min(0, ...values);
    const barOf = (v) => {
        if (v == null) return 0;
        if (col.low) {
            const maxV = Math.max(...values);
            const lo = Math.min(...values);
            return maxV === lo ? 1 : 0.15 + 0.85 * ((maxV - v) / (maxV - lo));
        }
        return minV < 0 ? (v - minV) / (maxAbs - minV || 1) : v / maxAbs;
    };

    const setKey = (key) => {
        const c = COLUMNS.find((x) => x.key === key);
        setSort((s) => (s.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: c.low ? 'asc' : 'desc' }));
    };

    const searching = query.trim().length > 0;

    // The hint line shows the sorted column; hovering or focusing a heading
    // previews another. Written straight to the DOM so the rows never re-render.
    const sortedHint = `${col.label}: ${col.hint}`;
    const showHint = (text) => {
        if (hintRef.current) hintRef.current.textContent = text;
    };
    const hintProps = (text) => ({
        onMouseEnter: () => showHint(text),
        onFocus: () => showHint(text),
        onMouseLeave: () => showHint(sortedHint),
        onBlur: () => showHint(sortedHint),
    });

    const exportCsv = () => {
        const csv = toCsv(CSV_COLUMNS, rows.map((r) => ({ ...r, form: form.get(r.p.id) })));
        downloadCsv(`goodminton-table-${season.year}-${scope === 'all' ? 'everyone' : 'regulars'}.csv`, csv);
    };

    return (
        <div>
            <div className="page-head">
                <div>
                    <div className="folio">
                        <b>p. 3</b> who’s on top in {season.year}
                    </div>
                    <h1 className="page-title">The Table</h1>
                    <p className="page-subtitle">
                        Every number from {season.totals.tournaments} tournaments and {season.totals.matches} matches, live. Sort by
                        anything; tap a player for their card.
                    </p>
                </div>
                <Link to="/titles" className="btn-secondary">
                    Title holders
                </Link>
            </div>

            <div className="toolbar">
                <label className="search-field">
                    <Search size={17} aria-hidden="true" />
                    <span className="sr-only">Find a player</span>
                    <input className="input-field" placeholder="Find a player" value={query} onChange={(e) => setQuery(e.target.value)} />
                </label>
                <div className="segmented" role="group" aria-label="Who to include">
                    {[
                        ['regulars', `Regulars (${REGULAR_MIN}+ matches)`],
                        ['all', 'Everyone'],
                    ].map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={scope === key} onClick={() => setScope(key)}>
                            {scope === key && (
                                <motion.span
                                    layoutId={reduce ? undefined : 'scope-thumb'}
                                    className="segmented-thumb"
                                    transition={layoutSpring}
                                />
                            )}
                            {label}
                        </button>
                    ))}
                </div>
                <button type="button" className="btn-secondary lb-export" onClick={exportCsv} disabled={rows.length === 0}>
                    <Download size={16} aria-hidden="true" /> CSV
                </button>
            </div>

            <div className="sort-chips" role="group" aria-label="Sort by">
                {CHIP_KEYS.map((key) => {
                    const c = COLUMNS.find((x) => x.key === key);
                    const on = sort.key === key;
                    return (
                        <button key={key} type="button" className="sort-chip" aria-pressed={on} onClick={() => setKey(key)}>
                            {on && (
                                <motion.span
                                    layoutId={reduce ? undefined : 'sort-thumb'}
                                    className="sort-chip-thumb"
                                    transition={layoutSpring}
                                />
                            )}
                            {c.label}
                            {on && (sort.dir === 'desc' ? ' ↓' : ' ↑')}
                        </button>
                    );
                })}
            </div>

            {!wide && (
                <p className="lb-hint" aria-live="polite">
                    <strong>{col.label}:</strong> {col.hint}
                </p>
            )}

            {!searching && <Podium key={`${sort.key}-${sort.dir}-${scope}`} rows={rows} col={col} />}

            {rows.length === 0 ? (
                <EmptyState icon={Search} title="Nobody by that name" description="Try a first name, or switch to Everyone." />
            ) : (
                !wide ? (
                    /* phones: a list with the chosen stat on the right */
                    <ol className="lb-list" ref={listRef}>
                        {rows.map((row, i) => (
                            <li key={row.p.id} data-flip-id={row.p.id}>
                                <Link to={`/players/${row.p.id}`} className="lb-row">
                                    <span className="leader-rank">{row.rank}</span>
                                    <PlayerMark id={row.p.id} name={row.p.name} size={38} />
                                    <span style={{ minWidth: 0 }}>
                                        <span className="lb-row-name">
                                            {row.p.name}
                                            {row.p.id === user?.id && <span className="lb-me"> · you</span>}
                                        </span>
                                        <span className="lb-row-sub">
                                            {formatRecord(row.p.wins, row.p.losses)} · {fmt(row.p.winRate, 'pct0')}
                                            <FormDots form={form.get(row.p.id)} />
                                        </span>
                                    </span>
                                    <span className="lb-row-value">
                                        {fmt(row.value, col.format)}
                                        <small>{col.short}</small>
                                    </span>
                                    <span
                                        key={`${sort.key}-${sort.dir}-${scope}`}
                                        className="lb-row-bar"
                                        aria-hidden="true"
                                        style={{ width: `${Math.max(2, barOf(row.value) * 100)}%`, '--i': Math.min(i, 12) }}
                                    />
                                </Link>
                            </li>
                        ))}
                    </ol>
                ) : (
                    /* desktop: the full table */
                    <div className="lb-table-wrap">
                        <p key={sort.key} className="lb-hint is-table" id="lb-hint" ref={hintRef} aria-live="polite">
                            {sortedHint}
                        </p>
                        <table className="lb-table" style={widths} aria-describedby="lb-hint">
                            <thead>
                                <tr>
                                    <th className="is-left lb-head-rank">
                                        <span className="lb-head">#</span>
                                    </th>
                                    <th className="is-left">
                                        <span className="lb-head">Player</span>
                                    </th>
                                    {COLUMNS.map((c) => {
                                        const on = sort.key === c.key;
                                        return (
                                            <th key={c.key} aria-sort={on ? (sort.dir === 'desc' ? 'descending' : 'ascending') : 'none'}>
                                                <button type="button" className="lb-sort" data-active={on} onClick={() => setKey(c.key)} aria-label={`Sort by ${c.label.toLowerCase()}`} {...hintProps(`${c.label}: ${c.hint}`)}>
                                                    {on && (sort.dir === 'desc' ? <ArrowDown size={12} strokeWidth={2.5} /> : <ArrowUp size={12} strokeWidth={2.5} />)}
                                                    {c.short}
                                                </button>
                                            </th>
                                        );
                                    })}
                                    <th>
                                        <span className="lb-head" tabIndex={0} {...hintProps(`Form: ${FORM_HINT}`)}>
                                            Form
                                        </span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody ref={listRef}>
                                {rows.map((row, i) => (
                                    <tr key={row.p.id} data-flip-id={row.p.id} onClick={() => navigate(`/players/${row.p.id}`)}>
                                        <td className="is-left lb-rank">{row.rank}</td>
                                        <td className="is-left">
                                            <span className="lb-player">
                                                <PlayerMark id={row.p.id} name={row.p.name} size={30} />
                                                <Link to={`/players/${row.p.id}`} onClick={(e) => e.stopPropagation()}>
                                                    {row.p.name}
                                                </Link>
                                                {row.p.id === user?.id && <span className="lb-me">you</span>}
                                            </span>
                                        </td>
                                        {COLUMNS.map((c, ci) => {
                                            const on = c.key === sort.key;
                                            return (
                                                <td key={c.key} className={on ? 'is-sorted' : ''}>
                                                    <span className="lb-num" style={{ minWidth: `var(--w-${c.key})` }}>
                                                        {on && (
                                                            <span
                                                                key={`${sort.key}-${sort.dir}-${scope}`}
                                                                className="lb-cell-bar"
                                                                aria-hidden="true"
                                                                style={{ '--i': Math.min(i, 14) }}
                                                            />
                                                        )}
                                                        {cells.get(row.p.id)[ci]}
                                                    </span>
                                                </td>
                                            );
                                        })}
                                        <td>
                                            <FormDots form={form.get(row.p.id)} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )
            )}
            <p className="lb-note">
                {scope === 'regulars'
                    ? `Showing players with ${REGULAR_MIN} or more matches. `
                    : 'Showing everyone who played this year. '}
                Clutch is the win rate in matches decided by 3 points or fewer. Form is the last five matches, newest on the right. The CSV has every
                column plus runner-ups, knockout record, point share and favourite partner.
            </p>
        </div>
    );
}
