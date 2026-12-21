/**
 * A badminton court drawn in chalk, seen from above with the net running
 * top to bottom. Proportions follow the real doubles court (13.4 × 6.1 m).
 * The lines draw themselves in, outside first, net last.
 */

import { motion, useReducedMotion } from 'framer-motion';
import { EASE_IN_OUT } from '../../lib/motion';

const LINES = [
    // outer doubles boundary
    'M0 0H134V61H0Z',
    // singles sidelines
    'M0 4.6H134M0 56.4H134',
    // long service lines for doubles
    'M7.6 0V61M126.4 0V61',
    // short service lines
    'M47.2 0V61M86.8 0V61',
    // centre lines
    'M0 30.5H47.2M86.8 30.5H134',
];

export default function CourtLines({ className = '', delay = 0, play = true, strokeWidth = 1.2, net = true, style, preserveAspectRatio = 'xMidYMid meet' }) {
    const reduce = useReducedMotion();
    const still = reduce || !play;
    return (
        <svg
            className={`court-lines ${className}`}
            viewBox="-2 -2 138 65"
            preserveAspectRatio={preserveAspectRatio}
            aria-hidden="true"
            style={style}
        >
            {LINES.map((d, i) => (
                <motion.path
                    key={d}
                    d={d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: still ? 1 : 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.9, ease: EASE_IN_OUT, delay: delay + i * 0.12 }}
                />
            ))}
            {net && (
                <motion.path
                    d="M67 -2V63"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={strokeWidth * 2}
                    strokeDasharray="1.5 1.5"
                    vectorEffect="non-scaling-stroke"
                    initial={{ opacity: still ? 1 : 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: delay + LINES.length * 0.12 + 0.3 }}
                />
            )}
        </svg>
    );
}
