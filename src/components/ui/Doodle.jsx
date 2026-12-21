/**
 * Margin doodles: little pen scribbles that draw themselves in once when they
 * scroll into view. Purely decorative (aria-hidden).
 */

import { motion, useReducedMotion } from 'framer-motion';
import { EASE_IN_OUT } from '../../lib/motion';

const SHAPES = {
    // viewBox, paths
    squiggle: ['0 0 120 24', ['M3 14c10-12 18-12 24 0s14 12 22 0 16-12 24 0 15 12 22 0 14-11 22-2']],
    underline: ['0 0 200 16', ['M4 10c40-6 92-9 150-6 14 1 28 2 42 4']],
    star: ['0 0 40 40', ['M20 3l4.6 11 11.9.9-9.1 7.7 2.9 11.6L20 28l-10.3 6.2 2.9-11.6-9.1-7.7 11.9-.9z']],
    sparkle: ['0 0 40 40', ['M20 2c1.4 9.6 4.4 14.6 16 18-11.6 3.4-14.6 8.4-16 18-1.4-9.6-4.4-14.6-16-18 11.6-3.4 14.6-8.4 16-18z']],
    arrow: ['0 0 90 60', ['M4 8c18 30 42 42 74 40', 'M64 36l15 12-17 7']],
    swirl: ['0 0 60 60', ['M30 31c2-3-1-7-5-6-6 1-7 9-3 13 6 6 17 3 20-5 4-11-4-22-16-22-14 0-24 13-21 27 2 9 8 15 15 18']],
    loop: ['0 0 120 40', ['M4 30c20 0 30-24 46-22 12 2 8 20-2 18s-6-22 12-24c18-2 28 18 56 20']],
    burst: ['0 0 40 40', ['M20 4v8', 'M20 28v8', 'M4 20h8', 'M28 20h8', 'M8.7 8.7l5.6 5.6', 'M25.7 25.7l5.6 5.6', 'M31.3 8.7l-5.6 5.6', 'M14.3 25.7l-5.6 5.6']],
    heart: ['0 0 40 36', ['M20 33C8 24 3 17 4 11c1-6 7-9 12-6 2 1 3 3 4 5 1-2 2-4 4-5 5-3 11 0 12 6 1 6-4 13-16 22z']],
};

export default function Doodle({
    shape = 'squiggle',
    className = '',
    style,
    size,
    strokeWidth = 2.6,
    delay = 0.2,
    duration = 0.8,
    fill = false,
    inView = true,
    preserveAspectRatio,
}) {
    const reduce = useReducedMotion();
    const [viewBox, paths] = SHAPES[shape] || SHAPES.squiggle;
    const [, , w, h] = viewBox.split(' ').map(Number);
    const done = { pathLength: 1, opacity: 1 };
    const start = reduce ? done : { pathLength: 0, opacity: 0 };
    const trigger = inView ? { whileInView: done, viewport: { once: true, margin: '-40px' } } : { animate: done };

    return (
        <svg
            className={`doodle ${className}`}
            viewBox={viewBox}
            width={size}
            height={size ? (size * h) / w : undefined}
            style={style}
            preserveAspectRatio={preserveAspectRatio}
            aria-hidden="true"
            focusable="false"
        >
            {paths.map((d, i) => (
                <motion.path
                    key={d}
                    d={d}
                    fill={fill ? 'currentColor' : 'none'}
                    fillOpacity={fill ? 0.9 : undefined}
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    initial={start}
                    {...trigger}
                    transition={{
                        pathLength: { duration: duration / (paths.length > 2 ? 2.5 : 1), ease: EASE_IN_OUT, delay: delay + i * 0.06 },
                        opacity: { duration: 0.01, delay: delay + i * 0.06 },
                    }}
                />
            ))}
        </svg>
    );
}
