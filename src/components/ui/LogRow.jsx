/**
 * One line of a match log: date chip, what happened, the set scores (won
 * sets inked). Shared by Versus and the player card.
 */

import { motion, useReducedMotion } from 'framer-motion';
import { Tick } from './Marks';
import { EASE_OUT } from '../../lib/motion';

const day = (iso) => new Date(iso).getDate();
const mon = (iso) => new Date(iso).toLocaleDateString('en-GB', { month: 'short' });

export default function LogRow({ entry, won, title, meta, index = 0 }) {
    const reduce = useReducedMotion();
    return (
        <motion.li
            className="log-row"
            initial={reduce ? false : { opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, ease: EASE_OUT, delay: Math.min(index, 6) * 0.04 }}
        >
            <span className="log-date">
                <strong>{day(entry.date)}</strong>
                <span>{mon(entry.date)}</span>
            </span>
            <span className="log-main">
                <span className="log-title">
                    {won && <Tick size={15} play={false} title="Won" />}
                    {title}
                </span>
                <span className="log-meta">{meta}</span>
            </span>
            <span className="log-sets">
                {entry.sets.map(([x, y], i) => (
                    <span key={i} className={x > y ? 'won' : ''}>
                        {x}–{y}
                    </span>
                ))}
            </span>
        </motion.li>
    );
}
