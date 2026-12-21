/**
 * Who's playing: search everyone, one-tap regulars, "same as last time",
 * and add a brand-new player without leaving the page.
 */

import React, { useMemo, useRef, useState } from 'react';
import { Search, Plus, Check, X, History, UserPlus, Loader2 } from 'lucide-react';
import PlayerMark from './ui/PlayerMark';
import { playerDisplayName } from '../lib/names';
import { normalizeName, searchPlayers, similarPlayers, tidyName } from '../lib/playerSearch';

const REGULARS_SHOWN = 24;

/**
 * @param {Array} players - Everyone ({ id, full_name, email })
 * @param {string[]} value - Selected player ids, in the order added
 * @param {Function} onChange - (ids) => void
 * @param {Array} regulars - Ranked [{ id, events }] from rankRegulars()
 * @param {Object|null} lastEvent - { name, playerIds } to offer "same as last time"
 * @param {string} meId - Signed-in player, labelled "you"
 * @param {boolean} canCreate - May add new players (admin only, enforced by the database)
 * @param {Function} onCreatePlayer - async (name) => player
 * @param {Set<string>} locked - Ids that can't be removed here (already in a team)
 */
export default function RosterPicker({
    players,
    value,
    onChange,
    regulars = [],
    lastEvent = null,
    meId,
    canCreate = false,
    onCreatePlayer,
    locked = new Set()
}) {
    const [query, setQuery] = useState('');
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState(null);
    const [announce, setAnnounce] = useState('');
    const inputRef = useRef(null);

    const selected = useMemo(() => new Set(value), [value]);
    const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
    const name = (p) => (p.id === meId ? `${playerDisplayName(p)} (you)` : playerDisplayName(p));

    const results = useMemo(() => searchPlayers(players, query, { limit: 8 }), [players, query]);
    const exact = results.some((p) => normalizeName(playerDisplayName(p)) === normalizeName(query));
    const typos = useMemo(
        () => (query.trim().length >= 3 && results.length === 0 ? similarPlayers(players, query) : []),
        [players, query, results.length]
    );
    const newName = tidyName(query);

    const add = (ids) => {
        const fresh = ids.filter((id) => !selected.has(id) && byId.has(id));
        if (!fresh.length) return;
        onChange([...value, ...fresh]);
        setAnnounce(fresh.length === 1 ? `${name(byId.get(fresh[0]))} added` : `${fresh.length} players added`);
    };
    const remove = (id) => {
        if (locked.has(id)) return;
        onChange(value.filter((x) => x !== id));
        const p = byId.get(id);
        if (p) setAnnounce(`${name(p)} removed`);
    };
    const toggle = (id) => (selected.has(id) ? remove(id) : add([id]));

    const pickFromSearch = (id) => {
        add([id]);
        setQuery('');
        inputRef.current?.focus();
    };

    const create = async () => {
        if (!onCreatePlayer || newName.length < 2) return;
        setCreating(true);
        setCreateError(null);
        try {
            const player = await onCreatePlayer(newName);
            onChange([...value, player.id]);
            setAnnounce(`${playerDisplayName(player)} created and added`);
            setQuery('');
            inputRef.current?.focus();
        } catch (err) {
            setCreateError(err.message || 'Couldn’t add that player');
        } finally {
            setCreating(false);
        }
    };

    const onKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const first = results.find((p) => !selected.has(p.id));
            if (first) pickFromSearch(first.id);
            else if (!exact && results.length === 0 && canCreate && newName.length >= 2) create();
        } else if (e.key === 'Escape' && query) {
            e.stopPropagation();
            setQuery('');
        }
    };

    const lastNew = lastEvent ? lastEvent.playerIds.filter((id) => !selected.has(id) && byId.has(id)) : [];
    const shownRegulars = regulars.filter((r) => byId.has(r.id)).slice(0, REGULARS_SHOWN);

    return (
        <div className="roster">
            <p className="sr-only" role="status" aria-live="polite">{announce}</p>

            {/* Search / add */}
            <label className="roster-search">
                <Search size={18} aria-hidden="true" />
                <span className="sr-only">Search players</span>
                <input
                    ref={inputRef}
                    type="search"
                    className="input-field"
                    placeholder={canCreate ? 'Search, or type a new name' : 'Search players'}
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setCreateError(null); }}
                    onKeyDown={onKeyDown}
                    autoComplete="off"
                    enterKeyHint="done"
                />
            </label>

            {query.trim() && (
                <ul className="roster-results" aria-label="Search results">
                    {results.map((p) => {
                        const on = selected.has(p.id);
                        return (
                            <li key={p.id}>
                                <button type="button" className={`roster-result ${on ? 'is-on' : ''}`} onClick={() => (on ? remove(p.id) : pickFromSearch(p.id))} aria-pressed={on}>
                                    <PlayerMark id={p.id} name={playerDisplayName(p)} size={30} />
                                    <span className="roster-result-name">{name(p)}</span>
                                    {on ? <Check size={18} aria-label="Added" /> : <Plus size={18} aria-label="Add" />}
                                </button>
                            </li>
                        );
                    })}
                    {typos.length > 0 && (
                        <li className="roster-hint">
                            Did you mean{' '}
                            {typos.map((p, i) => (
                                <React.Fragment key={p.id}>
                                    {i > 0 && ', '}
                                    <button type="button" className="btn-link" onClick={() => pickFromSearch(p.id)}>{playerDisplayName(p)}</button>
                                </React.Fragment>
                            ))}
                            ?
                        </li>
                    )}
                    {!exact && newName.length >= 2 && (
                        <li>
                            {canCreate ? (
                                <button type="button" className="roster-result roster-create" onClick={create} disabled={creating}>
                                    <span className="roster-create-icon" aria-hidden="true">
                                        {creating ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
                                    </span>
                                    <span className="roster-result-name">
                                        {creating ? 'Adding…' : <>Add new player “<strong>{newName}</strong>”</>}
                                    </span>
                                </button>
                            ) : (
                                results.length === 0 && (
                                    <p className="roster-hint">No one called “{newName}”. New players are added by the admin account.</p>
                                )
                            )}
                        </li>
                    )}
                </ul>
            )}
            {createError && <p className="field-error" role="alert">{createError}</p>}

            {/* Quick add */}
            {lastNew.length > 0 && (
                <button type="button" className="roster-last" onClick={() => add(lastEvent.playerIds)}>
                    <History size={18} aria-hidden="true" />
                    <span>
                        Same as last time
                        <small>{lastEvent.name} · add {lastNew.length} {lastNew.length === 1 ? 'player' : 'players'}</small>
                    </span>
                </button>
            )}

            {shownRegulars.length > 0 && (
                <div className="roster-block">
                    <div className="eyebrow">Regulars · tap to add</div>
                    <div className="chip-grid">
                        {shownRegulars.map((r) => {
                            const p = byId.get(r.id);
                            const on = selected.has(r.id);
                            return (
                                <button key={r.id} type="button" className={`chip ${on ? 'chip-active' : ''}`} onClick={() => toggle(r.id)} aria-pressed={on} disabled={on && locked.has(r.id)}>
                                    {on && <Check size={15} aria-hidden="true" />}
                                    {name(p)}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Chosen */}
            <div className="roster-block">
                <div className="eyebrow">Playing · {value.length}</div>
                {value.length === 0 ? (
                    <p className="roster-empty">Nobody yet. Search above or tap the regulars.</p>
                ) : (
                    <ul className="roster-chosen">
                        {value.map((id) => {
                            const p = byId.get(id);
                            if (!p) return null;
                            const isLocked = locked.has(id);
                            return (
                                <li key={id}>
                                    <PlayerMark id={id} name={playerDisplayName(p)} size={26} />
                                    <span>{name(p)}</span>
                                    {isLocked ? (
                                        <small>in a team</small>
                                    ) : (
                                        <button type="button" onClick={() => remove(id)} aria-label={`Remove ${playerDisplayName(p)}`}>
                                            <X size={15} />
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}
