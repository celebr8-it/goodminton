/**
 * Recap slides. buildSlides(player, season) picks the slides that have
 * something to say for this player, so nobody gets an empty "0 cups" card
 * without a joke attached.
 */

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import CountUp from '../../components/ui/CountUp';
import PlayerMark from '../../components/ui/PlayerMark';
import { UmpireCircle, Tick, Highlight } from '../../components/ui/Marks';
import { EASE_OUT, EASE_IN_OUT } from '../../lib/motion';

import { firstName } from './format';
import { formatRecord } from '../../lib/record';
const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`);
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const joinNames = (names) => {
    const firsts = names.map(firstName);
    if (firsts.length <= 1) return firsts.join('');
    return `${firsts.slice(0, -1).join(', ')} & ${firsts[firsts.length - 1]}`;
};

/** Fade-up block with a delay; the building block of every slide. */
function Rise({ delay = 0, children, className, style, as = 'div' }) {
    const reduce = useReducedMotion();
    const Tag = motion[as];
    return (
        <Tag
            className={className}
            style={style}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.55, ease: EASE_OUT, delay }}
        >
            {children}
        </Tag>
    );
}

/** Big numeral that counts up while its width axis stretches out. */
function BigNumber({ value, format = 'int', delay = 0, small = false, duration = 1.3 }) {
    const reduce = useReducedMotion();
    return (
        <motion.span
            className={`recap-big ${small ? 'recap-big-sm' : ''}`}
            initial={reduce ? false : { fontVariationSettings: '"wdth" 75', opacity: 0 }}
            animate={{ fontVariationSettings: '"wdth" 125', opacity: 1 }}
            transition={{ fontVariationSettings: { duration: duration + 0.2, ease: EASE_OUT, delay }, opacity: { duration: 0.2, delay } }}
        >
            <CountUp value={value} format={format} delay={delay} duration={duration} />
        </motion.span>
    );
}

/* ------------------------------------------------------------------ */

export function CoverSlide({ player, season }) {
    return (
        <>
            <Rise delay={0.05}>
                <PlayerMark id={player.id} name={player.name} size={64} />
            </Rise>
            <Rise delay={0.15}>
                <div className="recap-label">Season {season.year}</div>
                <h1 className="recap-name" style={{ marginTop: 6 }}>
                    {player.name}
                </h1>
            </Rise>
            <Rise delay={0.4} className="recap-lead">
                {plural(season.totals.tournaments, 'tournament')} on the sheet this year. You were in{' '}
                <strong>{player.tournaments}</strong> of them. The umpire wrote everything down.
            </Rise>
            <Rise delay={0.7} className="recap-note">
                {fmtDate(player.firstPlayed)} – {fmtDate(player.lastPlayed)}. Let's see the damage.
            </Rise>
        </>
    );
}

export function TournamentsSlide({ player, season }) {
    const ratio = player.tournaments / Math.max(1, season.totals.tournaments);
    const attended = new Set(player.tournamentIds);
    const cups = new Set(player.titles.map((t) => t.tournamentId));
    const missed = season.totals.tournaments - player.tournaments;
    const caption =
        missed <= 0
            ? 'Never missed one. Basically part of the furniture.'
            : ratio >= 0.75
                ? `Missed ${missed === 1 ? 'just one' : `only ${missed}`}. Basically part of the furniture.`
                : ratio >= 0.6
                ? 'A proper regular. The shuttles know your name.'
                : ratio >= 0.3
                    ? 'You picked your battles. Wisely? We will see.'
                    : 'Rare appearances. Every one an event.';
    let tick = 0;
    return (
        <>
            <Rise className="recap-lead">You turned up to</Rise>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                <BigNumber value={player.tournaments} delay={0.15} />
                <Rise delay={0.4} className="recap-unit">
                    of {season.totals.tournaments} tournaments
                </Rise>
            </div>
            <div className="recap-boxes" aria-label={`Attended ${player.tournaments} of ${season.totals.tournaments} tournaments`}>
                {season.tournaments.map((t, i) => {
                    const on = attended.has(t.id);
                    const cup = cups.has(t.id);
                    const delay = on ? 0.5 + tick++ * 0.07 : 0;
                    return (
                        <motion.div
                            key={t.id}
                            className={`recap-box ${on ? 'is-on' : ''} ${cup ? 'is-cup' : ''}`}
                            title={`${t.name} · ${fmtDate(t.date)}`}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.3 + i * 0.015 }}
                        >
                            {on && <Tick size={18} delay={delay} />}
                        </motion.div>
                    );
                })}
            </div>
            {cups.size > 0 && (
                <Rise delay={1.4} className="recap-fine">
                    Red rings are the ones you won.
                </Rise>
            )}
            <Rise delay={1.6} className="recap-note">
                {caption}
            </Rise>
        </>
    );
}

export function RecordSlide({ player }) {
    const reduce = useReducedMotion();
    const max = Math.max(player.wins, player.losses, 1);
    const r = player.winRate ?? 0;
    const caption =
        r >= 0.65
            ? 'Frankly unfair on everyone else.'
            : r >= 0.5
                ? 'More wins than losses. The sheet does not lie.'
                : r >= 0.4
                    ? 'So close to the right side of 50.'
                    : 'Wins aren’t everything. (They are quite a lot, though.)';
    const bar = (value, cls, delay) => (
        <div className="recap-tally-track">
            <motion.div
                className={`recap-tally-fill ${cls}`}
                style={{ width: `${(value / max) * 100}%` }}
                initial={{ scaleX: reduce ? 1 : 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.9, ease: EASE_IN_OUT, delay }}
            />
        </div>
    );
    return (
        <>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                <BigNumber value={player.matches} delay={0.1} small />
                <Rise delay={0.35} className="recap-unit">
                    matches played
                </Rise>
            </div>
            <div className="recap-tally">
                <div className="recap-tally-row">
                    <span>Won</span>
                    {bar(player.wins, 'is-win', 0.5)}
                    <CountUp value={player.wins} delay={0.5} duration={0.9} />
                </div>
                <div className="recap-tally-row" style={{ color: 'var(--ink-2)' }}>
                    <span>Lost</span>
                    {bar(player.losses, 'is-loss', 0.65)}
                    <CountUp value={player.losses} delay={0.65} duration={0.9} />
                </div>
            </div>
            <Rise delay={1.1}>
                <div className="recap-label">Win rate</div>
                <div style={{ marginTop: 10 }}>
                    {r >= 0.5 ? (
                        <UmpireCircle delay={2}>
                            <span className="recap-big recap-big-sm" style={{ display: 'inline-block' }}>
                                <CountUp value={r} format="pct" delay={1.2} duration={0.9} />
                            </span>
                        </UmpireCircle>
                    ) : (
                        <span className="recap-big recap-big-sm">
                            <CountUp value={r} format="pct" delay={1.2} duration={0.9} />
                        </span>
                    )}
                </div>
            </Rise>
            <Rise delay={2.2} className="recap-note">
                {player.ranks.wins === 1 ? 'Most wins in the whole group. ' : player.ranks.wins <= 3 ? `#${player.ranks.wins} for wins in the group. ` : ''}
                {caption}
            </Rise>
        </>
    );
}

export function CupsSlide({ player, season }) {
    const titles = player.titles;
    const runners = player.runnerUps;
    if (titles.length === 0) {
        return (
            <>
                <Rise className="recap-lead">Cups won this year</Rise>
                <BigNumber value={0} delay={0.1} />
                {runners.length > 0 ? (
                    <>
                        <Rise delay={0.5} className="recap-lead">
                            But you reached <strong>{plural(runners.length, 'final')}</strong>:
                        </Rise>
                        <Rise delay={0.7} className="recap-runnerups">
                            {runners.map((r) => (
                                <span key={r.tournamentId}>{r.tournamentName}</span>
                            ))}
                        </Rise>
                        <Rise delay={1.1} className="recap-note">
                            So close you could smell the trophy polish.
                        </Rise>
                    </>
                ) : player.playoffsReached > 0 ? (
                    <Rise delay={0.6} className="recap-note">
                        Made the playoffs {plural(player.playoffsReached, 'time')}. The cup is coming in {season.year + 1}.
                    </Rise>
                ) : (
                    <Rise delay={0.6} className="recap-note">
                        No silverware. Plenty of character. Next year is wide open.
                    </Rise>
                )}
            </>
        );
    }
    return (
        <>
            <Rise className="recap-lead">Cups won</Rise>
            <BigNumber value={titles.length} delay={0.1} />
            <ul className="recap-cups">
                {titles.map((t, i) => (
                    <Rise as="li" key={t.tournamentId} delay={0.5 + i * 0.35}>
                        <UmpireCircle delay={0.75 + i * 0.35} className="recap-cup-no">
                            <span>{i + 1}</span>
                        </UmpireCircle>
                        <span className="recap-cup-name">
                            {t.tournamentName} <small>{fmtDate(t.date)}</small>
                        </span>
                    </Rise>
                ))}
            </ul>
            {runners.length > 0 && (
                <Rise delay={0.8 + titles.length * 0.35}>
                    <div className="recap-label" style={{ marginBottom: 6 }}>
                        Runner-up {runners.length > 1 ? `×${runners.length}` : ''}
                    </div>
                    <div className="recap-runnerups">
                        {runners.map((r) => (
                            <span key={r.tournamentId}>{r.tournamentName}</span>
                        ))}
                    </div>
                </Rise>
            )}
            <Rise delay={1.1 + titles.length * 0.35} className="recap-note">
                {titles.length >= 4
                    ? 'Running out of shelf space, are we?'
                    : player.finals > 0 && titles.length === player.finals
                        ? `${plural(player.finals, 'final')}, ${plural(titles.length, 'win')}. Perfect record.`
                        : 'Your name, in red, on the sheet.'}
            </Rise>
        </>
    );
}

export function PartnerSlide({ player }) {
    const fav = player.favouritePartner;
    const duo = player.bestDuo && player.bestDuo.id !== fav.id ? player.bestDuo : null;
    const favRate = fav.wins / fav.matches;
    return (
        <>
            <Rise className="recap-lead">Your partner in crime</Rise>
            <Rise delay={0.2} className="recap-person">
                <PlayerMark id={fav.id} name={fav.name} size={64} />
                <span className="recap-person-name">
                    <Highlight delay={0.6}>{fav.name}</Highlight>
                </span>
            </Rise>
            <Rise delay={0.5} className="recap-lead">
                <strong>
                    <CountUp value={fav.matches} delay={0.5} duration={0.8} />
                </strong>{' '}
                matches side by side, <strong>{fav.wins}</strong> won ({pct(favRate)}).
            </Rise>
            {duo && (
                <Rise delay={0.9} className="recap-fine">
                    Best duo on paper, though: <strong style={{ color: 'var(--ink)' }}>{duo.name}</strong>, {formatRecord(duo.wins, duo.losses)} together.
                </Rise>
            )}
            <Rise delay={1.2} className="recap-note">
                {favRate >= 0.6
                    ? 'Keep this one. Seriously.'
                    : favRate >= 0.45
                        ? 'Ride or die, win or lose.'
                        : 'Loyalty over results. Respect.'}
                {player.partnerCount >= 10 ? ` Plus ${player.partnerCount - 1} other partners. Social butterfly.` : ''}
            </Rise>
        </>
    );
}

export function RivalsSlide({ player }) {
    const { nemesis, victim } = player;
    return (
        <>
            <Rise className="recap-lead">Every story needs a villain</Rise>
            <div className="recap-duo">
                {nemesis && (
                    <Rise delay={0.25} className="recap-rival is-nemesis">
                        <div className="recap-label" style={{ color: 'var(--umpire)' }}>
                            Your nemesis
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <PlayerMark id={nemesis.id} name={nemesis.name} size={40} />
                            <span className="recap-rival-name">{nemesis.name}</span>
                        </div>
                        <div className="recap-fine">
                            Beat you <strong style={{ color: 'var(--ink)' }}>{plural(nemesis.losses, 'time')}</strong>
                            {nemesis.wins > 0 ? `, lost to you ${nemesis.wins}` : ', never lost to you'}.
                        </div>
                    </Rise>
                )}
                {victim && (
                    <Rise delay={0.55} className="recap-rival">
                        <div className="recap-label">Your favourite victim</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <PlayerMark id={victim.id} name={victim.name} size={40} />
                            <span className="recap-rival-name">{victim.name}</span>
                        </div>
                        <div className="recap-fine">
                            You beat them <strong style={{ color: 'var(--ink)' }}>{plural(victim.wins, 'time')}</strong>
                            {victim.losses > 0 ? `, they got you ${victim.losses}` : ', and they never got you back'}.
                        </div>
                    </Rise>
                )}
            </div>
            <Rise delay={1} className="recap-note">
                {nemesis && victim
                    ? `Revenge on ${firstName(nemesis.name)} is a 2027 priority.`
                    : nemesis
                        ? `${firstName(nemesis.name)} has your number. For now.`
                        : `Sorry, ${firstName(victim.name)}.`}
            </Rise>
        </>
    );
}

export function CloseSlide({ player }) {
    const reduce = useReducedMotion();
    const r = player.closeWinRate ?? 0;
    const boxes = Array.from({ length: player.closeGames }, (_, i) => i < player.closeWins);
    return (
        <>
            <Rise className="recap-lead">Nail-biters: matches decided by 3 points or fewer</Rise>
            <BigNumber value={player.closeGames} delay={0.1} />
            <div className="recap-close-strip" aria-label={`Won ${player.closeWins} of ${player.closeGames} close matches`}>
                {boxes.map((won, i) => (
                    <motion.span
                        key={i}
                        className={won ? 'is-won' : ''}
                        initial={reduce ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.5 + i * Math.min(0.04, 1.4 / boxes.length) }}
                    />
                ))}
            </div>
            <Rise delay={1.4} className="recap-lead">
                You won <strong>{player.closeWins}</strong> of them ({pct(r)}).
            </Rise>
            <Rise delay={1.7} className="recap-note">
                {r >= 0.6 ? 'Ice in the veins at 19–all.' : r >= 0.45 ? 'Coin flips, mostly. Very stressful coin flips.' : 'Lost by two? Again? Classic.'}
            </Rise>
        </>
    );
}

export function BestWinSlide({ player }) {
    const w = player.bestWin;
    const sets = w.score;
    return (
        <>
            <Rise className="recap-lead">Your biggest win of the year</Rise>
            <div className="recap-scoreline">
                {sets.map(([mine, theirs], i) => (
                    <Rise key={i} delay={0.15 + i * 0.25} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <UmpireCircle delay={0.9 + i * 0.25}>
                            <span className="recap-scorebox is-mine">
                                <CountUp value={mine} delay={0.2 + i * 0.25} duration={0.8} />
                            </span>
                        </UmpireCircle>
                        <span className="recap-scorebox" style={{ color: 'var(--ink-3)' }}>
                            <CountUp value={theirs} delay={0.2 + i * 0.25} duration={0.8} />
                        </span>
                    </Rise>
                ))}
            </div>
            <Rise delay={0.8} className="recap-lead">
                {w.partners.length > 0 ? `With ${joinNames(w.partners)}, against ` : 'Against '}
                <strong>{joinNames(w.opponents) || w.opponentTeamName || 'someone'}</strong> at {w.tournamentName}.
            </Rise>
            <Rise delay={1.2} className="recap-fine">
                All year you scored <strong style={{ color: 'var(--ink)' }}><CountUp value={player.pointsFor} delay={1.2} /></strong> points and conceded{' '}
                <strong style={{ color: 'var(--ink)' }}>{player.pointsAgainst.toLocaleString('en-GB')}</strong>.
            </Rise>
            <Rise delay={1.6} className="recap-note">
                {w.margin >= 14 ? 'That was not a match. That was a lesson.' : w.margin >= 8 ? 'Comfortable. Maybe a bit smug.' : 'A win is a win.'}
            </Rise>
        </>
    );
}

export function SummarySlide({ player, season, actions }) {
    const reduce = useReducedMotion();
    const cells = [
        [
            'Events',
            <>
                {player.tournaments}
                <small className="recap-summary-of"> of {season.totals.tournaments}</small>
            </>,
        ],
        ['Matches', player.matches],
        ['Win rate', pct(player.winRate)],
        ['Cups', player.titles.length],
        ['Finals', player.finals],
        ['Partner', player.favouritePartner ? firstName(player.favouritePartner.name) : '—'],
    ];
    return (
        <>
            <Rise>
                <div className="recap-label">{firstName(player.name)}'s {season.year} in one word</div>
                <div className="recap-persona" style={{ marginTop: 8 }}>
                    <Highlight delay={0.45}>{player.persona.title}</Highlight>
                </div>
            </Rise>
            <Rise delay={0.3} className="recap-note">
                {player.persona.line}
            </Rise>
            <dl className="recap-summary" style={{ margin: 0 }}>
                {cells.map(([label, value], i) => (
                    <motion.div
                        key={label}
                        initial={reduce ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.55 + i * 0.06 }}
                    >
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </motion.div>
                ))}
            </dl>
            <Rise delay={1} className="recap-actions">
                {actions}
            </Rise>
        </>
    );
}

