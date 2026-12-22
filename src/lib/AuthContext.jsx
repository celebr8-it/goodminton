import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

const AuthContext = createContext({});

// The signed-in player's name, remembered on this device so it shows at once
// on the next visit instead of waiting for the database.
const NAME_KEY = 'goodminton:my-name';

const rememberedName = (user) => {
    if (!user) return null;
    try {
        const saved = JSON.parse(localStorage.getItem(NAME_KEY));
        if (saved?.id === user.id && saved.name) return saved.name;
    } catch {
        // storage blocked or unreadable: fall through
    }
    // Logins made by scripts/create-player-logins.mjs carry the name
    const fromLogin = user.user_metadata?.full_name?.trim();
    return fromLogin && fromLogin !== '(no name)' ? fromLogin : null;
};

const rememberName = (id, name) => {
    try {
        localStorage.setItem(NAME_KEY, JSON.stringify({ id, name }));
    } catch {
        // storage blocked: the name is just fetched again next time
    }
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState(null); // { id, name } from the players table

    useEffect(() => {
        // Check active session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setUser(session?.user ?? null);
            setLoading(false);
        });

        // Listen for changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
            setLoading(false);
        });

        return () => subscription.unsubscribe();
    }, []);

    // Once per sign-in: make sure the player row exists, then read its name
    useEffect(() => {
        if (!user) return undefined;
        let cancelled = false;
        (async () => {
            await ensureProfile(user);
            const { data, error } = await supabase.from('players').select('full_name').eq('id', user.id).maybeSingle();
            if (cancelled) return;
            if (error) console.error('Error reading player name:', error);
            const saved = data?.full_name?.trim();
            if (saved) rememberName(user.id, saved);
            // The email is only a last resort, once we know there is no name
            setProfile({ id: user.id, name: saved || rememberedName(user) || user.email?.split('@')[0] || 'Player' });
        })();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- token refreshes make a new user object for the same person
    }, [user?.id]);

    // null only while the name is still unknown; never the email in the meantime
    const playerName = profile && profile.id === user?.id ? profile.name : rememberedName(user);

    const ensureProfile = async (user) => {
        try {
            // Use upsert to ensure profile exists
            const { error } = await supabase.from('players').upsert(
                {
                    id: user.id,
                    email: user.email,
                    full_name: user.email?.split('@')[0] || 'Player'
                },
                // Only create the row if it's missing: never overwrite the
                // real name an organiser gave this player
                { onConflict: 'id', ignoreDuplicates: true }
            );
            if (error) {
                console.error('Error ensuring profile:', error);
            }
        } catch (error) {
            console.error('Error in ensureProfile:', error);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, playerName }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
