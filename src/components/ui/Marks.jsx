/**
 * Hand-made marks: the red-pen circle around a winner, the tick, and the
 * chalk highlighter swipe. Each draws itself in with a short tween.
 */

import { motion, useReducedMotion } from 'framer-motion';
import { EASE_OUT, EASE_IN_OUT } from '../../lib/motion';

/** Red pen circle drawn around its children. */
export function UmpireCircle({ children, delay = 0, play = true, className = '', strokeWidth = 2.4 }) {
    const reduce = useReducedMotion();
    return (
        <span className={`umpire-circle ${className}`}>
            {children}
            <svg viewBox="0 0 120 60" preserveAspectRatio="none" aria-hidden="true">
                <motion.path
                    d="M62 6C30 4 6 14 6 31c0 15 25 24 56 23 31-1 53-11 52-26C113 13 89 4 56 7 44 8 33 11 25 15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    initial={reduce || !play ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                    animate={play ? { pathLength: 1, opacity: 1 } : undefined}
                    transition={{ pathLength: { duration: 0.7, ease: EASE_IN_OUT, delay }, opacity: { duration: 0.01, delay } }}
                />
            </svg>
        </span>
    );
}

/** Umpire's tick. */
export function Tick({ size = 16, delay = 0, play = true, className = '', title }) {
    const reduce = useReducedMotion();
    return (
        <svg
            className={`winner-tick ${className}`}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            role={title ? 'img' : undefined}
            aria-label={title}
            aria-hidden={title ? undefined : true}
        >
            <motion.path
                d="M3.5 13.2c2 1.4 3.6 3.2 5 5.3C11.6 12 15.6 7.2 21 3.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: reduce || !play ? 1 : 0 }}
                animate={play ? { pathLength: 1 } : undefined}
                transition={{ duration: 0.45, ease: EASE_OUT, delay }}
            />
        </svg>
    );
}

const INK = 'linear-gradient(var(--highlight), var(--highlight))';

/**
 * Chalk highlighter swiped behind inline text. Drawn as a background so it
 * follows the text onto a second line when a long name wraps.
 */
export function Highlight({ children, delay = 0, play = true, className = '', full = false }) {
    const reduce = useReducedMotion();
    const h = full ? '100%' : '58%';
    const done = { backgroundSize: `100% ${h}` };
    return (
        <motion.span
            className={`highlight ${className}`}
            style={{
                backgroundImage: full ? 'linear-gradient(var(--butter), var(--butter))' : INK,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: full ? '0 50%' : '0 92%',
                color: full ? '#1f1b2d' : undefined,
                WebkitBoxDecorationBreak: 'clone',
                boxDecorationBreak: 'clone',
                padding: '0 0.08em',
                margin: '0 -0.08em',
                borderRadius: '3px 8px 4px 9px',
            }}
            initial={reduce || !play ? done : { backgroundSize: `0% ${h}` }}
            animate={play ? done : undefined}
            transition={{ duration: 0.6, ease: EASE_OUT, delay }}
        >
            {children}
        </motion.span>
    );
}
