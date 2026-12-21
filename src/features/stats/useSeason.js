/**
 * React access to season stats with a per-year in-memory cache, so the home
 * page, the recap gallery and each recap share one fetch.
 */

import { useEffect, useState } from 'react';
import { fetchSeasonRaw } from './seasonRepository';
import { computeSeason } from './computeSeason';

const cache = new Map();

export const RECAP_YEAR = 2026;

/** Promise of the computed season; cached per year. */
export function getSeason(year, { force = false } = {}) {
    if (force || !cache.has(year)) {
        const promise = fetchSeasonRaw(year).then(computeSeason);
        promise.catch(() => cache.delete(year));
        cache.set(year, promise);
    }
    return cache.get(year);
}

/**
 * @returns {{ status: 'loading'|'ready'|'error', season: object|null, error: Error|null, reload: () => void }}
 */
export function useSeason(year = RECAP_YEAR) {
    const [state, setState] = useState({ year, status: 'loading', season: null, error: null });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let alive = true;
        getSeason(year, { force: attempt > 0 })
            .then((season) => alive && setState({ year, status: 'ready', season, error: null }))
            .catch((error) => alive && setState({ year, status: 'error', season: null, error }));
        return () => {
            alive = false;
        };
    }, [year, attempt]);

    // A different year than the one in state is still loading
    const current = state.year === year ? state : { status: 'loading', season: null, error: null };

    return {
        status: current.status,
        season: current.season,
        error: current.error,
        reload: () => {
            setState((prev) => ({ ...prev, status: 'loading', season: null, error: null }));
            setAttempt((n) => n + 1);
        },
    };
}
