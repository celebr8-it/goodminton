/**
 * Paste a team list, check it, create the teams.
 * Names are matched to players as you type; anything unclear gets a one-tap
 * choice, and nothing is saved until every name is settled.
 */

import React, { useMemo, useState } from 'react';
import { Check, AlertTriangle, UserPlus, Undo2, Loader2, ClipboardPaste } from 'lucide-react';
import { parseTeamList, resolveTeams, importReady } from '../lib/teamImport';
import { playerDisplayName } from '../lib/names';
import { tidyName } from '../lib/playerSearch';

const EXAMPLE = 'Ravi\nSahith\n\nAnand\nMaya';

/**
 * @param {Array} players - Everyone
 * @param {Array} existingTeams - Teams already in the tournament (with team_members)
 * @param {boolean} canCreate - May add new players
 * @param {Function} onCreatePlayer - async (name) => player
 * @param {Function} onSubmit - async ({ pairs, names, replace }) => void
 * @param {Function} submitLabel - (teamCount) => string
 * @param {boolean} busy - Parent is saving
 * @param {boolean} disabled - Parent isn't ready (e.g. no tournament name)
 */
export default function TeamImport({
    players,
    existingTeams = [],
    canCreate = false,
    onCreatePlayer,
    onSubmit,
    submitLabel = (n) => `Create ${n} ${n === 1 ? 'team' : 'teams'}`,
    busy = false,
    disabled = false
}) {
    const [text, setText] = useState('');
    const [picks, setPicks] = useState({});
    const [replace, setReplace] = useState(false);
    const [working, setWorking] = useState(false);
    const [error, setError] = useState(null);

    const parsed = useMemo(() => parseTeamList(text), [text]);
    const resolved = useMemo(() => resolveTeams(parsed.teams, players, picks), [parsed.teams, players, picks]);

    // Players already in a team that stays
    const taken = useMemo(() => {
        const map = new Map();
        if (!replace) existingTeams.forEach((t) => t.team_members?.forEach((tm) => map.set(tm.player_id, t.name)));
        return map;
    }, [existingTeams, replace]);

    const clash = (m) => (m.player && taken.has(m.player.id) ? taken.get(m.player.id) : null);
    const ready = importReady(resolved) && parsed.problems.length === 0 && !resolved.some((t) => t.members.some(clash));
    const needsNew = resolved.flatMap((t) => t.members).filter((m) => m.status === 'new');
    const pick = (key, choice) => setPicks((prev) => ({ ...prev, [key]: choice }));
    const unpick = (key) => setPicks((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
    });

    const submit = async () => {
        if (!ready || working || busy) return;
        setWorking(true);
        setError(null);
        try {
            // Create new players once each, then build the pairs
            const created = new Map();
            for (const m of needsNew) {
                if (created.has(m.key)) continue;
                created.set(m.key, await onCreatePlayer(tidyName(m.typed)));
            }
            const pairs = resolved.map((t) => t.members.map((m) => m.player || created.get(m.key)));
            const names = resolved.map((t) => t.name || '');
            await onSubmit({ pairs, names, replace });
            setText('');
            setPicks({});
        } catch (err) {
            setError(err.message || 'Couldn’t create the teams');
            // Players made before the failure are real now: match them next time
            setPicks({});
        } finally {
            setWorking(false);
        }
    };

    const renderMember = (m) => {
        const inTeam = clash(m);
        if (m.status === 'found' && !inTeam) {
            return (
                <span className="imp-name is-found">
                    <Check size={14} aria-hidden="true" />
                    {playerDisplayName(m.player)}
                    {picks[m.key] && (
                        <button type="button" className="imp-undo" onClick={() => unpick(m.key)} aria-label={`Change ${m.typed}`}>
                            <Undo2 size={13} />
                        </button>
                    )}
                </span>
            );
        }
        if (inTeam) {
            return <span className="imp-name is-bad">{playerDisplayName(m.player)} · already in {inTeam}</span>;
        }
        if (m.status === 'new') {
            return (
                <span className="imp-name is-new">
                    <UserPlus size={14} aria-hidden="true" />
                    {tidyName(m.typed)} · new player
                    <button type="button" className="imp-undo" onClick={() => unpick(m.key)} aria-label={`Don't add ${m.typed}`}>
                        <Undo2 size={13} />
                    </button>
                </span>
            );
        }
        if (m.status === 'duplicate') {
            return <span className="imp-name is-bad">{m.typed} · listed twice</span>;
        }
        // ambiguous or not found: offer choices
        return (
            <span className="imp-choose">
                <span className="imp-name is-ask">
                    {m.typed}
                    <small>{m.partial ? 'is this them?' : m.status === 'ambiguous' ? 'which one?' : 'not found'}</small>
                </span>
                <span className="imp-options">
                    {m.candidates.map((p) => (
                        <button key={p.id} type="button" className="imp-option" onClick={() => pick(m.key, p.id)}>
                            {m.status === 'none' || m.partial ? `${playerDisplayName(p)}?` : playerDisplayName(p)}
                        </button>
                    ))}
                    {(m.status === 'none' || m.partial) && canCreate && (
                        <button type="button" className="imp-option is-create" onClick={() => pick(m.key, 'new')}>
                            <UserPlus size={13} aria-hidden="true" /> Add “{tidyName(m.typed)}”
                        </button>
                    )}
                </span>
            </span>
        );
    };

    const count = resolved.length;
    const waiting = resolved.flatMap((t) => t.members).filter((m) => m.status === 'ambiguous' || m.status === 'none').length;

    return (
        <div className="imp">
            <label className="imp-label" htmlFor="team-paste">
                Paste the team list
                <span>One name per line, every two names make a team. Blank lines between pairs are fine, so is “Ravi &amp; Sahith” on one line.</span>
            </label>
            <textarea
                id="team-paste"
                className="input-field imp-text"
                rows={8}
                placeholder={EXAMPLE}
                value={text}
                onChange={(e) => { setText(e.target.value); setError(null); }}
                spellCheck={false}
                autoCapitalize="words"
            />
            {!text && navigator.clipboard?.readText && (
                <button
                    type="button"
                    className="btn-link imp-paste"
                    onClick={async () => {
                        try {
                            setText(await navigator.clipboard.readText());
                        } catch {
                            // Permission refused: the field still takes a normal paste
                        }
                    }}
                >
                    <ClipboardPaste size={15} aria-hidden="true" /> Paste from clipboard
                </button>
            )}

            {count > 0 && (
                <div className="imp-preview">
                    <div className="eyebrow" role="status">
                        {count} {count === 1 ? 'team' : 'teams'}
                        {waiting > 0 && ` · ${waiting} ${waiting === 1 ? 'name needs' : 'names need'} a choice`}
                    </div>
                    <ol className="imp-teams">
                        {resolved.map((t, i) => (
                            <li key={`${t.line}-${i}`}>
                                <span className="imp-num">{i + 1}</span>
                                <div className="imp-pair">
                                    {t.name && <div className="imp-team-name">{t.name}</div>}
                                    {renderMember(t.members[0])}
                                    <span className="imp-amp" aria-hidden="true">&amp;</span>
                                    {renderMember(t.members[1])}
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            {parsed.problems.length > 0 && (
                <div className="notice notice-warning imp-problems">
                    <AlertTriangle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
                    <span>
                        {parsed.problems.map((p) => (
                            <span key={`${p.line}-${p.message}`} style={{ display: 'block' }}>
                                Line {p.line}: {p.message}
                            </span>
                        ))}
                    </span>
                </div>
            )}

            {!canCreate && resolved.some((t) => t.members.some((m) => m.status === 'none')) && (
                <p className="roster-hint">Names that aren’t found need the admin account to add them as players first.</p>
            )}

            {existingTeams.length > 0 && count > 0 && (
                <label className="imp-replace">
                    <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
                    Replace the {existingTeams.length} existing {existingTeams.length === 1 ? 'team' : 'teams'}
                </label>
            )}

            {error && <div className="notice notice-error" role="alert"><span>{error}</span></div>}

            <button type="button" className="btn-primary btn-block btn-lg" disabled={!ready || working || busy || disabled} onClick={submit}>
                {working || busy ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                {working || busy ? 'Creating…' : count ? submitLabel(count) : 'Paste a list to start'}
            </button>
        </div>
    );
}
