/**
 * Motion tokens shared by framer-motion components. CSS has the same curves
 * as --ease-out / --ease-in-out / --ease-drawer.
 */

export const EASE_OUT = [0.23, 1, 0.32, 1];
export const EASE_IN_OUT = [0.77, 0, 0.175, 1];
export const EASE_DRAWER = [0.32, 0.72, 0, 1];

export const enter = (delay = 0, distance = 10) => ({
    initial: { opacity: 0, y: distance },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.42, ease: EASE_OUT, delay },
});

/** Non-uniform stagger: quick at first, then settling. */
export const staggerDelay = (index, base = 0) => base + Math.min(index, 8) * 0.045 + Math.max(0, index - 8) * 0.015;
