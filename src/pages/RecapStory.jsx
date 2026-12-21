/**
 * Year recap story: one player's season as a stack of filled-in sheets.
 * Tap the right half / swipe left / → for next, tap the left half / ← for
 * back, hold to pause, Esc to close. A long sheet scrolls; scrolling it
 * restarts its timer. Each sheet auto-advances; the last one waits.
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, X, RotateCcw, Link2, Check, ArrowRight } from 'lucide-react';
import { useSeason, RECAP_YEAR } from '../features/stats';
import { buildSlides } from '../features/recap/buildSlides';
import { firstName } from '../features/recap/format';
import PlayerMark from '../components/ui/PlayerMark';
import LoadingSpinner from '../components/LoadingSpinner';
import Doodle from '../components/ui/Doodle';
import { EASE_DRAWER } from '../lib/motion';
import '../styles/recap.css';

const SLIDE_MS = 8000;
const HOLD_MS = 380; // press longer than this to pause; anything shorter is a tap
const TAP_SLOP = 14; // px a finger may wobble and still count as a tap

// each sheet is a different sticker: colour, tilt and a margin doodle
const TONES = 6;
const DOODLES = ['sparkle', 'star', 'swirl', 'heart', 'burst', 'loop'];
const TILTS = [-0.8, 0.7, -0.5, 0.9, -0.7, 0.5];

const sheetVariants = {
    enter: ({ dir, reduce }) => (reduce ? { opacity: 0 } : { x: dir > 0 ? '70%' : '-70%', rotate: dir > 0 ? 5 : -5, opacity: 0 }),
    center: ({ tilt = 0, reduce }) => ({
        x: 0,
        rotate: reduce ? 0 : tilt,
        opacity: 1,
        transition: reduce ? { duration: 0.2 } : { type: 'spring', duration: 0.6, bounce: 0.22, opacity: { duration: 0.25, ease: EASE_DRAWER } },
    }),
    exit: ({ dir, reduce }) =>
        reduce
            ? { opacity: 0, transition: { duration: 0.2 } }
            : { x: dir > 0 ? '-45%' : '45%', rotate: dir > 0 ? -4 : 4, opacity: 0, transition: { duration: 0.4, ease: EASE_DRAWER } },
};

/**
 * The scrollable middle of a sheet. Owns its own ref (sheets overlap while
 * one flips away), shows a fade while there is more below, and reports
 * user scrolls so the story can give the reader more time.
 */
function SheetBody({ children, onScroll }) {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const update = () => {
            el.dataset.more = el.scrollTop + el.clientHeight < el.scrollHeight - 6 ? 'true' : 'false';
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        [...el.children].forEach((c) => ro.observe(c));
        el.addEventListener('scroll', update, { passive: true });
        return () => {
            ro.disconnect();
            el.removeEventListener('scroll', update);
        };
    }, []);
    return (
        <div ref={ref} className="recap-sheet-body" onScroll={onScroll}>
            {children}
        </div>
    );
}

/** Keyed by player so switching players starts a fresh story. */
export default function RecapStory() {
    const { playerId } = useParams();
    return <Story key={playerId} playerId={playerId} />;
}

function Story({ playerId }) {
    const navigate = useNavigate();
    const reduce = useReducedMotion();
    const { status, season, error, reload } = useSeason(RECAP_YEAR);

    const player = season?.playersById.get(playerId);
    const slides = useMemo(() => (player && season ? buildSlides(player) : []), [player, season]);

    const [index, setIndex] = useState(0);
    const [dir, setDir] = useState(1);
    const [paused, setPaused] = useState(false);
    const [copied, setCopied] = useState(false);
    const progressRef = useRef(null);
    const progressBarRef = useRef(null);
    const elapsedRef = useRef(0);
    const pointerRef = useRef(null);

    const last = slides.length - 1;
    const slide = slides[index];
    const autoplay = !reduce && !paused && slide && !slide.final;

    useEffect(() => {
        if (player) document.title = `${firstName(player.name)}'s ${RECAP_YEAR} · Goodminton`;
        return () => {
            document.title = 'Goodminton';
        };
    }, [player]);

    const go = useCallback(
        (delta) => {
            setIndex((i) => {
                const next = Math.min(Math.max(i + delta, 0), last);
                if (next !== i) {
                    setDir(delta > 0 ? 1 : -1);
                    elapsedRef.current = 0;
                }
                return next;
            });
        },
        [last]
    );

    const restart = () => {
        setDir(-1);
        elapsedRef.current = 0;
        setIndex(0);
        setPaused(false);
    };

    const close = useCallback(() => navigate('/recap'), [navigate]);

    // Auto-advance timer drives the current progress box directly (no re-renders per frame)
    useEffect(() => {
        elapsedRef.current = 0;
    }, [index]);

    // Progress boxes are written imperatively (the timer fills the current one),
    // so set every box on each page turn: done before, empty after. Going back
    // must not leave a half-filled box ahead of you.
    useLayoutEffect(() => {
        const boxes = progressBarRef.current?.querySelectorAll('.recap-progress-box > span');
        boxes?.forEach((box, i) => {
            const done = i < index || (i === index && (slide?.final || reduce));
            box.style.transform = `scaleX(${done ? 1 : 0})`;
        });
    }, [index, slide, reduce, slides.length]);

    useEffect(() => {
        const fill = progressRef.current;
        if (!autoplay) {
            if (fill) fill.style.transform = `scaleX(${slide?.final || reduce ? 1 : elapsedRef.current / SLIDE_MS})`;
            return undefined;
        }
        let frame;
        let prev = performance.now();
        const tick = (now) => {
            elapsedRef.current += now - prev;
            prev = now;
            const p = Math.min(elapsedRef.current / SLIDE_MS, 1);
            if (progressRef.current) progressRef.current.style.transform = `scaleX(${p})`;
            if (p >= 1) {
                go(1);
                return;
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [autoplay, index, go, slide, reduce]);

    // Pause when the tab is hidden
    useEffect(() => {
        const onVis = () => document.hidden && setPaused(true);
        document.addEventListener('visibilitychange', onVis);
        return () => document.removeEventListener('visibilitychange', onVis);
    }, []);

    // Keyboard
    useEffect(() => {
        const onKey = (e) => {
            if (e.target.closest?.('input, textarea')) return;
            if (e.key === 'ArrowRight' || (e.key === ' ' && !e.target.closest?.('button, a'))) {
                e.preventDefault();
                go(1);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                go(-1);
            } else if (e.key === 'Escape') {
                close();
            } else if (e.key.toLowerCase() === 'p') {
                setPaused((p) => !p);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [go, close]);

    // Tap / swipe / hold on the stage
    const onPointerDown = (e) => {
        if (e.target.closest('a, button')) return;
        const hold = setTimeout(() => setPaused(true), HOLD_MS);
        pointerRef.current = { x: e.clientX, y: e.clientY, t: performance.now(), hold, held: false };
        // Remember whether the hold timer fired
        pointerRef.current.markHeld = setTimeout(() => {
            if (pointerRef.current) pointerRef.current.held = true;
        }, HOLD_MS);
    };

    const onPointerUp = (e) => {
        const start = pointerRef.current;
        pointerRef.current = null;
        if (!start) return;
        clearTimeout(start.hold);
        clearTimeout(start.markHeld);
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (start.held) {
            setPaused(false);
            return;
        }
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
            go(dx < 0 ? 1 : -1);
            return;
        }
        if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) {
            const rect = e.currentTarget.getBoundingClientRect();
            go(e.clientX - rect.left < rect.width / 2 ? -1 : 1);
        }
    };

    const onPointerCancel = () => {
        const start = pointerRef.current;
        pointerRef.current = null;
        if (start) {
            clearTimeout(start.hold);
            clearTimeout(start.markHeld);
            if (start.held) setPaused(false);
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            /* clipboard blocked: nothing to do */
        }
    };

    // ---------- states ----------

    if (status === 'loading') {
        return (
            <div className="recap" style={{ justifyContent: 'center' }}>
                <LoadingSpinner label="Adding up your year…" />
            </div>
        );
    }

    if (status === 'error' || !player) {
        return (
            <div className="recap" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 14 }}>
                <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 540 }}>{status === 'error' ? 'Couldn’t load the season' : 'No recap for this player'}</h1>
                <p style={{ color: 'var(--ink-2)', maxWidth: '36ch' }}>
                    {status === 'error'
                        ? `Check your connection and try again. (${error?.message || 'Unknown error'})`
                        : `They have no finished matches in ${RECAP_YEAR} tournaments yet.`}
                </p>
                <div style={{ display: 'flex', gap: 10 }}>
                    {status === 'error' && (
                        <button type="button" className="btn-primary" onClick={reload}>
                            Try again
                        </button>
                    )}
                    <Link to="/recap" className="btn-secondary">
                        All recaps
                    </Link>
                </div>
            </div>
        );
    }

    const { Component } = slide;
    const playerIndex = season.players.findIndex((p) => p.id === player.id);
    const nextPlayer = season.players[(playerIndex + 1) % season.players.length];
    const remaining = last - index;

    const actions = (
        <>
            <button type="button" className="btn-primary" onClick={restart}>
                <RotateCcw size={16} /> Watch again
            </button>
            <button type="button" className="btn-secondary" onClick={copyLink}>
                {copied ? <Check size={16} /> : <Link2 size={16} />} {copied ? 'Link copied' : 'Copy link'}
            </button>
            {nextPlayer && nextPlayer.id !== player.id && (
                <Link to={`/recap/${nextPlayer.id}`} className="btn-secondary">
                    Next: {firstName(nextPlayer.name)} <ArrowRight size={16} />
                </Link>
            )}
        </>
    );

    return (
        <div className="recap" role="region" aria-roledescription="story" aria-label={`${player.name}'s ${RECAP_YEAR} recap`}>
            <div className="recap-top">
                <div className="recap-progress" aria-hidden="true" ref={progressBarRef}>
                    {slides.map((s, i) => (
                        <div key={s.id} className="recap-progress-box">
                            <span ref={i === index ? progressRef : undefined} />
                        </div>
                    ))}
                </div>
                <div className="recap-bar">
                    <div className="recap-bar-name">
                        <PlayerMark id={player.id} name={player.name} size={30} />
                        <span>{player.name}</span>
                    </div>
                    <div className="recap-bar-actions">
                        <button type="button" className="icon-btn icon-btn-ghost" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous sheet">
                            <ChevronLeft size={20} />
                        </button>
                        {!slide.final && !reduce && (
                            <button type="button" className="icon-btn icon-btn-ghost" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play' : 'Pause'}>
                                {paused ? <Play size={18} /> : <Pause size={18} />}
                            </button>
                        )}
                        <button type="button" className="icon-btn icon-btn-ghost" onClick={() => go(1)} disabled={index === last} aria-label="Next sheet">
                            <ChevronRight size={20} />
                        </button>
                        <button type="button" className="icon-btn icon-btn-ghost" onClick={close} aria-label="Close recap">
                            <X size={20} />
                        </button>
                    </div>
                </div>
            </div>

            <div
                className="recap-stage"
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                onPointerLeave={onPointerCancel}
            >
                {remaining >= 2 && <div className="recap-under recap-under-2" aria-hidden="true" />}
                {remaining >= 1 && <div className="recap-under recap-under-1" aria-hidden="true" />}
                <AnimatePresence initial={false} custom={{ dir, reduce, tilt: TILTS[index % TONES] }}>
                    <motion.article
                        key={`${player.id}-${slide.id}`}
                        className="recap-sheet"
                        data-tone={index % TONES}
                        custom={{ dir, reduce, tilt: TILTS[index % TONES] }}
                        variants={sheetVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        aria-live="polite"
                    >
                        <span className="tape" aria-hidden="true" />
                        <Doodle
                            shape={DOODLES[index % DOODLES.length]}
                            className="recap-doodle"
                            size={44}
                            fill={['sparkle', 'star', 'heart'].includes(DOODLES[index % DOODLES.length])}
                            inView={false}
                            delay={0.55}
                        />
                        <header className="recap-sheet-head">
                            <span>{RECAP_YEAR} scrapbook</span>
                            <span className="tabular">
                                {index + 1}/{slides.length}
                            </span>
                        </header>
                        <SheetBody
                            onScroll={() => {
                                elapsedRef.current = 0;
                            }}
                        >
                            <Component player={player} season={season} actions={actions} />
                        </SheetBody>
                        <footer className="recap-sheet-foot">
                            <span>{slide.label}</span>
                            <span>{paused && !slide.final ? 'Paused' : ''}</span>
                        </footer>
                    </motion.article>
                </AnimatePresence>
            </div>

            <p className="recap-hint" aria-hidden="true">
                {index === 0 ? 'Tap the right side to flip, the left to go back. Hold to pause.' : ''}
            </p>
        </div>
    );
}
