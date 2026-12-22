import React, { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Moon, Sun, LogOut, ChevronDown } from 'lucide-react';
import { useTheme } from '../lib/ThemeContext';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { UserService } from '../services/UserService';
import { NAV_ITEMS, MENU_ITEMS, ADMIN_MENU_ITEMS, isActive } from '../lib/navigation';
import { EASE_OUT } from '../lib/motion';
import GoodmintonLogo from './GoodmintonLogo';
import PlayerMark from './ui/PlayerMark';

const markerSpring = { type: 'spring', duration: 0.42, bounce: 0.16 };

function AccountMenu({ user, playerName, isAdmin }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const reduce = useReducedMotion();
    const name = playerName || '';
    const items = isAdmin ? [...MENU_ITEMS, ...ADMIN_MENU_ITEMS] : MENU_ITEMS;

    // close on outside click and Escape
    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <div ref={ref} style={{ position: 'relative' }}>
            <button
                type="button"
                className="account-btn"
                aria-label={name ? `Account: ${name}` : 'Account'}
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                title={user?.email}
            >
                <PlayerMark id={user?.id} name={name} size={32} />
                <span className="account-btn-name">{name}</span>
                <ChevronDown size={15} aria-hidden="true" />
            </button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        className="menu"
                        role="menu"
                        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                    >
                        <div className="menu-head">
                            <strong>{name}</strong>
                            <span>{user?.email}</span>
                        </div>
                        {items.map((item) => {
                            const Icon = item.icon;
                            return (
                                <Link key={item.to} to={item.to} className="menu-item" role="menuitem" onClick={() => setOpen(false)}>
                                    <Icon size={17} aria-hidden="true" />
                                    {item.label}
                                    {item.note && <small>{item.note}</small>}
                                </Link>
                            );
                        })}
                        <button type="button" className="menu-item" role="menuitem" onClick={() => supabase.auth.signOut()}>
                            <LogOut size={17} aria-hidden="true" />
                            Sign out
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

const Layout = () => {
    const location = useLocation();
    const { theme, toggleTheme } = useTheme();
    const { user, playerName } = useAuth();
    const reduce = useReducedMotion();
    const isAdmin = UserService.isAdmin(user);
    const tabs = NAV_ITEMS.filter((item) => item.tab);

    return (
        <div className="shell">
            <header className="shell-header">
                <div className="shell-header-inner">
                    <Link to="/home" className="shell-logo" aria-label="Goodminton home">
                        <GoodmintonLogo dark={theme === 'dark'} />
                    </Link>

                    <nav className="shell-nav" aria-label="Main">
                        {NAV_ITEMS.map((item) => {
                            const active = isActive(item, location.pathname);
                            return (
                                <Link key={item.to} to={item.to} className="nav-link" aria-current={active ? 'page' : undefined}>
                                    {active && (
                                        <motion.span
                                            layoutId={reduce ? undefined : 'nav-marker-desktop'}
                                            className="nav-marker"
                                            transition={markerSpring}
                                        />
                                    )}
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="shell-actions">
                        <button
                            type="button"
                            onClick={toggleTheme}
                            className="icon-btn icon-btn-ghost"
                            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
                            title={theme === 'light' ? 'Lights off' : 'Lights on'}
                        >
                            {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
                        </button>
                        <AccountMenu user={user} playerName={playerName} isAdmin={isAdmin} />
                    </div>
                </div>
            </header>

            <main className="shell-main">
                <motion.div
                    key={location.pathname}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.32, ease: EASE_OUT }}
                >
                    <Outlet />
                </motion.div>
            </main>

            <nav className="tabbar" aria-label="Main">
                <div className="tabbar-inner">
                    {tabs.map((item) => {
                        const active =
                            isActive(item, location.pathname) || (item.to === '/leaderboard' && location.pathname.startsWith('/titles'));
                        const Icon = item.icon;
                        return (
                            <Link key={item.to} to={item.to} className="tabbar-link" aria-current={active ? 'page' : undefined}>
                                {active && (
                                    <motion.span
                                        layoutId={reduce ? undefined : 'nav-marker-mobile'}
                                        className="nav-marker"
                                        transition={markerSpring}
                                    />
                                )}
                                <Icon size={21} strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </div>
    );
};

export default Layout;
