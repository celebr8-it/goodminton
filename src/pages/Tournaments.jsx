import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { TournamentService } from '../services/TournamentService';
import TournamentRow from '../components/TournamentRow';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

const FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Live' },
    { id: 'completed', label: 'Done' },
    { id: 'draft', label: 'Draft' },
];

const monthKey = (iso) => new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const Tournaments = () => {
    const { user } = useAuth();
    const [tournaments, setTournaments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        if (!user) return;
        TournamentService.getAllTournaments()
            .then(setTournaments)
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, [user]);

    const counts = useMemo(() => {
        const c = { all: tournaments.length, active: 0, completed: 0, draft: 0 };
        tournaments.forEach((t) => {
            c[t.status] = (c[t.status] || 0) + 1;
        });
        return c;
    }, [tournaments]);

    const months = useMemo(() => {
        const visible = tournaments.filter((t) => filter === 'all' || t.status === filter);
        const map = new Map();
        visible.forEach((t) => {
            const key = monthKey(t.created_at);
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(t);
        });
        return [...map.entries()];
    }, [tournaments, filter]);

    return (
        <div>
            <div className="page-head">
                <div>
                    <div className="folio">
                        <b>p. 2</b> every event
                    </div>
                    <h1 className="page-title">Tournaments</h1>
                    <p className="page-subtitle">Every event this season, newest first.</p>
                </div>
                <Link to="/tournaments/new" className="btn-primary">
                    New tournament
                </Link>
            </div>

            {loading ? (
                <LoadingSpinner label="Fetching tournaments…" />
            ) : error ? (
                <div className="notice notice-error">
                    <span>Couldn’t load tournaments: {error}</span>
                </div>
            ) : tournaments.length === 0 ? (
                <div className="card">
                    <EmptyState
                        icon={Trophy}
                        title="No tournaments yet"
                        description="Nothing on the sheet yet. Set up the first one to get started."
                        action={
                            <Link to="/tournaments/new" className="btn-primary">
                                New tournament
                            </Link>
                        }
                    />
                </div>
            ) : (
                <>
                    <div className="tabs" role="tablist" aria-label="Filter tournaments">
                        {FILTERS.map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                role="tab"
                                aria-selected={filter === f.id}
                                className={`tab ${filter === f.id ? 'tab-active' : ''}`}
                                onClick={() => setFilter(f.id)}
                                style={{ flex: '0 0 auto' }}
                            >
                                {f.label}
                                {counts[f.id] > 0 && <span className="tab-count">{counts[f.id]}</span>}
                            </button>
                        ))}
                    </div>

                    {months.length === 0 ? (
                        <EmptyState icon={Trophy} title="Nothing here" description="No tournaments match this filter." action={{ label: 'Show all', onClick: () => setFilter('all') }} />
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
                            {months.map(([month, list]) => (
                                <section key={month} aria-label={month}>
                                    <div className="sheet-heading">
                                        <h2 style={{ fontSize: 15 }}>{month}</h2>
                                    </div>
                                    <div className="t-list">
                                        {list.map((t) => (
                                            <TournamentRow key={t.id} tournament={t} />
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default Tournaments;
