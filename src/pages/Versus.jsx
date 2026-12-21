import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeftRight, Swords } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useSeason, RECAP_YEAR, headToHead, partnership, frequentOpponents } from '../features/stats';
import PlayerPicker from '../components/PlayerPicker';
import PlayerMark from '../components/ui/PlayerMark';
import CountUp from '../components/ui/CountUp';
import CourtLines from '../components/ui/CourtLines';
import LogRow from '../components/ui/LogRow';
import { stageLabel } from '../lib/stageLabel';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { EASE_OUT, EASE_IN_OUT } from '../lib/motion';
import '../styles/stats.css';

import { formatRecord } from '../lib/record';
const layoutSpring = { type: 'spring', duration: 0.45, bounce: 0.14 };
const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`);
const first = (name = '') => name.split(' ')[0];

/* ---------------------------------------------------------------- */

function Scoreboard({ left, right, leftValue, rightValue, leftCap, rightCap, mid, children }) {
    const lead = leftValue === rightValue ? null : leftValue > rightValue ? 'l' : 'r';
    return (
        <section className="vs-court" aria-label="Scoreboard">
            <CourtLines className="vs-court-lines" preserveAspectRatio="none" strokeWidth={1.4} />
            <div className="vs-score">
                <div className={`vs-side ${lead === 'l' ? 'is-lead' : ''}`}>
                    <span className="vs-side-name">{left}</span>
                    <CountUp className="vs-num" value={leftValue} duration={1.1} delay={0.15} />
                    <span className="vs-side-cap">{leftCap}</span>
                </div>
                <div className="vs-mid">{mid}</div>
                <div className={`vs-side ${lead === 'r' ? 'is-lead' : ''}`}>
                    <span className="vs-side-name">{right}</span>
                    <CountUp className="vs-num" value={rightValue} duration={1.1} delay={0.15} />
                    <span className="vs-side-cap">{rightCap}</span>
                </div>
            </div>
            {children}
        </section>
    );
}

function Tug({ a, b }) {
    const reduce = useReducedMotion();
    const total = a + b;
    const share = total > 0 ? a / total : 0.5;
    return (
        <div className="vs-tug" aria-hidden="true">
            <motion.span
                className="is-a"
                initial={reduce ? false : { width: '50%' }}
                animate={{ width: `${share * 100}%` }}
                transition={{ duration: 1.2, ease: EASE_IN_OUT, delay: 0.4 }}
            />
            <motion.span
                className="is-b"
                initial={reduce ? false : { width: '50%' }}
                animate={{ width: `${(1 - share) * 100}%` }}
                transition={{ duration: 1.2, ease: EASE_IN_OUT, delay: 0.4 }}
            />
        </div>
    );
}

/** One mirrored row: A's bar grows left, B's grows right, the better side is inked. */
function StatRow({ label, a, b, format = 'int', lowerIsBetter = false, index = 0 }) {
    const reduce = useReducedMotion();
    const max = Math.max(Math.abs(a ?? 0), Math.abs(b ?? 0), 1);
    const better = a == null || b == null || a === b ? null : (a > b) !== lowerIsBetter ? 'a' : 'b';
    const side = (key, v) => (
        <div className={`vs-stat-side is-${key} ${better === key ? 'is-better' : ''}`}>
            <span className="vs-stat-val">{v == null ? '—' : <CountUp value={v} format={format} duration={0.9} delay={0.2 + index * 0.05} />}</span>
            <span className="vs-stat-track">
                <motion.span
                    className="vs-stat-fill"
                    style={{ width: `${Math.max(4, ((Math.abs(v ?? 0)) / max) * 100)}%` }}
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.25 + index * 0.06 }}
                />
            </span>
        </div>
    );
    return (
        <div className="vs-stat">
            {side('a', a)}
            <span className="vs-stat-label">{label}</span>
            {side('b', b)}
        </div>
    );
}

/* ---------------------------------------------------------------- */

function Against({ season, a, b }) {
    const h = useMemo(() => headToHead(season, a.id, b.id), [season, a.id, b.id]);
    const names = (ids) => ids.map((id) => first(season.playersById.get(id)?.name)).join(' & ');

    if (h.meetings === 0) {
        return (
            <div className="vs-empty">
                <h3>Never met across the net.</h3>
                <p>
                    {first(a.name)} and {first(b.name)} have not played each other in {season.year}. Someone book a court.
                </p>
            </div>
        );
    }

    const verdict =
        h.a.wins === h.b.wins
            ? 'Dead level. Nobody gets bragging rights.'
            : `${first(h.a.wins > h.b.wins ? a.name : b.name)} leads ${formatRecord(Math.max(h.a.wins, h.b.wins), Math.min(h.a.wins, h.b.wins))}.`;

    return (
        <>
            <Scoreboard
                left={a.name}
                right={b.name}
                leftValue={h.a.wins}
                rightValue={h.b.wins}
                leftCap="wins"
                rightCap="wins"
                mid={
                    <>
                        <strong>{h.meetings}</strong>
                        {h.meetings === 1 ? 'meeting' : 'meetings'}
                    </>
                }
            >
                <Tug a={h.a.wins} b={h.b.wins} />
                <div className="vs-form" aria-label={`Last ${h.form.length} meetings from ${first(a.name)}'s side`}>
                    <span>{first(a.name)}, last {h.form.length}:</span>
                    {[...h.form].reverse().map((w, i) => (
                        <motion.i
                            key={i}
                            className={w ? 'w' : ''}
                            initial={{ scale: 0.6, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.3, ease: EASE_OUT, delay: 1 + i * 0.07 }}
                        />
                    ))}
                </div>
            </Scoreboard>

            <p className="page-head-note" style={{ marginBottom: 14 }}>
                {verdict}
            </p>

            <div className="sheet-heading">
                <h2>Tale of the tape</h2>
            </div>
            <div className="vs-stats">
                <StatRow index={0} label="Matches won" a={h.a.wins} b={h.b.wins} />
                <StatRow index={1} label="Sets won" a={h.a.sets} b={h.b.sets} />
                <StatRow index={2} label="Points scored" a={h.a.points} b={h.b.points} />
                <StatRow index={3} label="Points a meeting" a={h.a.points / h.meetings} b={h.b.points / h.meetings} format="dec1" />
                <StatRow index={4} label={`Close games (${h.closeGames})`} a={h.a.closeWins} b={h.b.closeWins} />
                {h.finals > 0 && <StatRow index={5} label={`Finals (${h.finals})`} a={h.a.finalsWon} b={h.b.finalsWon} />}
                <StatRow index={6} label="Biggest win" a={h.a.biggestWin?.margin ?? null} b={h.b.biggestWin?.margin ?? null} format="signed" />
            </div>

            <div className="sheet-heading">
                <h2>Every meeting</h2>
                <span className="sheet-heading-action" style={{ textDecoration: 'none' }}>
                    Newest first
                </span>
            </div>
            <ol className="log">
                {h.log.map((e, i) => (
                    <LogRow
                        key={e.id}
                        index={i}
                        entry={e}
                        won={e.aWon}
                        title={`${e.aWon ? first(a.name) : first(b.name)} won by ${e.margin}`}
                        meta={`${e.tournamentName} · ${stageLabel(e)} · ${[first(a.name), names(e.aPartners)].filter(Boolean).join(' & ')} v ${[first(b.name), names(e.bPartners)].filter(Boolean).join(' & ')}`}
                    />
                ))}
            </ol>
        </>
    );
}

function Together({ season, a, b }) {
    const reduce = useReducedMotion();
    const t = useMemo(() => partnership(season, a.id, b.id), [season, a.id, b.id]);
    const names = (ids) => ids.map((id) => first(season.playersById.get(id)?.name)).join(' & ');

    if (t.matches === 0) {
        return (
            <div className="vs-empty">
                <h3>Never shared a side of the net.</h3>
                <p>
                    {first(a.name)} and {first(b.name)} have not partnered up in {season.year}. Untested chemistry.
                </p>
            </div>
        );
    }

    const chem = t.chemistry;
    const verdict =
        chem == null
            ? 'Not enough games apart to compare.'
            : chem >= 0.08
                ? 'Better together. Noticeably.'
                : chem >= 0.02
                    ? 'A good fit. The numbers agree.'
                    : chem > -0.02
                        ? 'Exactly as good together as apart.'
                        : 'Better apart, statistically. Sorry.';
    const bars = [
        { label: 'Together', value: t.winRate, together: true },
        { label: `${first(a.name)} without ${first(b.name)}`, value: t.aSolo.winRate },
        { label: `${first(b.name)} without ${first(a.name)}`, value: t.bSolo.winRate },
    ];

    return (
        <>
            <Scoreboard
                left={`${first(a.name)} & ${first(b.name)}`}
                right="Their opponents"
                leftValue={t.wins}
                rightValue={t.losses}
                leftCap="won"
                rightCap="won"
                mid={
                    <>
                        <strong>{pct(t.winRate)}</strong>
                        win rate
                    </>
                }
            >
                <Tug a={t.wins} b={t.losses} />
            </Scoreboard>

            <div className="sheet-heading">
                <h2>Chemistry</h2>
            </div>
            <div className="chem">
                {bars.map((row, i) => (
                    <div key={row.label} className={`chem-row ${row.together ? 'is-together' : ''}`}>
                        <span className="chem-row-label">{row.label}</span>
                        <span className="chem-track">
                            <motion.span
                                className="chem-fill"
                                style={{ display: 'block', width: `${Math.max(2, (row.value ?? 0) * 100)}%` }}
                                initial={reduce ? false : { scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.2 + i * 0.12 }}
                            />
                        </span>
                        <span>{pct(row.value)}</span>
                    </div>
                ))}
                <p className="chem-verdict">
                    {chem != null && (
                        <>
                            {chem >= 0 ? '+' : '−'}
                            {Math.abs(Math.round(chem * 100))} points against their usual. {' '}
                        </>
                    )}
                    {verdict}
                </p>
            </div>

            <dl className="facts">
                <div>
                    <dt>Matches</dt>
                    <dd>
                        <CountUp value={t.matches} delay={0.2} />
                    </dd>
                </div>
                <div>
                    <dt>Events together</dt>
                    <dd>
                        <CountUp value={t.tournaments} delay={0.25} />
                    </dd>
                </div>
                <div>
                    <dt>Cups together</dt>
                    <dd>
                        <CountUp value={t.titles.length} delay={0.3} />
                        {t.runnerUps.length > 0 && <small> +{t.runnerUps.length} runner-up</small>}
                    </dd>
                </div>
                <div>
                    <dt>Best run</dt>
                    <dd>
                        <CountUp value={t.longestStreak} delay={0.35} />
                        <small> wins</small>
                    </dd>
                </div>
                <div>
                    <dt>Points for</dt>
                    <dd>
                        <CountUp value={t.pointsFor} delay={0.4} />
                    </dd>
                </div>
                <div>
                    <dt>Points against</dt>
                    <dd>
                        <CountUp value={t.pointsAgainst} delay={0.45} />
                    </dd>
                </div>
                <div>
                    <dt>Close games</dt>
                    <dd>
                        {formatRecord(t.closeWins, t.closeGames - t.closeWins)}
                    </dd>
                </div>
                <div>
                    <dt>Biggest win</dt>
                    <dd>{t.bestWin ? `+${t.bestWin.margin}` : '—'}</dd>
                </div>
            </dl>

            {t.titles.length > 0 && (
                <p className="page-head-note" style={{ marginBottom: 24 }}>
                    Lifted together: {t.titles.map((x) => x.tournamentName).join(', ')}.
                </p>
            )}

            <div className="sheet-heading">
                <h2>Every match together</h2>
                <span className="sheet-heading-action" style={{ textDecoration: 'none' }}>
                    Newest first
                </span>
            </div>
            <ol className="log">
                {t.log.map((e, i) => (
                    <LogRow
                        key={e.id}
                        index={i}
                        entry={e}
                        won={e.won}
                        title={`${e.won ? 'Won' : 'Lost'} against ${names(e.opponents) || 'unknown'}`}
                        meta={`${e.tournamentName} · ${stageLabel(e)} · by ${e.margin}`}
                    />
                ))}
            </ol>
        </>
    );
}

/* ---------------------------------------------------------------- */

export default function Versus() {
    const { user } = useAuth();
    const reduce = useReducedMotion();
    const { status, season, error, reload } = useSeason(RECAP_YEAR);
    const [params, setParams] = useSearchParams();

    const mode = params.get('mode') === 'together' ? 'together' : 'against';
    const aId = params.get('a') || (season?.playersById.has(user?.id) ? user.id : null);
    const bId = params.get('b');

    const update = (patch) => {
        const next = new URLSearchParams(params);
        if (!next.get('a') && aId) next.set('a', aId);
        Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        setParams(next, { replace: true });
    };

    if (status === 'loading') return <LoadingSpinner label="Setting up the court…" />;
    if (status === 'error') {
        return (
            <EmptyState
                icon={Swords}
                title="Couldn’t load the season"
                description={error?.message || 'Check your connection and try again.'}
                action={{ label: 'Try again', onClick: reload }}
            />
        );
    }

    const a = aId ? season.playersById.get(aId) : null;
    const b = bId ? season.playersById.get(bId) : null;
    const picks = a
        ? mode === 'against'
            ? frequentOpponents(season, a.id, 5).map((o) => ({ id: o.id, n: o.matches, label: 'meetings' }))
            : a.partners.slice(0, 5).map((p) => ({ id: p.id, n: p.matches, label: 'together' }))
        : [];

    return (
        <div>
            <div className="page-head">
                <div>
                    <div className="folio">
                        <b>p. 5</b> settle it
                    </div>
                    <h1 className="page-title">{mode === 'against' ? 'Head to head' : 'Better together?'}</h1>
                    <p className="page-subtitle">
                        {mode === 'against'
                            ? 'Pick two players. See every time they met across the net, and who has the upper hand.'
                            : 'Pick two partners. See their record on the same side, and whether they win more together than apart.'}
                    </p>
                </div>
                <div className="segmented" role="group" aria-label="Mode">
                    {[
                        ['against', 'Against'],
                        ['together', 'Together'],
                    ].map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={mode === key} onClick={() => update({ mode: key === 'together' ? 'together' : null })}>
                            {mode === key && (
                                <motion.span layoutId={reduce ? undefined : 'mode-thumb'} className="segmented-thumb" transition={layoutSpring} />
                            )}
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="vs-pickers">
                <PlayerPicker players={season.players} value={a?.id} exclude={b?.id} onChange={(id) => update({ a: id })} label="First player" />
                <div className="vs-center">
                    <motion.div
                        key={mode}
                        className="vs-join"
                        initial={reduce ? false : { opacity: 0, scale: 0.8, rotate: -8 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        transition={{ duration: 0.35, ease: EASE_OUT }}
                    >
                        {mode === 'against' ? 'vs' : '&'}
                    </motion.div>
                    {a && b && (
                        <button type="button" className="vs-swap" aria-label="Swap players" title="Swap sides" onClick={() => update({ a: b.id, b: a.id })}>
                            <ArrowLeftRight size={14} strokeWidth={2.5} />
                        </button>
                    )}
                </div>
                <PlayerPicker
                    players={season.players}
                    value={b?.id}
                    exclude={a?.id}
                    onChange={(id) => update({ b: id })}
                    label={mode === 'against' ? 'Opponent' : 'Partner'}
                />
            </div>

            {a && !b && picks.length > 0 && (
                <div style={{ marginBottom: 28 }}>
                    <div className="folio">{mode === 'against' ? `${first(a.name)} plays these most` : `${first(a.name)}'s usual partners`}</div>
                    <div className="quick-picks">
                        {picks.map((p) => {
                            const name = season.playersById.get(p.id)?.name || 'Unknown';
                            return (
                                <button key={p.id} type="button" className="quick-pick" onClick={() => update({ b: p.id })}>
                                    <PlayerMark id={p.id} name={name} size={32} />
                                    {name} <small>· {p.n} {p.label}</small>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {a && b ? (
                <div key={`${mode}-${a.id}-${b.id}`}>
                    {mode === 'against' ? <Against season={season} a={a} b={b} /> : <Together season={season} a={a} b={b} />}
                </div>
            ) : (
                <div className="vs-court" style={{ minHeight: 220, display: 'grid', placeItems: 'center' }}>
                    <CourtLines className="vs-court-lines" preserveAspectRatio="none" strokeWidth={1.4} />
                    <p className="hand" style={{ fontSize: 22, color: '#f3ecdf', textAlign: 'center', maxWidth: '22ch' }}>
                        {a ? `Now pick ${mode === 'against' ? 'an opponent' : 'a partner'} for ${first(a.name)}.` : 'Pick two players to put on court.'}
                    </p>
                </div>
            )}
        </div>
    );
}
