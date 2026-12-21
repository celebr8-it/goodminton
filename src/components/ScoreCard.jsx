/**
 * A match card you can score in place: the team lines get score boxes, the
 * footer a save button. Typing the losing score fills in the winner's
 * (15-point set: type 9, get 15), so most results are two keystrokes and a
 * tap. Saved matches show as a normal card; tap to edit.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Trophy, Save, AlertCircle, AlertTriangle, Maximize2, X } from 'lucide-react';
import MatchCard from './MatchCard';
import { firstName, teamPlayers } from '../lib/names';
import { TournamentService } from '../services/TournamentService';
import {
    buildEntry,
    draftFromMatch,
    cleanScore,
    setField,
    autofillOpponent,
    sameAsSaved,
    emptySets,
    scoringFor
} from '../lib/scoreEntry';
import { resolveFormat } from '../lib/scoringFormat';

const setsKey = (match) =>
    `${match.winner_team_id || ''}|${(match.match_sets || []).map((s) => `${s.set_number}:${s.score_team_a}-${s.score_team_b}`).sort().join(',')}`;

/**
 * @param {Object} match - Match with match_sets
 * @param {Object} tournament - Scoring config
 * @param {Map} teamsById
 * @param {string} label - Header label
 * @param {Map} seeds - Playoff seeds
 * @param {boolean} highlight - Next match
 * @param {boolean} canEdit - Organiser: show score boxes
 * @param {Function} onSaved - ({ match, sets, winner }) => Promise, refresh after saving
 * @param {Function} onOpen - Open the full match page
 */
export default function ScoreCard({ match, tournament, teamsById, label, seeds, highlight = false, canEdit = false, onSaved, onOpen }) {
    const decided = !!match.winner_team_id;
    const format = useMemo(() => resolveFormat(tournament), [tournament]);
    const [editing, setEditing] = useState(!decided);
    const [draft, setDraft] = useState(() => draftFromMatch(match, format.maxSets));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [confirmClear, setConfirmClear] = useState(false);
    const refs = useRef({});
    const saveRef = useRef(null);

    // A saved result (here or on another phone) resets the boxes
    const savedKey = setsKey(match);
    useEffect(() => {
        setDraft(draftFromMatch(match, format.maxSets));
        setEditing(!match.winner_team_id);
        setConfirmClear(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedKey, format.maxSets]);

    // Playoffs get flexible rules (scores past the target are fine)
    const rules = useMemo(() => scoringFor(tournament, match), [tournament, match]);
    const entry = useMemo(() => buildEntry(draft, rules), [draft, rules]);

    if (!canEdit || !editing) {
        return (
            <MatchCard
                match={match}
                teamsById={teamsById}
                seeds={seeds}
                label={canEdit && decided ? `${label} · tap to edit` : label}
                highlight={highlight}
                onClick={canEdit ? () => setEditing(true) : onOpen}
            />
        );
    }

    const teamA = teamsById.get(match.team_a_id) || match.team_a;
    const teamB = teamsById.get(match.team_b_id) || match.team_b;
    const name = (side) => (side === 'a' ? teamA?.name : teamB?.name) || 'Team';

    const focus = (setIndex, side) => {
        requestAnimationFrame(() => {
            const el = side === 'save' ? saveRef.current : refs.current[`${setIndex}${side}`];
            if (el) {
                // Keep the next box clear of the phone tab bar (scroll-margin in manage.css)
                el.focus({ preventScroll: true });
                el.scrollIntoView({ block: 'nearest' });
                if (el.select) el.select();
            }
        });
    };

    /** Leave a box: fill the opponent if the score can only be the loser's, then move on */
    const leave = (setIndex, side, value, current = draft) => {
        const typed = setField(current, setIndex, side, value);
        const next = autofillOpponent(typed, setIndex, side, value, rules);
        const filledOther = next !== typed;
        setDraft(next);

        const after = buildEntry(next, rules);
        if (after.winner && !after.blocking) return focus(null, 'save');
        if (side === 'a' && !filledOther) return focus(setIndex, 'b');
        if (after.rows.length > setIndex + 1) return focus(setIndex + 1, 'a');
        return focus(null, 'save');
    };

    const change = (setIndex, side, raw) => {
        const value = cleanScore(raw);
        setError(null);
        setConfirmClear(false);
        const next = setField(draft, setIndex, side, value);
        if (value.length === 2) leave(setIndex, side, value, draft);
        else setDraft(next);
    };

    const save = async (sets = entry.sets) => {
        if (saving) return;
        if (decided && sameAsSaved(sets, match)) {
            setEditing(false);
            return;
        }
        setSaving(true);
        setError(null);
        try {
            await TournamentService.saveMatchScore({ match, config: tournament, sets });
            await onSaved?.({ match, sets, winner: buildEntry(sets.map((s) => ({ a: String(s.a), b: String(s.b) })), rules).winner });
        } catch (err) {
            setError(err.message || 'Couldn’t save. Check the connection and try again.');
        } finally {
            setSaving(false);
        }
    };

    const clear = () => {
        if (!confirmClear) {
            setConfirmClear(true);
            return;
        }
        setDraft(emptySets(format.maxSets));
        save([]);
    };

    const cancel = () => {
        setDraft(draftFromMatch(match, format.maxSets));
        setError(null);
        setEditing(false);
    };

    const message = entry.rows.find((r) => r.filled && r.validation.errors.length)?.validation.errors[0];
    const warning = !message && entry.rows.find((r) => r.filled && r.validation.warnings.length)?.validation.warnings[0];
    const hasSaved = (match.match_sets || []).length > 0;
    const canSave = entry.sets.length > 0 && !entry.blocking;

    const saveText = () => {
        if (saving) return 'Saving…';
        if (!entry.sets.length) return 'Enter the score';
        if (entry.blocking) return 'Fix the score';
        if (entry.winner) {
            const sets = format.maxSets > 1 ? ` ${Math.max(entry.winsA, entry.winsB)}–${Math.min(entry.winsA, entry.winsB)}` : '';
            return `Save · ${name(entry.winner)} win${sets}`;
        }
        return 'Save progress';
    };

    const line = (side) => {
        const team = side === 'a' ? teamA : teamB;
        const teamId = side === 'a' ? match.team_a_id : match.team_b_id;
        const players = teamPlayers(team).map(firstName).join(' & ');
        const seed = seeds?.get(teamId);
        return (
            <div className={`sc-line ${entry.winner === side && !entry.blocking ? 'is-winner' : ''}`}>
                <div className="sc-team">
                    {seed && <span className="seed">{seed}</span>}
                    <div className="match-team-text">
                        <div className="match-team-name">{team?.name || 'TBD'}</div>
                        {players && players !== team?.name && <div className="match-team-players">{players}</div>}
                    </div>
                </div>
                <div className="sc-boxes">
                    {entry.rows.map((row) => {
                        const raw = draft[row.index] || { a: '', b: '' };
                        const mine = side === 'a' ? row.a : row.b;
                        const theirs = side === 'a' ? row.b : row.a;
                        const won = row.filled && row.validation.isValid && mine > theirs;
                        const last = row.index + 1 >= format.maxSets;
                        return (
                            <input
                                key={row.index}
                                ref={(el) => { refs.current[`${row.index}${side}`] = el; }}
                                className={`sc-box ${won ? 'is-win' : ''}`}
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                enterKeyHint={side === 'b' && last ? 'done' : 'next'}
                                autoComplete="off"
                                placeholder="–"
                                aria-label={`${team?.name || 'Team'}${format.maxSets > 1 ? `, set ${row.index + 1}` : ''}`}
                                value={raw[side]}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => change(row.index, side, e.target.value)}
                                // tapping or tabbing away fills the winner too, like Enter does
                                onBlur={(e) => {
                                    const value = e.currentTarget.value;
                                    if (value) setDraft((d) => autofillOpponent(d, row.index, side, value, rules));
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        if (e.currentTarget.value) leave(row.index, side, e.currentTarget.value);
                                        else if (canSave) save();
                                    }
                                }}
                                disabled={saving}
                            />
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className={`match-card score-card ${highlight ? 'match-card-next' : ''}`}>
            <div className="match-card-head">
                <span className="eyebrow">{label}</span>
                {onOpen && (
                    <button type="button" className="sc-open" onClick={onOpen} aria-label={`Open ${name('a')} vs ${name('b')}`}>
                        <Maximize2 size={15} />
                    </button>
                )}
            </div>
            <div className="match-card-body">
                {format.maxSets > 1 && (
                    <div className="sc-sets" aria-hidden="true">
                        {entry.rows.map((row) => <span key={row.index}>Set {row.index + 1}</span>)}
                    </div>
                )}
                {line('a')}
                {line('b')}
            </div>
            <div className="match-card-foot sc-foot">
                {message && (
                    <p className="sc-msg is-error" role="alert"><AlertCircle size={15} aria-hidden="true" /> {message}</p>
                )}
                {warning && (
                    <p className="sc-msg is-warn"><AlertTriangle size={15} aria-hidden="true" /> {warning}</p>
                )}
                {error && (
                    <p className="sc-msg is-error" role="alert"><AlertCircle size={15} aria-hidden="true" /> {error}</p>
                )}
                <div className="sc-actions">
                    <button
                        ref={saveRef}
                        type="button"
                        className={`${entry.winner && canSave ? 'btn-success' : 'btn-primary'} sc-save`}
                        onClick={() => save()}
                        disabled={!canSave || saving}
                    >
                        {saving ? <Loader2 size={16} className="animate-spin" /> : entry.winner ? <Trophy size={16} /> : <Save size={16} />}
                        <span className="sc-save-text">{saveText()}</span>
                    </button>
                    {decided && (
                        <button type="button" className="btn-link sc-link" onClick={cancel} disabled={saving}>
                            <X size={14} aria-hidden="true" /> Cancel
                        </button>
                    )}
                    {hasSaved && (
                        <button type="button" className={`btn-link sc-link sc-clear ${confirmClear ? 'is-armed' : ''}`} onClick={clear} disabled={saving}>
                            {confirmClear ? 'Tap again to clear' : 'Clear'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
