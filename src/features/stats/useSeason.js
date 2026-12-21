/**
 * React access to season stats with a per-year in-memory cache, so the home
 * page, the recap gallery and each recap share one fetch.
 *
 * The cache never goes stale in this tab: any write through the services
 * (scores, teams, a deleted tournament…) marks the data as changed, and every
 * open page refetches quietly, keeping the old numbers on screen until the
 * new ones arrive. Pages opened after a while also revalidate, which picks up
 * changes made on another device.
 */

import { useEffect, useState } from 'react';
import { fetchSeasonRaw } from './seasonRepository';
import { computeSeason } from './computeSeason';
import { dataVersion, onDataChanged } from '../../lib/dataEvents';

export const RECAP_YEAR = 2026;

/** Revalidate on open when the cached copy is older than this */
const MAX_AGE_MS = 60_000;

/** year → { promise, version, at } */
const cache = new Map();

const isFresh = (entry) =>
    entry && entry.version === dataVersion() && Date.now() - entry.at < MAX_AGE_MS;

/** Promise of the computed season; cached per year. */
export function getSeason(year, { force = false } = {}) {
    const entry = cache.get(year);
    if (force || !entry || entry.version !== dataVersion()) {
        const promise = fetchSeasonRaw(year).then(computeSeason);
        const next = { promise, version: dataVersion(), at: Date.now() };
        promise.catch(() => {
            if (cache.get(year) === next) cache.delete(year);
        });
        cache.set(year, next);
        return promise;
    }
    return entry.promise;
}

/**
 * @returns {{ status: 'loading'|'ready'|'error', season: object|null, error: Error|null, reload: () => void }}
 */
export function useSeason(year = RECAP_YEAR) {
    const [state, setState] = useState({ year, status: 'loading', season: null, error: null });
    const [attempt, setAttempt] = useState(0);
    const [version, setVersion] = useState(dataVersion);

    // Refetch when anything is saved or deleted (a burst of writes counts once)
    useEffect(() => {
        let timer;
        const off = onDataChanged((v) => {
            clearTimeout(timer);
            timer = setTimeout(() => setVersion(v), 250);
        });
        return () => {
            off();
            clearTimeout(timer);
        };
    }, []);

    useEffect(() => {
        let alive = true;
        const entry = cache.get(year);
        const force = attempt > 0 || (entry && !isFresh(entry));

        // Show what we have while a newer copy loads
        if (entry && force) {
            entry.promise.then((season) => alive && setState((prev) => (prev.season ? prev : { year, status: 'ready', season, error: null })), () => {});
        }

        getSeason(year, { force })
            .then((season) => alive && setState({ year, status: 'ready', season, error: null }))
            .catch((error) => alive && setState((prev) => (prev.year === year && prev.season ? prev : { year, status: 'error', season: null, error })));
        return () => {
            alive = false;
        };
    }, [year, attempt, version]);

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
