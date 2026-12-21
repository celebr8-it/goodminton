/**
 * New tournament, one screen: name, scoring, who's playing. Players come
 * from search, the regulars, or "same as last time"; a missing player can be
 * added on the spot. Or paste the team list and skip straight to teams.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, Users, ClipboardList } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { UserService } from '../services/UserService';
import { RosterService } from '../services/RosterService';
import { TournamentService } from '../services/TournamentService';
import ScoringFormatPicker from '../components/ScoringFormatPicker';
import RosterPicker from '../components/RosterPicker';
import TeamImport from '../components/TeamImport';
import { DEFAULT_FORMAT, configToPicker } from '../lib/scoringFormat';
import { rankRegulars, lastEventWithPlayers, defaultTournamentName } from '../lib/roster';

const MODES = [
    { id: 'pick', label: 'Pick players', icon: Users },
    { id: 'paste', label: 'Paste teams', icon: ClipboardList }
];

export default function NewTournament() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const isAdmin = UserService.isAdmin(user);

    const [players, setPlayers] = useState([]);
    const [events, setEvents] = useState(null);
    const [loadError, setLoadError] = useState(null);

    const [name, setName] = useState('');
    const [nameTouched, setNameTouched] = useState(false);
    const [format, setFormat] = useState(DEFAULT_FORMAT);
    const [formatTouched, setFormatTouched] = useState(false);
    const [mode, setMode] = useState('pick');
    const [roster, setRoster] = useState([]);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        let live = true;
        Promise.all([RosterService.getPlayers(), RosterService.getRecentEvents(12)])
            .then(([p, e]) => {
                if (!live) return;
                setPlayers(p);
                setEvents(e);
            })
            .catch((err) => live && setLoadError(err.message));
        return () => { live = false; };
    }, []);

    // Defaults that follow the data until the user changes them
    const suggestedName = useMemo(() => defaultTournamentName((events || []).map((e) => e.name)), [events]);
    useEffect(() => {
        if (!nameTouched) setName(suggestedName);
    }, [suggestedName, nameTouched]);
    const lastConfig = events?.find((e) => e.config)?.config || null;
    useEffect(() => {
        if (!formatTouched && lastConfig) setFormat(configToPicker(lastConfig));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lastConfig?.scoring_type, lastConfig?.win_points, lastConfig?.max_sets, lastConfig?.deuce, lastConfig?.point_cap]);

    const regulars = useMemo(() => rankRegulars(events || []), [events]);
    const lastEvent = useMemo(() => lastEventWithPlayers(events || []), [events]);

    const createPlayer = async (playerName) => {
        const player = await RosterService.createPlayer(playerName);
        setPlayers((prev) => [...prev, player]);
        return player;
    };

    const nameOk = name.trim().length >= 2;

    const create = async ({ playerIds = roster, pairs = [], names = [] } = {}) => {
        if (!nameOk) {
            setError('Give the tournament a name first.');
            document.getElementById('t-name')?.focus();
            return;
        }
        if (creating) return;
        setCreating(true);
        setError(null);
        try {
            const ids = [...new Set([...playerIds, ...pairs.flat().map((p) => p.id)])];
            const tournament = await TournamentService.createEvent({
                ownerId: user.id,
                name,
                scoringType: format.scoringType,
                custom: format.custom,
                playerIds: ids,
                pairs: []
            });
            if (pairs.length) {
                await TournamentService.createTeamsFromPairs(tournament.id, pairs, { replace: false, names });
            }
            navigate(`/tournaments/${tournament.id}?tab=teams`, { replace: true, state: { created: true } });
        } catch (err) {
            setError(err.message || 'Couldn’t create the tournament. Try again.');
            setCreating(false);
        }
    };

    return (
        <div className="new-t">
            <Link to="/tournaments" className="back-button">
                <ArrowLeft size={18} />
                Tournaments
            </Link>

            <div className="page-head">
                <div>
                    <div className="folio"><b>new</b> event</div>
                    <h1 className="page-title">New tournament</h1>
                    <p className="page-subtitle">Name it, pick the rules, add who’s playing. Teams come next.</p>
                </div>
            </div>

            <section className="card new-t-card" aria-labelledby="nt-basics">
                <h2 id="nt-basics" className="new-t-step"><span>1</span> The basics</h2>
                <label className="field-label" htmlFor="t-name">Name</label>
                <input
                    id="t-name"
                    className="input-field"
                    value={name}
                    onChange={(e) => { setName(e.target.value); setNameTouched(true); setError(null); }}
                    onFocus={(e) => !nameTouched && e.target.select()}
                    maxLength={60}
                    autoComplete="off"
                    aria-invalid={!nameOk && nameTouched}
                />
                <p className="field-hint">Defaults to today’s date. Shown on the table and in recaps.</p>

                <div className="field-label" style={{ marginTop: 20 }}>Scoring</div>
                <ScoringFormatPicker value={format} onChange={(v) => { setFormat(v); setFormatTouched(true); }} />
                {lastConfig && !formatTouched && <p className="field-hint">Same rules as the last event. Playoff scores can still go past the target, up to the cap.</p>}
            </section>

            <section className="card new-t-card" aria-labelledby="nt-players">
                <h2 id="nt-players" className="new-t-step"><span>2</span> Who’s playing?</h2>
                <div className="segmented new-t-modes" role="group" aria-label="How to add players">
                    {MODES.map((m) => {
                        const Icon = m.icon;
                        return (
                            <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
                                {mode === m.id && <span className="segmented-thumb" aria-hidden="true" />}
                                <Icon size={16} aria-hidden="true" /> {m.label}
                            </button>
                        );
                    })}
                </div>

                {loadError ? (
                    <div className="notice notice-error"><span>Couldn’t load players: {loadError}</span></div>
                ) : events === null ? (
                    <p className="roster-empty"><Loader2 size={16} className="animate-spin" style={{ verticalAlign: '-3px' }} /> Loading players…</p>
                ) : mode === 'pick' ? (
                    <RosterPicker
                        players={players}
                        value={roster}
                        onChange={setRoster}
                        regulars={regulars}
                        lastEvent={lastEvent}
                        meId={user?.id}
                        canCreate={isAdmin}
                        onCreatePlayer={createPlayer}
                    />
                ) : (
                    <TeamImport
                        players={players}
                        canCreate={isAdmin}
                        onCreatePlayer={createPlayer}
                        busy={creating}
                        disabled={!nameOk}
                        submitLabel={(n) => `Create tournament with ${n} ${n === 1 ? 'team' : 'teams'}`}
                        onSubmit={({ pairs, names }) => create({ playerIds: [], pairs, names })}
                    />
                )}
            </section>

            {error && (
                <div className="notice notice-error" role="alert" style={{ marginTop: 16 }}>
                    <span>{error}</span>
                </div>
            )}

            {mode === 'pick' && (
                <div className="action-bar">
                    <button type="button" className="btn-primary btn-lg btn-block" onClick={() => create()} disabled={creating || !nameOk}>
                        {creating ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
                        {creating
                            ? 'Creating…'
                            : roster.length
                                ? `Create tournament · ${roster.length} ${roster.length === 1 ? 'player' : 'players'}`
                                : 'Create tournament'}
                    </button>
                    {roster.length === 0 && !creating && (
                        <p className="field-hint" style={{ textAlign: 'center', marginTop: 6 }}>You can add players later too.</p>
                    )}
                </div>
            )}
        </div>
    );
}
