/**
 * Who plays who in the first playoff round. Seeds are league positions
 * (1 = top of the table). Every mode works for any bracket of 2, 4, 8 or 16:
 *
 *   top-bottom  1v4 · 2v3            1v8 · 2v7 · 3v6 · 4v5   (classic seeding)
 *   neighbours  1v2 · 3v4            1v2 · 3v4 · 5v6 · 7v8
 *   halves      1v3 · 2v4            1v5 · 2v6 · 3v7 · 4v8
 *
 * Pure functions: no React, no Supabase.
 */

export const PAIRING_MODES = [
  { id: "top-bottom", label: "Top vs bottom", hint: "Best meets worst" },
  { id: "neighbours", label: "Neighbours", hint: "Next to each other on the table" },
  { id: "halves", label: "Top half vs bottom half", hint: "Each top-half team meets its match from the bottom half" },
];

export const DEFAULT_PAIRING = "top-bottom";

/**
 * Classic bracket order: [1, 8, 4, 5, 2, 7, 3, 6] for 8, so the two best
 * can only meet in the final.
 */
export function seedOrder(size) {
  if (size <= 1) return [1];
  let seeds = [1, 2];
  while (seeds.length < size) {
    const total = seeds.length * 2 + 1;
    seeds = seeds.flatMap((seed) => [seed, total - seed]);
  }
  return seeds;
}

/** The pairs of a mode, best pair first: [[1, 4], [2, 3]] */
function pairsFor(size, mode) {
  const half = size / 2;
  return Array.from({ length: half }, (_, i) => {
    if (mode === "neighbours") return [2 * i + 1, 2 * i + 2];
    if (mode === "halves") return [i + 1, i + 1 + half];
    return [i + 1, size - i];
  });
}

/**
 * First-round pairs in bracket-slot order. Pairs are spread with the classic
 * order too, so the best pair's winner meets the weakest pair's winner next
 * (1v2's winner meets 7v8's, not 3v4's).
 * @returns {Array<[number, number]>} [seedA, seedB] per slot
 */
export function pairSeeds(size, mode = DEFAULT_PAIRING) {
  if (!Number.isInteger(size) || size < 2 || (size & (size - 1)) !== 0) {
    throw new Error(`A playoff needs 2, 4, 8 or 16 teams, not ${size}`);
  }
  const pairs = pairsFor(size, mode);
  return seedOrder(pairs.length).map((rank) => pairs[rank - 1]);
}

/** "1v4 · 2v3" for a mode, in table order (easier to read than slot order) */
export function describePairing(size, mode) {
  return pairsFor(size, mode)
    .map(([a, b]) => `${a}v${b}`)
    .join(" · ");
}

/** Modes that give different pairs for this size (a 2-team final has only one) */
export function pairingModesFor(size) {
  const seen = new Set();
  return PAIRING_MODES.filter((m) => {
    const key = describePairing(size, m.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Which mode a started bracket uses, read back from its first round (we
 * don't store it): seedsBySlot is [[seedA, seedB], …] in slot order.
 */
export function detectPairing(size, seedsBySlot) {
  const norm = (pairs) => pairs.map((p) => [...p].sort((x, y) => x - y).join("v")).sort().join(",");
  const target = norm(seedsBySlot);
  return PAIRING_MODES.find((m) => norm(pairSeeds(size, m.id)) === target)?.id ?? null;
}
