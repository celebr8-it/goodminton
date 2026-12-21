/**
 * A tiny "the data changed" signal. Services call markDataChanged() after any
 * write (scores, teams, tournaments, players); caches such as season stats
 * listen and refetch, so the table and stats are never stale in this tab.
 */

let version = 0;
const listeners = new Set();

export const dataVersion = () => version;

export function markDataChanged() {
  version += 1;
  for (const listener of listeners) listener(version);
}

/** @returns unsubscribe */
export function onDataChanged(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Wrap the named static methods of a service so each call marks the data as
 * changed when it finishes, whether it succeeded or failed part-way.
 */
export function markAfter(service, names) {
  for (const name of names) {
    const original = service[name];
    if (typeof original !== "function") throw new Error(`${name} is not a method`);
    service[name] = async function (...args) {
      try {
        return await original.apply(this, args);
      } finally {
        markDataChanged();
      }
    };
  }
}
