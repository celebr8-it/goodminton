import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Crown } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useSeason, RECAP_YEAR, computeTitles } from '../features/stats';
import { BELT_META } from '../features/stats/beltMeta';
import PlayerMark from '../components/ui/PlayerMark';
import CountUp from '../components/ui/CountUp';
import { Highlight } from '../components/ui/Marks';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { EASE_OUT } from '../lib/motion';
import '../styles/stats.css';

const nameOf = (season, id) => season.playersById.get(id)?.name || 'Unknown player';
const firstOf = (name) => name.split(' ')[0];

function Belt({ title, index, season, meId }) {
    const reduce = useReducedMotion();
    const meta = BELT_META[title.key];
    const Icon = meta.icon;
    const feature = index === 0;
    const holder = title.holders[0];
    const view = { once: true, margin: '0px 0px -60px 0px' };

    return (
        <motion.article
            className={`belt ${feature ? 'is-feature' : ''}`}
            initial={reduce ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={view}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: (index % 2) * 0.06 }}
        >
            <span className="belt-strap" aria-hidden="true" />
            <div className="belt-top">
                <span className="belt-icon">
                    <Icon size={17} aria-hidden="true" />
                </span>
                <span className="belt-no">#{String(index + 1).padStart(2, '0')}</span>
            </div>
            <div>
                <h2 className="belt-name">{title.name}</h2>
                <p className="belt-blurb">{title.blurb}</p>
                <p className="belt-rule">{title.rule}</p>
            </div>

            {holder ? (
                <div className="belt-holder">
                    <div className="belt-who">
                        {title.holders.map((h) => (
                            <div key={h.ids.join('|')} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {h.ids.map((id) => (
                                    <Link key={id} to={`/players/${id}`} className="belt-person">
                                        <PlayerMark id={id} name={nameOf(season, id)} size={feature ? 44 : 36} />
                                        <span className="belt-person-name">
                                            {id === meId && !feature ? <Highlight delay={0.5}>{nameOf(season, id)}</Highlight> : nameOf(season, id)}
                                            {id === meId && feature && <span className="belt-you"> · that’s you</span>}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        ))}
                    </div>
                    <div className="belt-value">
                        <motion.strong
                            initial={reduce ? false : { fontVariationSettings: '"wdth" 70' }}
                            whileInView={{ fontVariationSettings: '"wdth" 122' }}
                            viewport={view}
                            transition={{ duration: 1.1, ease: EASE_OUT, delay: 0.15 }}
                        >
                            <InViewCount value={holder.value} format={meta.format} />
                        </motion.strong>
                        <span>{meta.unit(holder.value)}</span>
                    </div>
                </div>
            ) : (
                <div className="belt-holder">
                    <span className="belt-foot">Vacant. Nobody qualifies yet.</span>
                </div>
            )}

            {(holder?.sub || title.challenger || title.matchedBy > 0) && (
                <p className="belt-foot">
                    {holder?.sub && typeof holder.sub === 'string' && <>{holder.sub}. </>}
                    {holder?.sub && typeof holder.sub === 'object' && (
                        <>
                            {holder.sub.sets.map(([x, y]) => `${x}–${y}`).join(', ')} against {holder.sub.against.map((id) => firstOf(nameOf(season, id))).join(' & ')}.{' '}
                        </>
                    )}
                    {title.matchedBy > 0 && <>Matched by {title.matchedBy} {title.matchedBy === 1 ? 'other' : 'others'}, but they got there later. </>}
                    {title.challenger && (
                        <>
                            Next in line: <strong>{title.challenger.ids.map((id) => firstOf(nameOf(season, id))).join(' & ')}</strong>, {title.challenger.display}.
                        </>
                    )}
                </p>
            )}
        </motion.article>
    );
}

/** Count up once the number scrolls into view. */
function InViewCount({ value, format }) {
    const [seen, setSeen] = React.useState(false);
    return (
        <motion.span onViewportEnter={() => setSeen(true)} viewport={{ once: true }}>
            <CountUp value={value} format={format} play={seen} duration={1} />
        </motion.span>
    );
}

export default function Titles() {
    const { user } = useAuth();
    const { status, season, error, reload } = useSeason(RECAP_YEAR);
    const titles = useMemo(() => (season ? computeTitles(season) : []), [season]);

    if (status === 'loading') return <LoadingSpinner label="Polishing the belts…" />;
    if (status === 'error') {
        return (
            <EmptyState
                icon={Crown}
                title="Couldn’t load the titles"
                description={error?.message || 'Check your connection and try again.'}
                action={{ label: 'Try again', onClick: reload }}
            />
        );
    }

    const mine = titles.filter((t) => t.holders.some((h) => h.ids.includes(user?.id)));

    return (
        <div>
            <div className="page-head">
                <div>
                    <div className="folio">
                        <b>p. 4</b> the belts, live
                    </div>
                    <h1 className="page-title">Title holders</h1>
                    <p className="page-subtitle">
                        Ten belts, decided by the live numbers. Beat the stat and the belt moves the moment the score is saved. Tie a
                        record and it stays with whoever got there first.
                    </p>
                </div>
                <Link to="/leaderboard" className="btn-secondary">
                    Full table
                </Link>
            </div>

            {mine.length > 0 && (
                <div className="mine-banner">
                    <span className="tape" aria-hidden="true" />
                    <Crown size={20} aria-hidden="true" />
                    <span>
                        <strong>
                            You hold {mine.length} {mine.length === 1 ? 'belt' : 'belts'}.
                        </strong>{' '}
                        {mine.map((t) => t.name).join(', ')}. Defend {mine.length === 1 ? 'it' : 'them'}.
                    </span>
                </div>
            )}

            <div className="belts">
                {titles.map((t, i) => (
                    <Belt key={t.key} title={t} index={i} season={season} meId={user?.id} />
                ))}
            </div>
        </div>
    );
}
