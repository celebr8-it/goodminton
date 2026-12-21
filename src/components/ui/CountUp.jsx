/**
 * Number that tweens from 0 to its value. Text updates are written straight
 * to the DOM node, so React does not re-render on every frame.
 */

import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { EASE_OUT } from '../../lib/motion';

const formatters = {
    int: (v) => Math.round(v).toLocaleString('en-GB'),
    pct: (v) => `${(v * 100).toFixed(1)}%`,
    pct0: (v) => `${Math.round(v * 100)}%`,
    dec1: (v) => v.toFixed(1),
    signed: (v) => {
        const r = Math.round(v);
        return r > 0 ? `+${r.toLocaleString('en-GB')}` : r < 0 ? `−${Math.abs(r).toLocaleString('en-GB')}` : '0';
    },
};

export default function CountUp({ value, format = 'int', duration = 1.2, delay = 0, play = true, className, style }) {
    const ref = useRef(null);
    const reduce = useReducedMotion();
    const fmt = formatters[format] || formatters.int;

    useEffect(() => {
        const node = ref.current;
        if (!node || value == null) return undefined;
        if (reduce || !play) {
            node.textContent = fmt(play ? value : 0);
            return undefined;
        }
        node.textContent = fmt(0);
        const controls = animate(0, value, {
            duration,
            delay,
            ease: EASE_OUT,
            onUpdate: (v) => {
                node.textContent = fmt(v);
            },
        });
        return () => controls.stop();
    }, [value, duration, delay, play, reduce, fmt]);

    return (
        <span ref={ref} className={className} style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
            {value == null ? '—' : fmt(reduce ? value : 0)}
        </span>
    );
}
