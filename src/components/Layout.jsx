import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Trophy, Users, Home, Moon, Sun, LogOut, Map, BarChart3 } from 'lucide-react';
import { useTheme } from '../lib/ThemeContext';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { UserService } from '../services/UserService';
import GoodmintonLogo from './GoodmintonLogo';

const Layout = ({ children }) => {
    const location = useLocation();
    const { theme, toggleTheme } = useTheme();
    const { user } = useAuth();

    const navItems = [
        { icon: Home, label: 'Home', path: '/' },
        { icon: Users, label: 'Groups', path: '/groups' },
        { icon: Trophy, label: 'Tournaments', path: '/tournaments' },
        { icon: BarChart3, label: 'Analytics', path: '/analytics' },
    ];

    if (UserService.isAdmin(user)) {
        navItems.push({ icon: Map, label: 'Users', path: '/user-map' });
    }

    const activePath = path => location.pathname === path ||
        (path === '/' && location.pathname === '/home') ||
        (path !== '/' && location.pathname.startsWith(path + '/')) ||
        (path === '/analytics' && (location.pathname === '/profile' || location.pathname.startsWith('/players/')));

    const handleLogout = async () => {
        await supabase.auth.signOut();
    };

    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
            {/* Header */}
            <header style={{
                backgroundColor: 'var(--bg-surface)',
                borderBottom: '1px solid var(--border-color)',
                position: 'sticky',
                top: 0,
                zIndex: 40
            }}>
                <div style={{
                    maxWidth: '1024px',
                    margin: '0 auto',
                    padding: '12px 20px',
                    display: 'flex',
                    gap: '12px',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}>
                    <Link to="/" style={{ minWidth: 0 }}>
                        <GoodmintonLogo dark={theme === 'dark'} />
                    </Link>

                    <nav aria-label="Main" className="desktop-navigation">
                        {navItems.map(({ path, label }) => <Link key={path} to={path}
                            aria-current={activePath(path) ? 'page' : undefined}>{label}</Link>)}
                    </nav>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <button
                            onClick={toggleTheme}
                            style={{
                                padding: '10px',
                                borderRadius: '10px',
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                color: 'var(--text-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                        >
                            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
                        </button>

                        <Link to="/profile" className="avatar avatar-sm" aria-label="My profile">
                            {user?.email?.charAt(0).toUpperCase() || 'U'}
                        </Link>

                        <button
                            onClick={handleLogout}
                            style={{
                                padding: '10px',
                                borderRadius: '10px',
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                color: 'var(--text-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                            title="Logout"
                        >
                            <LogOut size={20} />
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main style={{
                maxWidth: location.pathname === '/analytics/leaderboard' ? '1880px'
                    : location.pathname.startsWith('/analytics') ? '1180px' : '1024px',
                margin: '0 auto',
                padding: '24px 20px 120px 20px'
            }}>
                {children}
            </main>

            {/* Bottom Navigation - Mobile */}
            <nav aria-label="Main" className="md:hidden" style={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 50,
                backgroundColor: 'var(--bg-surface)',
                borderTop: '1px solid var(--border-color)',
                padding: '8px 16px 12px 16px'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
                    {navItems.map((item) => {
                        const isActive = activePath(item.path);
                        const Icon = item.icon;

                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                aria-current={isActive ? 'page' : undefined}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '4px',
                                    flex: '1 1 0',
                                    minWidth: 0,
                                    padding: '8px 2px',
                                    borderRadius: '12px',
                                    textDecoration: 'none',
                                    color: isActive ? 'var(--navigation-active)' : 'var(--text-muted)',
                                    backgroundColor: isActive ? 'var(--navigation-highlight)' : 'transparent',
                                    transition: 'all 0.2s'
                                }}
                            >
                                <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                                <span style={{ fontSize: '11px', fontWeight: 600 }}>{item.label}</span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </div>
    );
};

export default Layout;
