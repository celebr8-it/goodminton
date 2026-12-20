import { rate, playerPath, comparePath } from './helpers';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Avatar } from './AnalyticsUI';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Columns3, Copy, Download, Info, RotateCcw, Search } from 'lucide-react';
import { columnGroups, columns } from '../../lib/analyticsColumns';

function valueFor(row, column) {
    const value = row[column.key];
    if (value == null) return '—';
    if (column.kind === 'rate') return rate(value);
    if (column.kind === 'diff' && value > 0) return '+' + value;
    return value;
}

function csvField(value, kind = 'text') {
    const literal = String(value);
    const safe = kind === 'text' && /^[\s]*[=+\-@\t\r]/.test(literal) ? "'" + literal : literal;
    return '"' + safe.replaceAll('"', '""') + '"';
}

function ColumnHelp({ label, hint }) {
    const tooltipId = useId();
    const [position, setPosition] = useState(null);
    const show = event => {
        const rect = event.currentTarget.getBoundingClientRect();
        const width = Math.min(320, window.innerWidth - 24);
        const left = Math.max(12, Math.min(rect.left - width / 2, window.innerWidth - width - 12));
        const vertical = rect.bottom + 180 < window.innerHeight
            ? { top: rect.bottom + 8 } : { bottom: window.innerHeight - rect.top + 8 };
        setPosition({ width, left, ...vertical });
    };
    useEffect(() => {
        if (!position) return;
        const hide = () => setPosition(null);
        window.addEventListener('scroll', hide, true);
        window.addEventListener('resize', hide);
        return () => {
            window.removeEventListener('scroll', hide, true);
            window.removeEventListener('resize', hide);
        };
    }, [position]);
    return <span className="analytics-help">
        <button type="button" aria-label={`Explain ${label}`} aria-expanded={!!position} aria-describedby={tooltipId}
            onMouseEnter={show} onMouseLeave={() => setPosition(null)} onFocus={show} onBlur={() => setPosition(null)}
            onClick={show} onKeyDown={event => { if (event.key === 'Escape') setPosition(null); }}>
            <Info size={13} />
        </button>
        {createPortal(<span className="analytics-tooltip" hidden={!position} style={position}
            id={tooltipId} role="tooltip">{hint}</span>, document.body)}
    </span>;
}

function SheetMenu({ label, icon, primary = false, disabled, children }) {
    const [open, setOpen] = useState(false);
    const root = useRef(null);
    const trigger = useRef(null);
    const id = useId();
    useEffect(() => {
        if (!open) return;
        const dismiss = event => {
            if (!root.current.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', dismiss);
        return () => document.removeEventListener('pointerdown', dismiss);
    }, [open]);
    const close = () => {
        setOpen(false);
        trigger.current.focus();
    };
    return <div className="sheet-menu" ref={root}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
        onKeyDown={event => { if (event.key === 'Escape' && open) close(); }}>
        <button type="button" ref={trigger} className={primary ? 'btn-primary' : 'btn-secondary'}
            disabled={disabled} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            {icon}{label}<ChevronDown size={14} />
        </button>
        <div className="sheet-menu-panel" id={id} hidden={!open} role="group" aria-label={label}
            onClick={event => { if (event.target.closest('button')) close(); }}>
            {children}
        </div>
    </div>;
}

export default function Leaderboard({ rows }) {
    const sheet = useRef(null);
    const [params, setParams] = useSearchParams();
    const [feedback, setFeedback] = useState('');
    const [copyFallback, setCopyFallback] = useState('');
    const hidden = (params.get('columns') ?? '').split(',').filter(Boolean).map(Number);
    const visible = columns.filter(column => !hidden.includes(column.group));
    const key = visible.find(column => column.key === (params.get('sort') ?? 'win'))?.key ?? 'name';
    const dir = params.get('dir') ?? (key === 'name' ? 'asc' : 'desc');
    const query = params.get('q') ?? '';
    const min = params.get('min') ?? '0';
    const [edges, setEdges] = useState({ start: true, end: false });
    useEffect(() => {
        const region = sheet.current;
        const measure = () => {
            const start = region.scrollLeft < 1;
            const end = region.scrollLeft + region.clientWidth >= region.scrollWidth - 1;
            setEdges(previous => previous.start === start && previous.end === end ? previous : { start, end });
        };
        const observer = new ResizeObserver(measure);
        observer.observe(region);
        observer.observe(region.querySelector('table'));
        region.addEventListener('scroll', measure);
        return () => {
            observer.disconnect();
            region.removeEventListener('scroll', measure);
        };
    }, []);
    const pageColumns = direction => {
        const region = sheet.current;
        const player = region.querySelector('th:nth-child(2)');
        const space = region.clientWidth - player.offsetWidth - region.querySelector('th').offsetWidth;
        region.scrollBy({ left: direction * Math.max(70, space - 36) });
    };
    const rowParams = new URLSearchParams(params);
    if (!rowParams.has('type')) rowParams.set('type', 'tournaments');
    const update = (values, replace = false) => {
        if ('sort' in values || 'q' in values || 'min' in values) sheet.current.scrollTop = 0;
        setFeedback('');
        setCopyFallback('');
        setParams(previous => {
            const next = new URLSearchParams(previous);
            for (const [name, value] of Object.entries(values)) {
                if (value) next.set(name, value); else next.delete(name);
            }
            return next;
        }, { replace, preventScrollReset: true });
    };
    const term = query.trim().toLocaleLowerCase();
    const results = rows.filter(row => row.n >= Number(min) && (!term || row.search.some(name => name.includes(term))))
        .sort((a, b) => {
            const left = a[key], right = b[key];
            if ((left == null) !== (right == null)) return left == null ? 1 : -1;
            const comparison = left == null ? 0 : typeof left === 'string' ? left.localeCompare(right) : left - right;
            return comparison * (dir === 'asc' ? 1 : -1) || b.n - a.n || a.name.localeCompare(b.name);
        });
    const order = (column, reverse = true) => update({
        sort: column.key,
        dir: key === column.key && reverse ? (dir === 'asc' ? 'desc' : 'asc')
            : column.kind === 'text' ? 'asc' : 'desc',
    });
    const exportCsv = async copy => {
        const csv = [
            ['#', ...visible.map(column => column.label)].map(item => csvField(item)).join(','),
            ...results.map((row, index) => [csvField(index + 1, 'number'), ...visible.map(column =>
                csvField(row[column.key] == null ? '' : valueFor(row, column), column.kind))].join(',')),
        ].join('\r\n');
        if (copy) {
            try {
                await navigator.clipboard.writeText(csv);
                setFeedback('CSV copied.');
                setCopyFallback('');
            } catch {
                setCopyFallback(csv);
                setFeedback('Select and copy the CSV below.');
            }
            return;
        }
        const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'goodminton-player-stats.csv';
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setFeedback('CSV download started.');
    };
    const toggleGroup = index => {
        const hiding = !hidden.includes(index);
        const reset = hiding && visible.find(column => column.key === key)?.group === index;
        update({
            columns: (hiding ? [...hidden, index] : hidden.filter(item => item !== index)).join(','),
            ...(reset ? { sort: 'name', dir: 'asc' } : {}),
        });
    };
    return <section className="card analytics-leaderboard analytics-stack" aria-label="Player leaderboard">
        <header className="sheet-toolbar">
            <div className="analytics-sheet-title">
                <h2>Player stats</h2>
                <small aria-live="polite">{results.length === rows.length ? rows.length : results.length + ' of ' + rows.length} players</small>
            </div>
            <SheetMenu label="Columns" icon={<Columns3 size={16} />}>
                {columnGroups.map((group, i) => <label key={group}>
                    <input type="checkbox" checked={!hidden.includes(i)} onChange={() => toggleGroup(i)} />{group}
                </label>)}
            </SheetMenu>
            <SheetMenu label="Export" primary icon={<Download size={16} />} disabled={!results.length}>
                <button onClick={() => exportCsv(true)}><Copy size={16} />Copy as CSV</button>
                <button onClick={() => exportCsv(false)}><Download size={16} />Download CSV</button>
            </SheetMenu>
        </header>
        <div className="sheet-controls">
            <label className="sheet-search">
                <Search size={16} aria-hidden="true" />
                <input type="search" aria-label="Find a player" placeholder="Name or partner" value={query}
                    onChange={event => update({ q: event.target.value }, true)} />
            </label>
            <select aria-label="Minimum matches" title="Minimum matches played" value={min} onChange={event => update({ min: event.target.value })}>
                {[0, 5, 10, 15, 20, 30, 50].map(n => <option key={n} value={n}>{n ? n + '+ matches' : 'All players'}</option>)}
            </select>
            <div className="analytics-sheet-status">
                <label>Sort by <select value={key} onChange={event => {
                    const index = visible.findIndex(column => column.key === event.target.value);
                    order(visible[index], false);
                    const cells = sheet.current.querySelectorAll('th');
                    sheet.current.scrollLeft = index < 2 ? 0 : cells[index + 1].offsetLeft - cells[2].offsetLeft;
                }}>
                    {visible.map(column => <option key={column.key} value={column.key}>{column.label}</option>)}
                </select></label>
                <button className="btn-secondary" aria-label="Reverse sort" title="Reverse sort" onClick={() => order(visible.find(column => column.key === key))}>
                    {dir === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                </button>
                <button className="btn-secondary" aria-label="Reset sort" title="Reset sort" onClick={() => {
                    sheet.current.scrollLeft = 0;
                    update({ sort: 'win', dir: 'desc', columns: hidden.filter(group => group !== 0).join(',') });
                }}><RotateCcw size={15} /></button>
            </div>
            {!(edges.start && edges.end) && <div className="sheet-paging">
                <button type="button" className="btn-secondary" disabled={edges.start}
                    aria-label="Previous columns" title="Previous columns" onClick={() => pageColumns(-1)}><ArrowLeft size={16} /></button>
                <button type="button" className="btn-secondary" disabled={edges.end}
                    aria-label="Next columns" title="Next columns" onClick={() => pageColumns(1)}><ArrowRight size={16} /></button>
            </div>}
        </div>
        <span role="status">{feedback}</span>
        {copyFallback && <textarea aria-label="CSV text" readOnly value={copyFallback} onFocus={event => event.target.select()} />}
        <div ref={sheet} className="analytics-sheet-scroll" tabIndex={0} role="region" aria-label="Sortable player statistics">
            <table className="analytics-sheet"><thead><tr>
                <th scope="col"># <ColumnHelp label="Row number" hint="Position after filtering and sorting. Missing values sort last. Equal values are ordered by matches played, then name." /></th>
                {visible.map(column => <th scope="col" key={column.key} aria-sort={key === column.key ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    <button onClick={() => order(column)}>{column.label}{key === column.key ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}</button>
                    <ColumnHelp label={column.label} hint={column.hint} />
                </th>)}
            </tr></thead><tbody>{results.map((row, index) => <tr key={row.player.id}>
                <td><span className="sheet-rank">{index + 1}</span></td>{visible.map(column => <td key={column.key}
                    className={column.key === 'titles' && row.titles ? 'title-cell' : column.key === 'seconds' && row.seconds ? 'runner-cell' : ''}
                    data-active={column.key === key}
                    style={column.kind === 'rate' && row[column.key] != null ? { '--heat': (row[column.key] * 22) + '%' } : undefined}>
                    {column.key === 'name' ? <Link className="sheet-player" data-color={row.name.charCodeAt(0) % 3} to={playerPath(row.player.id, rowParams)}>
                        <Avatar player={row.player} />{row.name}
                    </Link>
                        : column.key === 'topPartner' && row.favourite ? <Link to={comparePath(row.player.id, row.favourite.player.id, true, rowParams)}>{row.topPartner}</Link>
                            : valueFor(row, column)}
                </td>)}
            </tr>)}</tbody></table>
            {!results.length && <div className="analytics-no-results">
                {rows.length ? <>
                    <p>No players match your search and minimum matches.</p>
                    <button className="btn-secondary" onClick={() => update({ q: '', min: '' })}>Clear player filters</button>
                </> : <p>No results for this selection. Try a different period, group or match type.</p>}
            </div>}
        </div>
        <small>Both doubles partners receive the team’s result and scores. Shading increases with the percentage.</small>
    </section>;
}
