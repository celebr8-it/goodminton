import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import Modal from './Modal';
import PlayerMark from './ui/PlayerMark';

import { formatRecord } from '../lib/record';
/**
 * A slot that shows the chosen player, and opens a searchable list to pick
 * one. `exclude` greys out a player who cannot be chosen (the other slot).
 */
export default function PlayerPicker({ players, value, onChange, exclude, label, placeholder = 'Pick a player' }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const chosen = players.find((p) => p.id === value) || null;

    const list = useMemo(() => {
        const q = query.trim().toLowerCase();
        return [...players]
            .sort((a, b) => b.matches - a.matches || a.name.localeCompare(b.name))
            .filter((p) => !q || p.name.toLowerCase().includes(q));
    }, [players, query]);

    const close = () => {
        setOpen(false);
        setQuery('');
    };

    return (
        <>
            <button
                type="button"
                className={`picker-btn ${chosen ? 'is-set' : ''}`}
                onClick={() => setOpen(true)}
                aria-label={chosen ? `${label}: ${chosen.name}. Change` : `${label}: ${placeholder}`}
            >
                {chosen ? (
                    <PlayerMark id={chosen.id} name={chosen.name} size={40} />
                ) : (
                    <span className="player-mark" style={{ width: 40, height: 40, '--pc': 'var(--ink-3)', borderStyle: 'dashed' }} aria-hidden="true">
                        ?
                    </span>
                )}
                <span className="picker-btn-text">
                    <span className="picker-btn-name">{chosen ? chosen.name : placeholder}</span>
                    <span className="picker-btn-sub">{chosen ? `${formatRecord(chosen.wins, chosen.losses)} this year` : label}</span>
                </span>
            </button>

            <Modal isOpen={open} onClose={close} title={label} size="sm">
                <label className="search-field" style={{ maxWidth: 'none' }}>
                    <Search size={17} aria-hidden="true" />
                    <span className="sr-only">Search players</span>
                    <input className="input-field" placeholder="Search players" value={query} onChange={(e) => setQuery(e.target.value)} />
                </label>
                <ul className="picker-list">
                    {list.map((p) => (
                        <li key={p.id}>
                            <button
                                type="button"
                                className="picker-option"
                                disabled={p.id === exclude}
                                onClick={() => {
                                    onChange(p.id);
                                    close();
                                }}
                            >
                                <PlayerMark id={p.id} name={p.name} size={34} />
                                <span className="picker-option-name">{p.name}</span>
                                <small>{p.matches} matches</small>
                            </button>
                        </li>
                    ))}
                    {list.length === 0 && <li style={{ padding: 16, color: 'var(--ink-3)' }}>Nobody by that name.</li>}
                </ul>
            </Modal>
        </>
    );
}
