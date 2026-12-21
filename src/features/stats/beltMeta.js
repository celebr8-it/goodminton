import { Trophy, Cog, Snowflake, HeartPulse, Zap, BrickWall, Flame, Tractor, Sparkle, Handshake } from 'lucide-react';

/** Display details for each belt: icon, and how its number counts up. */
export const BELT_META = {
    silverware: { icon: Trophy, format: 'int', unit: (v) => (v === 1 ? 'cup' : 'cups') },
    machine: { icon: Cog, format: 'pct0', unit: () => 'win rate' },
    ice: { icon: Snowflake, format: 'pct0', unit: () => 'in close games' },
    lungs: { icon: HeartPulse, format: 'int', unit: () => 'matches' },
    smash: { icon: Zap, format: 'dec1', unit: () => 'points a match' },
    wall: { icon: BrickWall, format: 'dec1', unit: () => 'conceded a match' },
    fire: { icon: Flame, format: 'int', unit: () => 'wins in a row' },
    bulldozer: { icon: Tractor, format: 'signed', unit: () => 'in one match' },
    butterfly: { icon: Sparkle, format: 'int', unit: () => 'partners' },
    duo: { icon: Handshake, format: 'pct0', unit: () => 'together' },
};
