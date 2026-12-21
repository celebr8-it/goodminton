/** Stable per-player colour (1–8) and initials. Reusable as chart series colours. */

const SERIES = 8;

export function playerColorIndex(id = '') {
    let hash = 0;
    for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
    return (Math.abs(hash) % SERIES) + 1;
}

export const playerColor = (id) => `var(--p${playerColorIndex(id)})`;

export function initials(name = '') {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
