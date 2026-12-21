/**
 * A player's initials in a small box, in that player's colour.
 * The colour comes from the player id, so it is the same on every screen
 * (and can be reused as a chart series colour by the analytics dashboard).
 */

import { playerColor, initials } from '../../lib/playerColor';

export default function PlayerMark({ id, name, size = 40, className = '', style }) {
    const color = playerColor(id || name);
    return (
        <span
            aria-hidden="true"
            className={`player-mark ${className}`}
            style={{
                '--pc': color,
                width: size,
                height: size,
                fontSize: Math.round(size * 0.36),
                ...style,
            }}
        >
            {initials(name)}
        </span>
    );
}
