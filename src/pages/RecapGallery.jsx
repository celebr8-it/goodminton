import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Search, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useSeason, RECAP_YEAR } from '../features/stats';
import { firstName } from '../features/recap/format';
import PlayerMark from '../components/ui/PlayerMark';
import CountUp from '../components/ui/CountUp';
import { Highlight } from '../components/ui/Marks';
import CourtLines from '../components/ui/CourtLines';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { EASE_OUT, staggerDelay } from '../lib/motion';
import '../styles/recap.css';

const GUEST_MAX = 2;

const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`);

export default function RecapGallery() {
    const { user } = useAuth();
    const reduce = useReducedMotion();
    const { status, season, error, reload } = useSeason(RECAP_YEAR);
    const [query, setQuery] = useState('');
    const [showGuests, setShowGuests] = useState(false);

    const me = season?.playersById.get(user?.id);
    const others = useMemo(() => {
        if (!season) return [];
        const q = query.trim().toLowerCase();
        return season.players.filter((p) => p.id !== me?.id && (!q || p.name.toLowerCase().includes(q)));
    }, [season, query, me]);

    const searching = query.trim().length > 0;
    const regulars = searching ? others : others.filter((p) => p.tournaments >= GUEST_MAX + 1);
    const guests = searching ? [] : others.filter((p) => p.tournaments <= GUEST_MAX);

    if (status === 'loading') return <LoadingSpinner label="Adding up everyone’s year…" />;

    if (status === 'error') {
        return (
            <EmptyState
                icon={Sparkles}
                title="Couldn’t load the season"
                description={error?.message || 'Check your connection and try again.'}
                action={{ label: 'Try again', onClick: reload }}
            />
        );
    }

    const renderTile = (p, i, instant = false) => (
                        <motion.div
                            key={p.id}
                            initial={reduce || searching || instant ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, ease: EASE_OUT, delay: staggerDelay(i, 0.15) }}
                        >
                            <Link to={`/recap/${p.id}`} className="recap-tile">
                                <PlayerMark id={p.id} name={p.name} size={42} />
                                <div className="recap-tile-text">
                                    <div className="recap-tile-name">{p.name}</div>
                                    <div className="recap-tile-meta">
                                        {p.persona.title} · {p.tournaments} {p.tournaments === 1 ? 'tournament' : 'tournaments'} · {pct(p.winRate)}
                                    </div>
                                </div>
                                {p.titles.length > 0 && (
                                    <div className="recap-tile-cups" aria-label={`${p.titles.length} ${p.titles.length === 1 ? 'cup' : 'cups'}`}>
                                        {p.titles.map((t) => (
                                            <i key={t.tournamentId} />
                                        ))}
                                    </div>
                                )}
                            </Link>
                        </motion.div>
    );

    return (
        <div>
            <div className="page-head">
                <div>
                    <h1 className="page-title">
                        {RECAP_YEAR}, <Highlight delay={0.25}>scored.</Highlight>
                    </h1>
                    <p className="page-subtitle">Pick anyone and flip through their year: cups, partners, rivals and the games that went to the wire.</p>
                    <div className="season-line">
                        <span>
                            <strong>{season.totals.tournaments}</strong> tournaments
                        </span>
                        <span>
                            <strong>{season.totals.matches}</strong> matches
                        </span>
                        <span>
                            <strong>{season.totals.closeGames}</strong> nail-biters
                        </span>
                        <span>
                            <strong>{season.totals.players}</strong> players
                        </span>
                    </div>
                </div>
            </div>

            {me && (
                <motion.section
                    className="recap-mine"
                    aria-labelledby="my-recap-title"
                    initial={reduce ? false : { opacity: 0, y: 14, rotate: -0.6 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.05 }}
                >
                    <span className="tape" aria-hidden="true" />
                    <CourtLines className="recap-mine-court" preserveAspectRatio="none" delay={0.2} />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <span className="page-head-note">your season is ready!</span>
                        <h2 id="my-recap-title" style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(30px, 5.5vw, 42px)', fontWeight: 540, lineHeight: 1.28, letterSpacing: '-0.02em' }}>
                            {firstName(me.name)}, you were <Highlight full delay={0.6}>{me.persona.title}</Highlight>
                        </h2>
                        <div>
                            <Link to={`/recap/${me.id}`} className="btn-primary btn-lg">
                                Open my recap <ArrowRight size={18} />
                            </Link>
                        </div>
                    </div>
                    <div className="recap-mine-stats">
                        <div>
                            <strong>
                                <CountUp value={me.wins} delay={0.3} />
                            </strong>
                            <span>wins</span>
                        </div>
                        <div>
                            <strong>
                                <CountUp value={me.titles.length} delay={0.4} duration={0.8} />
                            </strong>
                            <span>{me.titles.length === 1 ? 'cup' : 'cups'}</span>
                        </div>
                        <div>
                            <strong>
                                <CountUp value={me.winRate} format="pct0" delay={0.5} />
                            </strong>
                            <span>win rate</span>
                        </div>
                    </div>
                </motion.section>
            )}

            <div className="sheet-heading">
                <h2>{me ? 'Everyone else' : 'Everyone'}</h2>
            </div>

            <label className="match-search-input" style={{ display: 'block', maxWidth: 360, marginBottom: 16 }}>
                <span className="sr-only">Find a player</span>
                <Search size={18} aria-hidden="true" />
                <input type="search" className="input-field" placeholder="Find a player" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>

            {others.length === 0 ? (
                <EmptyState icon={Search} title="Nobody by that name" description="Try a first name, or clear the search." action={{ label: 'Clear search', onClick: () => setQuery('') }} />
            ) : (
                <>
                    <div className="recap-grid">{regulars.map((p, i) => renderTile(p, i))}</div>
                    {guests.length > 0 && (
                        <div style={{ marginTop: 26 }}>
                            <div className="sheet-heading">
                                <h2 style={{ fontSize: 15 }}>Guest appearances</h2>
                                <button type="button" className="sheet-heading-action btn-link" style={{ minHeight: 0, padding: 0, color: 'var(--form)', textDecoration: 'none' }} onClick={() => setShowGuests((v) => !v)} aria-expanded={showGuests}>
                                    {showGuests ? 'Hide' : `Show ${guests.length}`}
                                </button>
                            </div>
                            <p className="page-subtitle" style={{ fontSize: 14, marginBottom: 12 }}>
                                Played {GUEST_MAX} tournaments or fewer this year.
                            </p>
                            {showGuests && <div className="recap-grid">{guests.map((p, i) => renderTile(p, i, true))}</div>}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
