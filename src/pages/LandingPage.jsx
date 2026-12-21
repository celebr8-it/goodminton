import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, RotateCcw, Moon, Sun } from 'lucide-react';
import GoodmintonLogo from '../components/GoodmintonLogo';
import { UmpireCircle, Highlight, Tick } from '../components/ui/Marks';
import CourtLines from '../components/ui/CourtLines';
import Shuttle from '../components/ui/Shuttle';
import Doodle from '../components/ui/Doodle';
import { useTheme } from '../lib/ThemeContext';
import { EASE_OUT } from '../lib/motion';
import '../styles/landing.css';

/** A deterministic example rally that ends 21–19 after a scare at 19–all. */
const RALLY = (() => {
    const pattern = 'AABABBAAABABBABAAABBABABABBAABABBBAABBAA';
    const points = [];
    let a = 0;
    let b = 0;
    for (const ch of pattern) {
        if (a === 21 || b === 21) break;
        if (ch === 'A') a += 1;
        else b += 1;
        if (b >= 20 && a < 19) b = 19; // keep it close
        points.push([a, b]);
    }
    while (points[points.length - 1][0] < 21) {
        const [pa, pb] = points[points.length - 1];
        points.push(pb < 19 ? [pa, pb + 1] : [pa + 1, pb]);
    }
    return points;
})();

function DemoSheet() {
    const reduce = useReducedMotion();
    const [step, setStep] = useState(reduce ? RALLY.length - 1 : 0);
    const [run, setRun] = useState(0);
    const done = step >= RALLY.length - 1;
    const [a, b] = RALLY[step];

    useEffect(() => {
        if (reduce || done) return undefined;
        const id = setTimeout(() => setStep((s) => s + 1), step === 0 ? 700 : a >= 18 && b >= 18 ? 360 : 120);
        return () => clearTimeout(id);
    }, [step, done, reduce, a, b, run]);

    const replay = () => {
        setStep(0);
        setRun((r) => r + 1);
    };

    const boxes = (n) => Array.from({ length: 21 }, (_, i) => <span key={i} className={i < n ? 'on' : ''} />);
    // which half of the court the last point landed in
    const prev = RALLY[Math.max(0, step - 1)];
    const lastToA = step > 0 && a > prev[0];

    return (
        <motion.figure
            className="demo-sheet"
            style={{ margin: 0 }}
            initial={reduce ? false : { opacity: 0, y: 24, rotate: 3 }}
            animate={{ opacity: 1, y: 0, rotate: 1 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.15 }}
            aria-label="Example scoresheet: a match being scored point by point"
        >
            <span className="tape" aria-hidden="true" />
            <div className="demo-head">
                <span>Friday Night Cup · Final</span>
                <span>Court 2</span>
            </div>
            <div className="demo-court" aria-hidden="true">
                <CourtLines className="demo-court-lines" preserveAspectRatio="none" delay={0.4} strokeWidth={1.3} />
                {step > 0 && (
                    <motion.span
                        key={step}
                        className="demo-shuttle"
                        initial={{ left: lastToA ? '72%' : '22%', y: 0, scaleX: lastToA ? -1 : 1 }}
                        animate={{ left: lastToA ? '22%' : '72%', y: [0, -26, 0] }}
                        transition={{ duration: a >= 18 && b >= 18 ? 0.34 : 0.12, ease: 'easeOut' }}
                    >
                        <Shuttle size={24} />
                    </motion.span>
                )}
            </div>
            <div className="demo-rally">
                <div className="demo-rally-row">
                    <span className="demo-rally-name">Asha &amp; Dev</span>
                    <div className="demo-points" aria-hidden="true">
                        {boxes(a)}
                    </div>
                    <span className="demo-score">
                        {done ? (
                            <UmpireCircle key={run} delay={0.1}>
                                {a}
                            </UmpireCircle>
                        ) : (
                            a
                        )}
                    </span>
                </div>
                <div className="demo-rally-row">
                    <span className="demo-rally-name" style={{ color: done ? 'rgb(255 253 248 / 0.6)' : undefined }}>
                        Kiran &amp; Mo
                    </span>
                    <div className="demo-points" aria-hidden="true">
                        {boxes(b)}
                    </div>
                    <span className="demo-score" style={{ color: done ? 'rgb(255 253 248 / 0.6)' : undefined }}>
                        {b}
                    </span>
                </div>
            </div>
            <figcaption className="demo-foot">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {done ? (
                        <>
                            <Tick key={run} size={16} /> Winners move into the final automatically
                        </>
                    ) : a >= 19 && b >= 19 ? (
                        'Deuce. Nobody breathe.'
                    ) : (
                        'Scoring…'
                    )}
                </span>
                {done && !reduce && (
                    <button type="button" className="btn-link" onClick={replay} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <RotateCcw size={14} /> Replay
                    </button>
                )}
            </figcaption>
        </motion.figure>
    );
}

const STEPS = [
    ['Teams', 'Shuffle pairs or pick them by hand.'],
    ['League', 'Round robin, live table, tie-breaks done for you.'],
    ['Playoffs', 'Top seeds into a bracket. Winners advance on save.'],
    ['Belts', 'Ten live titles. Beat the stat and the belt is yours.'],
    ['Recap', 'At year end, everyone gets their season, scored.'],
];

const LandingPage = () => {
    const reduce = useReducedMotion();
    const { theme, toggleTheme } = useTheme();
    const rise = (delay) => (reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE_OUT, delay } });
    const year = useMemo(() => new Date().getFullYear(), []);

    return (
        <div className="land">
            <header className="land-top">
                <GoodmintonLogo dark={theme === 'dark'} />
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button type="button" onClick={toggleTheme} className="icon-btn icon-btn-ghost" aria-label="Toggle theme">
                        {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
                    </button>
                    <Link to="/auth" className="btn-secondary">
                        Sign in
                    </Link>
                </div>
            </header>

            <main>
                <section className="land-hero">
                    <Doodle shape="sparkle" className="doodle-float hide-sm" size={36} fill style={{ left: '46%', top: 30, color: 'var(--butter)' }} delay={1} inView={false} />
                    <Doodle shape="swirl" className="doodle-float hide-sm" size={48} style={{ left: 6, bottom: 10, color: 'var(--mint)' }} delay={1.2} inView={false} />
                    <div>
                        <motion.div className="folio" style={{ marginBottom: 18 }} {...rise(0)}>
                            <b>{year}</b> the group scrapbook
                        </motion.div>
                        <motion.h1 className="land-title" {...rise(0.04)}>
                            Your group’s badminton, <em>scored <Highlight delay={0.8}>properly</Highlight>!</em>
                        </motion.h1>
                        <motion.p className="land-sub" {...rise(0.12)}>
                            Goodminton runs your friendly tournaments from the first shuffle to the final, with scores entered courtside in seconds. Nobody has to argue from memory.
                        </motion.p>
                        <motion.div className="land-ctas" {...rise(0.22)}>
                            <Link to="/auth?mode=signup" className="btn-primary btn-lg">
                                Create an account <ArrowRight size={18} />
                            </Link>
                            <Link to="/auth" className="btn-secondary btn-lg">
                                I already play
                            </Link>
                        </motion.div>
                        <motion.p className="land-note" {...rise(0.4)}>
                            Free. Made by and for one very competitive group.
                        </motion.p>
                    </div>
                    <DemoSheet />
                </section>

                <section className="land-steps" aria-labelledby="steps-title">
                    <div className="sheet-heading">
                        <h2 id="steps-title">Order of play</h2>
                    </div>
                    <ol>
                        {STEPS.map(([title, text], i) => (
                            <li key={title}>
                                <span className="land-step-no">{String(i + 1).padStart(2, '0')}</span>
                                <h3>{title}</h3>
                                <p>{text}</p>
                            </li>
                        ))}
                    </ol>
                </section>
            </main>

            <footer className="land-foot">Goodminton · {year}</footer>
        </div>
    );
};

export default LandingPage;
