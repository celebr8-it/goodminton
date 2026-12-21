import { useLayoutEffect, useRef } from 'react';

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
const MARGIN = 160; // px beyond the viewport that still counts as "on screen"

/**
 * Animates a re-ordered list with FLIP on the Web Animations API, so the
 * moves run on the compositor instead of the main thread.
 *
 * - Each item needs `data-flip-id`.
 * - Only items on (or near) screen animate; the rest just snap, which
 *   keeps long lists (the "Everyone" table) smooth.
 * - Interrupting a move mid-flight starts the next one from where the row
 *   is drawn right now, so rapid re-sorts never jump.
 *
 * @param {React.RefObject<HTMLElement>} ref   the list container
 * @param {string} orderKey                    changes whenever the order changes
 * @param {{ enabled?: boolean, duration?: number }} options
 */
export function useFlipList(ref, orderKey, { enabled = true, duration = 420 } = {}) {
    const last = useRef(null);
    const running = useRef(new WeakMap());

    useLayoutEffect(() => {
        const root = ref.current;
        if (!root) {
            last.current = null;
            return;
        }
        const items = root.querySelectorAll('[data-flip-id]');
        const prev = last.current;

        // Where each item drew before this commit = its old layout spot plus
        // whatever part of a running move it still had left.
        const inFlight = new Map();
        items.forEach((el) => {
            const anim = running.current.get(el);
            if (anim && anim.playState === 'running') {
                inFlight.set(el, new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
                anim.cancel();
            }
            running.current.delete(el);
        });

        const next = new Map();
        items.forEach((el) => next.set(el.dataset.flipId, el.offsetTop));
        last.current = next;

        if (!enabled || !prev) return;

        // All reads first, then all writes: starting an animation dirties
        // style, so interleaving the two would force a recalc per row.
        const vh = window.innerHeight;
        const visible = (y) => y > -MARGIN && y < vh + MARGIN;
        // siblings share an offsetParent, so one rect turns every offsetTop
        // into a viewport y without reading layout per row
        const baseTop = items[0] ? items[0].getBoundingClientRect().top - items[0].offsetTop : 0;
        const plan = [];
        items.forEach((el) => {
            const id = el.dataset.flipId;
            const to = next.get(id);
            const from = prev.get(id);
            const top = baseTop + to; // viewport y, derived without another layout read
            if (from == null) {
                if (visible(top)) plan.push([el, null]); // new arrival: a quick fade
                return;
            }
            const dy = from + (inFlight.get(el) || 0) - to;
            if (Math.abs(dy) < 1) return;
            if (!visible(top) && !visible(top + dy)) return; // off screen both ways: just snap
            plan.push([el, dy]);
        });

        for (const [el, dy] of plan) {
            if (dy == null) {
                el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
                continue;
            }
            const anim = el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
                duration,
                easing: EASE,
            });
            running.current.set(el, anim);
        }
        // orderKey is the trigger; ref/options are stable enough to leave out
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderKey, enabled]);
}
