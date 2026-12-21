/**
 * Skill buckets for team building, remembered on this device and shared by
 * every tournament: rank people once, reuse it each week. Players not in
 * the current tournament are simply ignored by the builder.
 *
 * Older versions kept one ranking per group; those are merged in once.
 */

const KEY = "goodminton:buckets";
const LEGACY_PREFIX = "goodminton:buckets:";

const valid = (saved) => Array.isArray(saved?.strong) && Array.isArray(saved?.weak);

/** Merge the old per-group rankings: earlier entries win, nobody twice */
export function mergeBuckets(list) {
  const seen = new Set();
  const out = { strong: [], weak: [] };
  list.forEach((b) => {
    ["strong", "weak"].forEach((side) => {
      b[side].forEach((id) => {
        if (seen.has(id)) return;
        seen.add(id);
        out[side].push(id);
      });
    });
  });
  return out;
}

export const loadBuckets = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (valid(saved)) return saved;

    const legacy = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(LEGACY_PREFIX)) continue;
      const b = JSON.parse(localStorage.getItem(k) || "null");
      if (valid(b)) legacy.push(b);
    }
    if (legacy.length) return mergeBuckets(legacy);
  } catch {
    // Storage unavailable or corrupted: start empty
  }
  return { strong: [], weak: [] };
};

/**
 * Save the ranking. The builder keeps everyone's place in its state, including
 * players not in this tournament, so a week off doesn't lose someone's rank.
 */
export const saveBuckets = (buckets) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ strong: buckets.strong, weak: buckets.weak }));
  } catch {
    // Private mode / storage blocked: buckets just won't be remembered
  }
};
