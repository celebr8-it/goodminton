import { Home, Trophy, ListOrdered, Swords, Sparkles, Crown, Users, IdCard, Map as MapIcon } from 'lucide-react';

/**
 * Top-level sections, in order. Desktop shows all of them in the header;
 * phones show the ones with `tab: true` in the bottom tab bar (five max).
 *
 * Analytics dashboard: add one entry here, e.g.
 *   { to: '/stats', label: 'Stats', icon: BarChart3, match: ['/stats'] }
 * and a matching <Route> inside the shell in router/index.jsx. Season data is
 * available from src/features/stats (see its README).
 */
export const NAV_ITEMS = [
    { to: '/home', label: 'Home', icon: Home, match: ['/home'], tab: true },
    { to: '/tournaments', label: 'Events', icon: Trophy, match: ['/tournaments', '/matches'], tab: true },
    { to: '/leaderboard', label: 'Table', icon: ListOrdered, match: ['/leaderboard'], tab: true },
    { to: '/titles', label: 'Titles', icon: Crown, match: ['/titles'] },
    { to: '/versus', label: 'Versus', icon: Swords, match: ['/versus'], tab: true },
    { to: '/recap', label: 'Recap', icon: Sparkles, match: ['/recap'], tab: true },
];

/**
 * Secondary places, kept in the account menu.
 * Groups are on their way out: when they go, delete the entry here and the
 * /groups routes, nothing else in the shell depends on them.
 */
export const MENU_ITEMS = [
    { to: '/profile', label: 'My player card', icon: IdCard, match: ['/profile', '/players'] },
    { to: '/groups', label: 'Groups', icon: Users, match: ['/groups'] },
];

export const ADMIN_MENU_ITEMS = [{ to: '/user-map', label: 'Players', icon: MapIcon, match: ['/user-map'], note: 'Admin' }];

export const isActive = (item, pathname) => item.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
