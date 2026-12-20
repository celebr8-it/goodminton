export const rate = value => value === null ? '—' : (value * 100).toFixed(1) + '%';
export const shortDate = value => value ? new Intl.DateTimeFormat(undefined,
    { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(value) : 'Date unavailable';

export function playerPath(playerId, search, central = false) {
    const params = new URLSearchParams(search);
    for (const key of ['player', 'rival', 'mode', 'tab', 'sort', 'dir', 'min', 'q', 'columns']) params.delete(key);
    return `${central ? '/analytics' : ''}/players/${playerId}?${params}`;
}

export function comparePath(playerId, rivalId, together, search) {
    const params = new URLSearchParams(playerPath(playerId, search).split('?')[1]);
    params.set('player', playerId);
    params.set('rival', rivalId);
    params.set('mode', together ? 'together' : 'against');
    return `/analytics/compare?${params}`;
}
