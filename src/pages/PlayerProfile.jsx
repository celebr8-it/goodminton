/**
 * The player card: one player's 2026 as a page in the scrapbook.
 * /players/:playerId, and /profile for whoever is signed in.
 */

import React, { useMemo, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Heart, Sparkles, Skull, Target, Trophy, Medal, GitBranch, Circle, Play, Swords, UserRound } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useSeason, RECAP_YEAR, computeTitles, playerProfile, CLOSE_GAME_MARGIN } from '../features/stats';
import { BELT_META } from '../features/stats/beltMeta';
import PlayerMark from '../components/ui/PlayerMark';
import CountUp from '../components/ui/CountUp';
import Doodle from '../components/ui/Doodle';
import { Highlight } from '../components/ui/Marks';
import LogRow from '../components/ui/LogRow';
import { stageLabel } from '../lib/stageLabel';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { EASE_OUT, EASE_IN_OUT } from '../lib/motion';
import '../styles/stats.css';
import '../styles/profile.css';

import { formatRecord } from '../lib/record';
const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`);
const first = (name = '') => name.split(' ')[0];
const shortDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const ordinal = (n) => {
    const v = n % 100;
    const suffix = v >= 11 && v <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
    return `${n}${suffix}`;
};

const RESULT = {
    cup: { label: 'Cup', icon: Trophy },
    'runner-up': { label: 'Runner-up', icon: Medal },
    playoffs: { label: 'Playoffs', icon: GitBranch },
    league: { label: 'League', icon: Circle },
};

const BIG_MATCH = {
    rises: 'Saves the best for the knockouts.',
    fades: 'Cruises the league, wobbles in the knockouts.',
    steady: 'Same player in the league and the knockouts.',
};

/** Fade-and-rise on first view; nothing for reduced motion. */
function Rise({ children, delay = 0, className, as = 'div', ...rest }) {
    const reduce = useReducedMotion();
    const Tag = motion[as];
    return (
        <Tag
            className={className}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -40px 0px' }}
            transition={{ duration: 0.45, ease: EASE_OUT, delay }}
            {...rest}
        >
            {children}
        </Tag>
    );
}

/* ---------------------------------------------------------------- */

function Hero({ pr, isMe, meInSeason, meId, season }) {
    const reduce = useReducedMotion();
    const p = pr.player;
    const streak = pr.currentStreak;
    const chips = [
        p.ranks.wins <= 3 && `${ordinal(p.ranks.wins)} on wins`,
        p.ranks.titles <= 3 && p.titles.length > 0 && `${ordinal(p.ranks.titles)} on cups`,
        p.ranks.matches <= 3 && `${ordinal(p.ranks.matches)} on matches`,
        streak?.won && streak.length >= 2 && `On a ${streak.length}-win run`,
    ].filter(Boolean);

    return (
        <section className="pc-hero" aria-labelledby="pc-name">
            <span className="tape" aria-hidden="true" />
            <Doodle shape="star" className="pc-hero-doodle hide-sm" size={46} inView={false} delay={0.7} />
            <motion.div
                className="pc-hero-mark"
                initial={reduce ? false : { scale: 0.7, rotate: -14, opacity: 0 }}
                animate={{ scale: 1, rotate: -5, opacity: 1 }}
                transition={{ type: 'spring', duration: 0.7, bounce: 0.35, delay: 0.1 }}
            >
                <PlayerMark id={p.id} name={p.name} size={104} />
            </motion.div>
            <div className="pc-hero-text">
                <p className="pc-kicker">
                    player card · {season.year}
                    {isMe && <span className="pc-you">that’s you</span>}
                </p>
                <h1 id="pc-name" className="pc-name">
                    {p.name}
                </h1>
                <p className="pc-persona">
                    <Highlight delay={0.45}>{p.persona.title}</Highlight>
                </p>
                <p className="pc-line">{p.persona.line}</p>
                {chips.length > 0 && (
                    <ul className="pc-chips" aria-label="Standing">
                        {chips.map((c, i) => (
                            <motion.li
                                key={c}
                                initial={reduce ? false : { opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ type: 'spring', duration: 0.5, bounce: 0.4, delay: 0.55 + i * 0.08 }}
                            >
                                {c}
                            </motion.li>
                        ))}
                    </ul>
                )}
                <div className="pc-actions">
                    <Link to={`/recap/${p.id}`} className="btn-primary">
                        <Play size={16} aria-hidden="true" /> {isMe ? 'Watch my recap' : `Watch ${first(p.name)}’s recap`}
                    </Link>
                    {!isMe && meInSeason ? (
                        <Link to={`/versus?a=${meId}&b=${p.id}`} className="btn-secondary">
                            <Swords size={16} aria-hidden="true" /> Me vs {first(p.name)}
                        </Link>
                    ) : (
                        <Link to={`/versus?a=${p.id}`} className="btn-secondary">
                            <Swords size={16} aria-hidden="true" /> Head to head
                        </Link>
                    )}
                </div>
            </div>
        </section>
    );
}

function Numbers({ pr, season }) {
    const p = pr.player;
    const items = [
        ['Matches', <CountUp value={p.matches} delay={0.2} />, <small> {formatRecord(p.wins, p.losses)}</small>],
        ['Win rate', <CountUp value={p.winRate ?? 0} format="pct0" delay={0.25} />],
        ['Cups', <CountUp value={p.titles.length} delay={0.3} />, p.runnerUps.length > 0 && <small> +{p.runnerUps.length} runner-up</small>],
        ['Events', <CountUp value={p.tournaments} delay={0.35} />, <small> of {season.totals.tournaments}</small>],
        [`Clutch (≤${CLOSE_GAME_MARGIN} pts)`, p.closeGames ? <CountUp value={p.closeWinRate} format="pct0" delay={0.4} /> : '—', p.closeGames > 0 && <small> {formatRecord(p.closeWins, p.closeGames - p.closeWins)}</small>],
        ['Point share', <CountUp value={p.scoreRate ?? 0} format="pct0" delay={0.45} />],
        ['Best run', <CountUp value={p.longestWinStreak} delay={0.5} />, <small> wins</small>],
        ['Points scored', <CountUp value={p.pointsFor} delay={0.55} />],
    ];
    return (
        <dl className="facts pc-facts">
            {items.map(([label, value, extra], i) => (
                <Rise key={label} delay={0.05 + i * 0.04}>
                    <dt>{label}</dt>
                    <dd>
                        {value}
                        {extra}
                    </dd>
                </Rise>
            ))}
        </dl>
    );
}

/** Catmull-Rom through the points as cubic Béziers, with control points kept
 *  inside the plot so the curve never pokes past 0% or 100%. */
function smoothPath(pts, top, bottom) {
    const clampY = (v) => Math.min(bottom, Math.max(top, v));
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i += 1) {
        const p0 = pts[i - 1] || pts[i];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2] || p2;
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, clampY(p1[1] + (p2[1] - p0[1]) / 6)];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, clampY(p2[1] - (p3[1] - p1[1]) / 6)];
        d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
}

function TrendLine({ values }) {
    const [ref, seen] = useSeen();
    if (values.length < 2) return null;
    // The plot stretches to the card's width, so the line keeps a constant
    // stroke and the end dot is HTML pinned by percentage: an SVG circle
    // would stretch into an oval.
    const W = 320;
    const H = 96;
    const PAD = 8;
    const MAX_POINTS = 48;
    // Thin a long season to MAX_POINTS evenly spaced samples (always keeping
    // the latest) so single matches don't read as noise.
    const step = Math.max(1, (values.length - 1) / (MAX_POINTS - 1));
    const idx = [];
    for (let k = 0; k * step < values.length - 1; k += 1) idx.push(Math.round(k * step));
    idx.push(values.length - 1);
    // Fit the scale to this player's range, always showing the 50% line and
    // at least 25 points either side of it.
    const lo = Math.max(0, Math.min(0.25, Math.min(...values) - 0.08));
    const hi = Math.min(1, Math.max(0.75, Math.max(...values) + 0.08));
    const x = (i) => (i * W) / (values.length - 1);
    const y = (v) => PAD + ((hi - v) / (hi - lo)) * (H - PAD * 2);
    const d = smoothPath(idx.map((i) => [x(i), y(values[i])]), PAD, H - PAD);
    const last = values[values.length - 1];
    // The wipe and the dot are CSS transitions keyed off data-seen.
    return (
        <div ref={ref} className="pc-trend" data-seen={seen} role="img" aria-label={`Rolling win rate across the season, now ${pct(last)}`}>
            <span className="pc-trend-mid" style={{ top: `${(y(0.5) / H) * 100}%` }} aria-hidden="true">
                50%
            </span>
            <div className="pc-trend-plot">
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                    <path d={`M0 ${y(0.5)}H${W}`} className="pc-trend-half" vectorEffect="non-scaling-stroke" />
                </svg>
                <div className="pc-trend-wipe">
                    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                        <path d={d} className="pc-trend-line" vectorEffect="non-scaling-stroke" />
                    </svg>
                </div>
                <span className="pc-trend-dot" style={{ left: '100%', top: `${(y(last) / H) * 100}%` }} aria-hidden="true" />
            </div>
        </div>
    );
}

function FormGuide({ pr }) {
    const reduce = useReducedMotion();
    const streak = pr.currentStreak;
    const note = !streak?.length
        ? 'No matches yet.'
        : streak.won
            ? streak.length >= 3
                ? `On fire: ${streak.length} wins on the bounce.`
                : `Won the last ${streak.length === 1 ? 'one' : 'two'}.`
            : streak.length >= 3
                ? `${streak.length} losses in a row. Due a big one.`
                : `Lost the last ${streak.length === 1 ? 'one' : 'two'}. Shake it off.`;
    const now = pr.trend.at(-1);
    return (
        <Rise className="pc-card pc-form" as="section" aria-labelledby="pc-form-h">
            <h2 id="pc-form-h" className="pc-card-title">Form guide</h2>
            <ol className="pc-dots" aria-label={`Last ${pr.form.length} results, oldest first: ${pr.form.map((w) => (w ? 'won' : 'lost')).join(', ')}`}>
                {pr.form.map((w, i) => (
                    <motion.li
                        key={i}
                        className={w ? 'w' : 'l'}
                        initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                        whileInView={{ scale: 1, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ type: 'spring', duration: 0.45, bounce: 0.45, delay: 0.15 + i * 0.05 }}
                    >
                        {w ? 'W' : 'L'}
                    </motion.li>
                ))}
            </ol>
            <p className="pc-note">{note}</p>
            {pr.trend.length >= 2 ? (
                <div className="pc-trend-wrap">
                    <TrendLine values={pr.trend} />
                    <p className="pc-caption">
                        Win rate over each run of {pr.trendWindow} matches, all season. Now <strong>{pct(now)}</strong>.
                    </p>
                </div>
            ) : (
                <p className="pc-caption">The trend line shows up after a few more matches.</p>
            )}
        </Rise>
    );
}

/* Bars start at scaleX(0), which leaves them with no area for an
   IntersectionObserver to see, so the list or card that holds them
   decides when they grow. */
function useSeen() {
    const ref = useRef(null);
    const seen = useInView(ref, { once: true, amount: 0.2 });
    return [ref, seen];
}

function Meter({ label, won, total, index, seen }) {
    const reduce = useReducedMotion();
    const share = total ? won / total : 0;
    return (
        <div className="chem-row">
            <span className="chem-row-label">{label}</span>
            <span className="chem-track">
                <motion.span
                    className="chem-fill"
                    style={{ display: 'block', width: `${Math.max(2, share * 100)}%` }}
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={reduce || seen ? { scaleX: 1 } : undefined}
                    transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.2 + index * 0.12 }}
                />
            </span>
            <span>{total ? `${won}/${total}` : '—'}</span>
        </div>
    );
}

function Pressure({ pr }) {
    const p = pr.player;
    const s = pr.split;
    const [ref, seen] = useSeen();
    return (
        <Rise className="pc-card pc-pressure" as="section" aria-labelledby="pc-pressure-h" delay={0.08}>
            <h2 id="pc-pressure-h" className="pc-card-title">When it matters</h2>
            <div className="pc-meters" ref={ref}>
                <Meter seen={seen} index={0} label="League matches won" won={s.leagueW} total={s.leagueN} />
                <Meter seen={seen} index={1} label="Knockout matches won" won={s.playoffW} total={s.playoffN} />
                <Meter seen={seen} index={2} label="Finals won" won={p.titles.length} total={p.finals} />
                <Meter seen={seen} index={3} label={`Close games won (≤${CLOSE_GAME_MARGIN})`} won={p.closeWins} total={p.closeGames} />
            </div>
            <p className="pc-note">{s.bigMatch ? BIG_MATCH[s.bigMatch] : 'Not enough knockout games to judge yet.'}</p>
        </Rise>
    );
}

function SeasonPath({ pr, season }) {
    const reduce = useReducedMotion();
    if (!pr.path.length) return null;
    const c = pr.resultCounts;
    const summary = [c.cup && `${c.cup} ${c.cup === 1 ? 'cup' : 'cups'}`, c['runner-up'] && `${c['runner-up']} runner-up`, c.playoffs && `${c.playoffs} more playoff runs`]
        .filter(Boolean)
        .join(' · ');
    return (
        <section aria-labelledby="pc-path-h" className="pc-section">
            <div className="sheet-heading">
                <h2 id="pc-path-h">Season path</h2>
                <span className="sheet-heading-action" style={{ textDecoration: 'none' }}>
                    {pr.path.length} of {season.totals.tournaments} events
                </span>
            </div>
            {summary && <p className="page-head-note pc-path-summary">{summary}</p>}
            <ol className="pc-path">
                {pr.path.map((stop, i) => {
                    const r = RESULT[stop.result];
                    const Icon = r.icon;
                    return (
                        <motion.li
                            key={stop.id}
                            data-result={stop.result}
                            initial={reduce ? false : { opacity: 0, y: 12, rotate: 0 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: '0px -40px 0px 0px' }}
                            transition={{ duration: 0.4, ease: EASE_OUT, delay: Math.min(i, 8) * 0.05 }}
                        >
                            <Link to={`/tournaments/${stop.id}`} className="pc-stop">
                                <span className="pc-stop-date">{shortDate(stop.date)}</span>
                                <span className="pc-stop-name">{stop.name}</span>
                                <span className="pc-stop-foot">
                                    <span className="pc-stop-badge">
                                        <Icon size={13} aria-hidden="true" />
                                        {r.label}
                                    </span>
                                    <span className="pc-stop-wl">
                                        {formatRecord(stop.wins, stop.losses)}
                                    </span>
                                </span>
                            </Link>
                        </motion.li>
                    );
                })}
            </ol>
        </section>
    );
}

function PersonCard({ role, icon: Icon, person, record, to, empty, index }) {
    return (
        <Rise className="pc-person" delay={0.05 + index * 0.06}>
            <span className="pc-person-role">
                <Icon size={15} aria-hidden="true" />
                {role}
            </span>
            {person ? (
                <Link to={to} className="pc-person-link">
                    <PlayerMark id={person.id} name={person.name} size={44} />
                    <span>
                        <strong>{person.name}</strong>
                        <small>{record}</small>
                    </span>
                </Link>
            ) : (
                <p className="pc-person-empty">{empty}</p>
            )}
        </Rise>
    );
}

function People({ pr }) {
    const p = pr.player;
    const fav = p.favouritePartner;
    const duo = p.bestDuo;
    const together = (x) => `/versus?a=${p.id}&b=${x.id}&mode=together`;
    const against = (x) => `/versus?a=${p.id}&b=${x.id}`;
    return (
        <section aria-labelledby="pc-people-h" className="pc-section">
            <div className="sheet-heading">
                <h2 id="pc-people-h">The people</h2>
            </div>
            <div className="pc-people">
                <PersonCard index={0} role="Favourite partner" icon={Heart} person={fav} to={fav && together(fav)} record={fav && `${fav.matches} together · ${formatRecord(fav.wins, fav.losses)}`} empty="Plays solo, apparently." />
                <PersonCard index={1} role="Best duo" icon={Sparkles} person={duo} to={duo && together(duo)} record={duo && `${pct(duo.wins / duo.matches)} together · ${duo.matches} matches`} empty="Needs 5 games with someone first." />
                <PersonCard index={2} role="Nemesis" icon={Skull} person={p.nemesis} to={p.nemesis && against(p.nemesis)} record={p.nemesis && `Lost ${p.nemesis.losses} of ${p.nemesis.matches}`} empty="No nemesis. Lucky." />
                <PersonCard index={3} role="Favourite victim" icon={Target} person={p.victim} to={p.victim && against(p.victim)} record={p.victim && `Beat them ${p.victim.wins} of ${p.victim.matches}`} empty="Nobody beaten twice. Yet." />
            </div>
        </section>
    );
}

function BarList({ rows, hrefOf, accent }) {
    const reduce = useReducedMotion();
    const [ref, seen] = useSeen();
    const row = (r, i) => (
        <li key={r.id}>
            <Link to={hrefOf(r)} className="pc-list-row">
                <PlayerMark id={r.id} name={r.name} size={32} />
                <span className="pc-list-name">
                    {r.name}
                    <small>
                        {formatRecord(r.wins, r.losses)}
                        {r.small && ' · small sample'}
                    </small>
                </span>
                <span className="pc-list-bar" aria-hidden="true">
                    <motion.span
                        style={{ width: `${Math.max(3, (r.winRate ?? 0) * 100)}%`, background: accent }}
                        initial={reduce ? false : { scaleX: 0 }}
                        animate={reduce || seen ? { scaleX: 1 } : undefined}
                        transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.1 + Math.min(i, 5) * 0.05 }}
                    />
                </span>
                <span className="pc-list-rate">{pct(r.winRate)}</span>
            </Link>
        </li>
    );
    return (
        <ol className="pc-list" ref={ref}>
            {rows.map(row)}
        </ol>
    );
}

function PeopleList({ title, rows, hrefOf, accent, emptyText }) {
    const top = rows.slice(0, 5);
    const rest = rows.slice(5);
    return (
        <Rise className="pc-card" as="section">
            <h3 className="pc-card-title">{title}</h3>
            {rows.length ? (
                <>
                    <BarList rows={top} hrefOf={hrefOf} accent={accent} />
                    {rest.length > 0 && (
                        <details className="pc-more">
                            <summary>All {rows.length}</summary>
                            <BarList rows={rest} hrefOf={hrefOf} accent={accent} />
                        </details>
                    )}
                </>
            ) : (
                <p className="pc-caption">{emptyText}</p>
            )}
        </Rise>
    );
}

function Belts({ pr }) {
    if (!pr.belts.length) return null;
    return (
        <section aria-labelledby="pc-belts-h" className="pc-section">
            <div className="sheet-heading">
                <h2 id="pc-belts-h">Belts held right now</h2>
                <Link to="/titles">All ten</Link>
            </div>
            <div className="belt-rail">
                {pr.belts.map((b, i) => {
                    const Icon = BELT_META[b.key].icon;
                    return (
                        <Rise key={b.key} delay={0.05 + i * 0.05} style={{ display: 'grid' }}>
                            <Link to="/titles" className="belt-mini">
                                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                    <span className="belt-mini-name">{b.name}</span>
                                    <Icon size={16} aria-hidden="true" style={{ color: 'var(--ink-3)', flexShrink: 0 }} />
                                </span>
                                <span className="belt-mini-value">{b.display}</span>
                            </Link>
                        </Rise>
                    );
                })}
            </div>
        </section>
    );
}

function Extremes({ pr, season }) {
    const p = pr.player;
    const names = (ids) => ids.map((id) => first(season.playersById.get(id)?.name)).join(' & ') || 'unknown';
    const card = (kind, d) =>
        d && (
            <Rise className={`pc-extreme is-${kind}`} delay={kind === 'loss' ? 0.08 : 0}>
                <span className="pc-person-role">{kind === 'win' ? 'Biggest win' : 'Toughest loss'}</span>
                <strong className="pc-extreme-score">
                    {kind === 'win' ? '+' : '−'}
                    {d.margin}
                </strong>
                <span className="pc-extreme-sets">{d.score.map(([x, y]) => `${x}–${y}`).join(', ')}</span>
                <small>
                    {kind === 'win' ? 'v' : 'to'} {names(d.opponentIds)} · {d.tournamentName}
                </small>
            </Rise>
        );
    if (!p.bestWin && !p.worstLoss) return null;
    return (
        <div className="pc-extremes">
            {card('win', p.bestWin)}
            {card('loss', p.worstLoss)}
        </div>
    );
}

/* ---------------------------------------------------------------- */

export default function PlayerProfile() {
    const { playerId } = useParams();
    const { user } = useAuth();
    const { status, season, error, reload } = useSeason(RECAP_YEAR);
    const id = playerId || user?.id;
    const titles = useMemo(() => (season ? computeTitles(season) : null), [season]);
    const pr = useMemo(() => (season && id ? playerProfile(season, id, { titles }) : null), [season, id, titles]);

    if (!playerId && user?.id) return <Navigate to={`/players/${user.id}`} replace />;
    if (status === 'loading') return <LoadingSpinner label="Finding the player card…" />;
    if (status === 'error') {
        return (
            <EmptyState
                icon={UserRound}
                title="Couldn’t load the season"
                description={error?.message || 'Check your connection and try again.'}
                action={{ label: 'Try again', onClick: reload }}
            />
        );
    }
    if (!pr) {
        const isMe = id === user?.id;
        return (
            <EmptyState
                icon={UserRound}
                title={isMe ? `No ${season.year} matches for you yet` : `No ${season.year} matches for this player`}
                description="A player card appears after the first decided match in a live tournament."
                action={
                    <Link to="/leaderboard" className="btn-secondary">
                        See the table
                    </Link>
                }
            />
        );
    }

    const isMe = pr.player.id === user?.id;
    const meInSeason = Boolean(user && season.playersById.has(user.id));
    const p = pr.player;

    return (
        <div className="pc">
            <div className="folio">
                <b>p. 6</b> the player card
            </div>

            <Hero pr={pr} isMe={isMe} meInSeason={meInSeason} meId={user?.id} season={season} />
            <Numbers pr={pr} season={season} />

            <div className="pc-grid">
                <FormGuide pr={pr} />
                <Pressure pr={pr} />
            </div>

            <SeasonPath pr={pr} season={season} />
            <Belts pr={pr} />
            <People pr={pr} />

            <div className="pc-grid">
                <PeopleList
                    title="Partners"
                    rows={pr.partners}
                    accent="var(--mint)"
                    hrefOf={(r) => `/versus?a=${p.id}&b=${r.id}&mode=together`}
                    emptyText="No partners this season."
                />
                <PeopleList title="Opponents" rows={pr.opponents} accent="var(--form)" hrefOf={(r) => `/versus?a=${p.id}&b=${r.id}`} emptyText="No opponents this season." />
            </div>

            <Extremes pr={pr} season={season} />

            <section aria-labelledby="pc-recent-h" className="pc-section">
                <div className="sheet-heading">
                    <h2 id="pc-recent-h">Latest matches</h2>
                    <span className="sheet-heading-action" style={{ textDecoration: 'none' }}>
                        Newest first
                    </span>
                </div>
                <ol className="log">
                    {pr.recent.map((e, i) => {
                        const partner = e.partners.map((x) => first(season.playersById.get(x)?.name)).join(' & ');
                        const opp = e.opponents.map((x) => first(season.playersById.get(x)?.name)).join(' & ');
                        return (
                            <LogRow
                                key={e.id}
                                index={i}
                                entry={e}
                                won={e.won}
                                title={`${e.won ? 'Beat' : 'Lost to'} ${opp || 'unknown'}${e.isClose ? ' · nail-biter' : ''}`}
                                meta={`${e.tournamentName} · ${stageLabel(e)}${partner ? ` · with ${partner}` : ''}`}
                            />
                        );
                    })}
                </ol>
            </section>
        </div>
    );
}
