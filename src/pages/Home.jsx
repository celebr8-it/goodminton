import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Trophy, Plus, Swords } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { TournamentService } from '../services/TournamentService';
import { useSeason, RECAP_YEAR, computeTitles } from '../features/stats';
import { BELT_META } from '../features/stats/beltMeta';
import { firstName } from '../features/recap/format';
import TournamentRow from '../components/TournamentRow';
import PlayerMark from '../components/ui/PlayerMark';
import CountUp from '../components/ui/CountUp';
import CourtLines from '../components/ui/CourtLines';
import Doodle from '../components/ui/Doodle';
import { Highlight } from '../components/ui/Marks';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import { EASE_OUT, staggerDelay } from '../lib/motion';
import '../styles/stats.css';

const greeting = () => {
    const h = new Date().getHours();
    if (h < 5) return 'Up late';
    if (h < 12) return 'Morning';
    if (h < 18) return 'Afternoon';
    return 'Evening';
};

const weekday = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function YearStrip({ me, season }) {
    const reduce = useReducedMotion();
    const cells = [
        { value: me.tournaments, label: `of ${season.totals.tournaments} tournaments` },
        { value: me.wins, label: `wins from ${me.matches} matches` },
        { value: me.titles.length, label: me.titles.length === 1 ? 'cup won' : 'cups won' },
        { value: me.winRate, format: 'pct0', label: 'win rate' },
    ];
    return (
        <motion.section
            className="year-strip"
            aria-labelledby="year-strip-title"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.1 }}
        >
            <span className="tape" aria-hidden="true" />
            <CourtLines className="year-strip-court" preserveAspectRatio="none" delay={0.3} />
            <Doodle shape="sparkle" className="doodle-float hide-sm" size={34} fill style={{ right: -14, top: -18, color: 'var(--butter)' }} delay={0.9} />
            <div className="year-strip-head">
                <h2 id="year-strip-title" className="eyebrow" style={{ margin: 0 }}>
                    Your {season.year}, so far
                </h2>
                <span className="page-head-note">{me.persona.title}</span>
            </div>
            <div className="year-strip-cells">
                {cells.map((c, i) => (
                    <div className="year-cell" key={c.label}>
                        <CountUp className="year-cell-value" value={c.value} format={c.format} delay={0.25 + i * 0.08} />
                        <span className="year-cell-label">{c.label}</span>
                    </div>
                ))}
            </div>
            <div className="year-strip-foot">
                <span>
                    {me.favouritePartner ? (
                        <>
                            Most often with <strong>{me.favouritePartner.name}</strong>
                        </>
                    ) : (
                        'Your season, written down.'
                    )}
                </span>
                <Link to={`/recap/${me.id}`} className="btn-primary">
                    Watch your recap <ArrowRight size={16} />
                </Link>
            </div>
        </motion.section>
    );
}

function BeltRail({ season, meId }) {
    const reduce = useReducedMotion();
    const titles = useMemo(() => computeTitles(season), [season]);
    const nameOf = (id) => season.playersById.get(id)?.name || 'Unknown';
    return (
        <section aria-labelledby="belts-title" style={{ marginBottom: 48 }}>
            <div className="sheet-heading">
                <h2 id="belts-title">Who holds the belts</h2>
                <Link to="/titles">All ten</Link>
            </div>
            <div className="belt-rail">
                {titles.map((t, i) => {
                    const h = t.holders[0];
                    const Icon = BELT_META[t.key].icon;
                    const who = h ? h.ids.map(nameOf) : [];
                    const mine = h?.ids.includes(meId);
                    const label = who.map(firstName).join(' & ');
                    return (
                        <motion.div
                            key={t.key}
                            initial={reduce ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, ease: EASE_OUT, delay: staggerDelay(i, 0.2) }}
                            style={{ display: 'grid' }}
                        >
                            <Link to="/titles" className="belt-mini">
                                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                    <span className="belt-mini-name">{t.name}</span>
                                    <Icon size={16} aria-hidden="true" style={{ color: 'var(--ink-3)', flexShrink: 0 }} />
                                </span>
                                {h ? (
                                    <>
                                        <span className="belt-mini-who">
                                            <PlayerMark id={h.ids[0]} name={who[0]} size={26} />
                                            <span>{mine ? <Highlight play={false}>{label}</Highlight> : label}</span>
                                        </span>
                                        <span className="belt-mini-value">{h.display}</span>
                                    </>
                                ) : (
                                    <span className="belt-mini-who">Vacant</span>
                                )}
                            </Link>
                        </motion.div>
                    );
                })}
            </div>
        </section>
    );
}

function Leaders({ season, meId }) {
    const top = [...season.players].sort((a, b) => b.wins - a.wins || b.titles.length - a.titles.length).slice(0, 7);
    return (
        <section aria-labelledby="leaders-title">
            <div className="sheet-heading">
                <h2 id="leaders-title">Top of the table</h2>
                <Link to="/leaderboard">Full table</Link>
            </div>
            <ol className="leader-list">
                {top.map((p, i) => (
                    <li key={p.id}>
                        <Link to={`/players/${p.id}`} className="leader-row" aria-label={`${p.name}: ${p.wins} wins, ${p.titles.length} cups`}>
                            <span className="leader-rank">{i + 1}</span>
                            <PlayerMark id={p.id} name={p.name} size={34} />
                            <span className="leader-name">{p.id === meId ? <Highlight play={false}>{p.name}</Highlight> : p.name}</span>
                            <span className="leader-num">
                                {p.wins}
                                <small>wins</small>
                            </span>
                            <span className="leader-num">
                                {p.titles.length}
                                <small>{p.titles.length === 1 ? 'cup' : 'cups'}</small>
                            </span>
                        </Link>
                    </li>
                ))}
            </ol>
        </section>
    );
}

const Home = () => {
    const { user, playerName } = useAuth();
    const reduce = useReducedMotion();
    const { status, season } = useSeason(RECAP_YEAR);
    const [tournaments, setTournaments] = useState(null);

    useEffect(() => {
        if (!user) return;
        TournamentService.getAllTournaments()
            .then(setTournaments)
            .catch((err) => {
                console.error('Error fetching tournaments:', err);
                setTournaments([]);
            });
    }, [user]);

    const me = season?.playersById.get(user?.id);
    const fullName = me?.name || playerName;
    const name = fullName ? firstName(fullName) : null;
    const live = tournaments?.filter((t) => t.status === 'active') || [];
    const recent = tournaments?.filter((t) => t.status !== 'active').slice(0, 5) || [];

    return (
        <div>
            <header className="home-hero">
                <Doodle shape="star" className="doodle-float hide-sm" size={30} style={{ right: '2%', top: -24, color: 'var(--umpire)', rotate: '12deg' }} delay={0.7} />
                <motion.div
                    initial={reduce ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE_OUT }}
                >
                    <div className="folio" style={{ marginBottom: 14 }}>
                        <b>Today</b> {weekday()}
                    </div>
                    <h1 className="home-headline">
                        {greeting()},{' '}
                        {/* until the name is known, hold its line so nothing jumps */}
                        <em style={name ? undefined : { visibility: 'hidden' }}>
                            {name || 'Player'}!
                            {name && <Doodle shape="underline" className="doodle-under" preserveAspectRatio="none" strokeWidth={4} inView={false} delay={0.45} duration={0.6} />}
                        </em>
                    </h1>
                </motion.div>
                <motion.div
                    initial={reduce ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.08 }}
                >
                    <p className="home-deck">
                        {live.length > 0
                            ? `${live.length === 1 ? 'A tournament is' : `${live.length} tournaments are`} on court right now. Scores won’t enter themselves.`
                            : 'Nothing on court right now. The table is still open for arguments.'}
                    </p>
                    <div className="home-deck-actions">
                        <Link to="/tournaments/new" className="btn-primary">
                            <Plus size={16} /> New tournament
                        </Link>
                        <Link to="/versus" className="btn-secondary">
                            <Swords size={16} /> Head to head
                        </Link>
                    </div>
                </motion.div>
            </header>

            {me && season && <YearStrip me={me} season={season} />}

            {status === 'ready' && season.players.length > 0 && <BeltRail season={season} meId={user?.id} />}

            <div className="home-grid">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 44 }}>
                    {live.length > 0 && (
                        <section aria-labelledby="live-title">
                            <div className="sheet-heading">
                                <h2 id="live-title">On court now</h2>
                            </div>
                            <div className="t-list">
                                {live.map((t) => (
                                    <TournamentRow key={t.id} tournament={t} />
                                ))}
                            </div>
                        </section>
                    )}

                    <section aria-labelledby="recent-title">
                        <div className="sheet-heading">
                            <h2 id="recent-title">Latest results</h2>
                            <Link to="/tournaments">All events</Link>
                        </div>
                        {tournaments === null ? (
                            <LoadingSpinner label="Fetching tournaments…" />
                        ) : recent.length === 0 && live.length === 0 ? (
                            <EmptyState
                                icon={Trophy}
                                title="No tournaments yet"
                                description="Set up the first one and the table starts filling itself in."
                                action={
                                    <Link to="/tournaments/new" className="btn-primary">
                                        New tournament
                                    </Link>
                                }
                            />
                        ) : (
                            <div className="t-list">
                                {recent.map((t) => (
                                    <TournamentRow key={t.id} tournament={t} />
                                ))}
                            </div>
                        )}
                    </section>
                </div>

                {status === 'ready' && season.players.length > 0 && <Leaders season={season} meId={user?.id} />}
            </div>
        </div>
    );
};

export default Home;
