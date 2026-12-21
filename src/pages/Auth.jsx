import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Mail, Lock, Loader2, ArrowRight, ArrowLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';
import GoodmintonLogo from '../components/GoodmintonLogo';
import { useTheme } from '../lib/ThemeContext';
import { EASE_OUT } from '../lib/motion';
import '../styles/landing.css';

export default function AuthPage() {
    const [params, setParams] = useSearchParams();
    const isSignUp = params.get('mode') === 'signup';
    const { theme } = useTheme();
    const reduce = useReducedMotion();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [sent, setSent] = useState(false);

    const setMode = (signup) => {
        setError(null);
        setSent(false);
        setParams(signup ? { mode: 'signup' } : {}, { replace: true });
    };

    const handleAuth = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            if (isSignUp) {
                const { error: signUpError } = await supabase.auth.signUp({ email, password });
                if (signUpError) throw signUpError;
                setSent(true);
            } else {
                const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
                if (signInError) throw signInError;
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="land">
            <header className="land-top">
                <Link to="/" aria-label="Goodminton home">
                    <GoodmintonLogo dark={theme === 'dark'} />
                </Link>
                <Link to="/" className="btn-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <ArrowLeft size={15} /> Back
                </Link>
            </header>

            <div className="auth-wrap">
                <motion.div
                    className="auth-sheet"
                    initial={reduce ? false : { opacity: 0, y: 16, rotate: -1 }}
                    animate={{ opacity: 1, y: 0, rotate: -0.6 }}
                    transition={{ duration: 0.55, ease: EASE_OUT }}
                >
                    <span className="tape" aria-hidden="true" />
                    <div className="auth-sheet-head">{isSignUp ? 'new player? welcome!' : 'hey, welcome back'}</div>
                    <div className="auth-sheet-body">
                        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 650, lineHeight: 1.05, letterSpacing: '-0.02em' }}>
                            {isSignUp ? 'Join the group.' : 'Back on court.'}
                        </h1>
                        <p style={{ color: 'var(--ink-2)', margin: '6px 0 22px', fontSize: 15 }}>
                            {isSignUp ? 'Create an account with your email.' : 'Sign in with your email and password.'}
                        </p>

                        {sent ? (
                            <div className="notice notice-success" role="status">
                                <span>
                                    Check <strong>{email}</strong> for a confirmation link, then come back and sign in.
                                </span>
                            </div>
                        ) : (
                            <form onSubmit={handleAuth} noValidate={false}>
                                <label className="field-label" htmlFor="auth-email">
                                    Email
                                </label>
                                <div className="auth-field">
                                    <Mail size={18} aria-hidden="true" />
                                    <input
                                        id="auth-email"
                                        type="email"
                                        autoComplete="email"
                                        inputMode="email"
                                        className="input-field"
                                        placeholder="you@example.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                    />
                                </div>
                                <label className="field-label" htmlFor="auth-password">
                                    Password
                                </label>
                                <div className="auth-field">
                                    <Lock size={18} aria-hidden="true" />
                                    <input
                                        id="auth-password"
                                        type="password"
                                        autoComplete={isSignUp ? 'new-password' : 'current-password'}
                                        className="input-field"
                                        placeholder={isSignUp ? 'At least 6 characters' : 'Your password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        minLength={6}
                                        required
                                    />
                                </div>

                                {error && (
                                    <div className="notice notice-error" role="alert" style={{ marginBottom: 14 }}>
                                        <span>{error}</span>
                                    </div>
                                )}

                                <button type="submit" disabled={loading} className="btn-primary btn-lg btn-block" style={{ marginTop: 6 }}>
                                    {loading ? <Loader2 className="animate-spin" size={18} /> : <ArrowRight size={18} />}
                                    {loading ? (isSignUp ? 'Creating account…' : 'Signing in…') : isSignUp ? 'Create account' : 'Sign in'}
                                </button>
                            </form>
                        )}

                        <p style={{ textAlign: 'center', marginTop: 16, fontSize: 14, color: 'var(--ink-2)' }}>
                            {isSignUp ? 'Already have an account?' : 'New here?'}{' '}
                            <button type="button" className="btn-link" onClick={() => setMode(!isSignUp)} style={{ color: 'var(--form)' }}>
                                {isSignUp ? 'Sign in' : 'Create an account'}
                            </button>
                        </p>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
