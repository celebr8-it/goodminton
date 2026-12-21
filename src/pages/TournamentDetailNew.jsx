/**
 * Tournament Detail Page
 * Mobile-first tournament hub: what to play next, the league table,
 * the playoff bracket and team setup.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useTournament } from '../hooks/useTournament';
import { TournamentService } from '../services/TournamentService';
import {
    ArrowLeft,
    Trophy,
    Users,
    Play,
    Shuffle,
    Loader2,
    Plus,
    Trash2,
    CheckCircle,
    AlertTriangle,
    ListOrdered,
    Swords,
    GitBranch,
    Lock,
    Medal,
    Search,
    UserPlus,
    ClipboardList,
    MoreHorizontal
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { UserService } from '../services/UserService';
import { RosterService } from '../services/RosterService';
import RosterPicker from '../components/RosterPicker';
import TeamImport from '../components/TeamImport';
import ScoreCard from '../components/ScoreCard';
import { rankRegulars, lastEventWithPlayers } from '../lib/roster';
import { DEFAULT_PAIRING, describePairing, detectPairing, pairingModesFor } from '../lib/playoffPairing';
import { autofillHint } from '../lib/scoreEntry';
import Modal, { ModalFooter } from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import TeamBuilder from '../components/TeamBuilder';
import { UmpireCircle } from '../components/ui/Marks';
import { TOURNAMENT_STATUS } from '../lib/constants';
import { formatShortLabel } from '../lib/scoringFormat';
import { autoTeamName, firstName, playerDisplayName, teamPlayers } from '../lib/names';
import { matchesFilters } from '../lib/matchFilters';

const ROUND_PLURAL = { 2: 'Final', 4: 'Semi-finals', 8: 'Quarter-finals' };
const ROUND_SHORT = { 2: 'F', 4: 'SF', 8: 'QF' };
const PLAYOFF_CHOICE_LABEL = { 2: 'Final', 4: 'Semis', 8: 'Quarters', 16: 'Last 16' };

const TournamentDetailPage = () => {
    const { tournamentId } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const filters = {
        query: searchParams.get('q') || '',
        teamId: searchParams.get('team') || '',
        status: ['pending', 'played'].includes(searchParams.get('status')) ? searchParams.get('status') : ''
    };
    const updateFilter = (key, value) => setSearchParams(previous => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        // Keep the matches tab open when returning from score entry, including playoffs.
        next.set('tab', 'matches');
        return next;
    }, { replace: true, preventScrollReset: true });
    const clearFilters = () => setSearchParams(previous => {
        const next = new URLSearchParams(previous);
        ['q', 'team', 'status'].forEach(key => next.delete(key));
        next.set('tab', 'matches');
        return next;
    }, { replace: true, preventScrollReset: true });

    const {
        tournament,
        teams,
        matches,
        standings,
        phase,
        loading,
        actionLoading,
        startTournament,
        completeTournament,
        startPlayoffs,
        refetch
    } = useTournament(tournamentId);

    const [tab, setTab] = useState(null);
    const [members, setMembers] = useState([]);
    const [showAddTeamModal, setShowAddTeamModal] = useState(false);
    const [newTeamName, setNewTeamName] = useState('');
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [creatingTeam, setCreatingTeam] = useState(false);
    const [lastCreatedTeam, setLastCreatedTeam] = useState(null);
    const [generating, setGenerating] = useState(false);
    // null = auto: open while there are no teams yet
    const [showBuilder, setShowBuilder] = useState(null);
    const [showFinishModal, setShowFinishModal] = useState(false);
    const [showDeleteTournamentModal, setShowDeleteTournamentModal] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [showAddMatchModal, setShowAddMatchModal] = useState(false);
    const [selectedTeamA, setSelectedTeamA] = useState('');
    const [selectedTeamB, setSelectedTeamB] = useState('');
    const [creatingMatch, setCreatingMatch] = useState(false);
    const [showPlayoffModal, setShowPlayoffModal] = useState(false);
    const [playoffSize, setPlayoffSize] = useState(null);
    const [playoffMode, setPlayoffMode] = useState(DEFAULT_PAIRING);
    // true = redo the pairings of a started bracket that has no scores yet
    const [repairing, setRepairing] = useState(false);
    const [actionError, setActionError] = useState(null);

    const { user } = useAuth();
    const isAdmin = UserService.isAdmin(user);
    const canManage = TournamentService.canManage(tournament, user);
    // Live tournaments: any signed-in player can score; finished ones: organiser only
    const canScore = TournamentService.canScore(tournament, user);
    const groupId = tournament?.group_id;
    const ownerId = tournament?.group?.owner_id;

    // The roster: who is playing in this tournament
    const loadRoster = useCallback(async () => {
        if (!groupId) return;
        try {
            setMembers(await RosterService.getRoster(groupId));
        } catch (err) {
            console.error('Error loading roster:', err);
        }
    }, [groupId]);
    useEffect(() => { loadRoster(); }, [loadRoster]);

    // Everyone + recent events, only once the organiser opens a picker
    const [allPlayers, setAllPlayers] = useState(null);
    const [recentEvents, setRecentEvents] = useState([]);
    const [showPlayersModal, setShowPlayersModal] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [savedNote, setSavedNote] = useState('');
    const loadPickerData = useCallback(async () => {
        if (allPlayers) return;
        try {
            const [players, events] = await Promise.all([RosterService.getPlayers(), RosterService.getRecentEvents(12)]);
            setAllPlayers(players);
            setRecentEvents(events.filter((e) => e.id !== tournamentId));
        } catch (err) {
            setActionError(err.message);
        }
    }, [allPlayers, tournamentId]);

    const teamsById = useMemo(() => new Map(teams.map(t => [t.id, t])), [teams]);
    // Who is playing: the roster plus anyone already in a team. Older events
    // list the organiser as admin only, even when they play.
    const inTeamIds = useMemo(
        () => new Set(teams.flatMap(t => t.team_members?.map(tm => tm.player_id) || [])),
        [teams]
    );
    const playing = useMemo(() => {
        const list = [...members];
        const seen = new Set(list.map(m => m.id));
        for (const t of teams) {
            for (const tm of t.team_members || []) {
                if (tm.players && !seen.has(tm.player_id)) {
                    seen.add(tm.player_id);
                    list.push(tm.players);
                }
            }
        }
        return list;
    }, [members, teams]);

    if (loading) {
        return <LoadingSpinner />;
    }

    if (!tournament) {
        return (
            <EmptyState
                icon={Trophy}
                title="Tournament not found"
                description="This tournament doesn't exist"
                action={{ label: 'Go Back', onClick: () => navigate(-1) }}
            />
        );
    }

    const isDraft = tournament.status === TOURNAMENT_STATUS.DRAFT;
    const builderOpen = (showBuilder ?? teams.length === 0) && playing.length >= 2;
    const isActive = tournament.status === TOURNAMENT_STATUS.ACTIVE;
    const isCompleted = tournament.status === TOURNAMENT_STATUS.COMPLETED;

    const playoffOptions = TournamentService.getPlayoffOptions(teams.length);
    const defaultPlayoffSize = TournamentService.getDefaultPlayoffSize(teams.length);
    const canStartPlayoffs = isActive && !phase.hasPlayoffs && phase.leagueComplete && playoffOptions.length > 0;

    const pendingMatches = [
        ...phase.playoffMatches.filter(m => !m.winner_team_id).sort((a, b) => b.round_size - a.round_size || a.bracket_slot - b.bracket_slot),
        ...phase.leagueMatches.filter(m => !m.winner_team_id)
    ];
    const playedMatches = matches
        .filter(m => m.winner_team_id)
        .sort((a, b) => new Date(b.end_time || b.created_at) - new Date(a.end_time || a.created_at));
    const nextUp = pendingMatches[0];

    const leagueNumber = new Map(phase.leagueMatches.map((m, i) => [m.id, i + 1]));
    const matchLabel = (m) => m.stage === 'playoff'
        ? `${TournamentService.getRoundLabel(m.round_size)}${m.round_size > 2 ? ` ${m.bracket_slot + 1}` : ''}`
        : `League · Match ${leagueNumber.get(m.id)}`;
    const filterMatch = (match) => matchesFilters(match, filters, teamsById, matchLabel(match));
    const visiblePending = pendingMatches.filter(filterMatch);
    const visiblePlayed = playedMatches.filter(filterMatch);
    const visibleCount = visiblePending.length + visiblePlayed.length;
    const hasFilters = !!(filters.query || filters.teamId || filters.status);

    const championTeam = phase.championTeamId
        ? teamsById.get(phase.championTeamId)
        : isCompleted ? standings[0]?.team : null;
    const final = phase.playoffMatches.find(m => m.round_size === 2);
    const runnerUpTeam = final?.winner_team_id
        ? teamsById.get(final.winner_team_id === final.team_a_id ? final.team_b_id : final.team_a_id)
        : isCompleted && !phase.hasPlayoffs ? standings[1]?.team : null;

    const tabs = [
        !isDraft && { id: 'matches', label: 'Matches', icon: Swords, count: pendingMatches.length || null },
        !isDraft && { id: 'table', label: 'Table', icon: ListOrdered },
        phase.hasPlayoffs && { id: 'playoffs', label: 'Playoffs', icon: GitBranch },
        { id: 'teams', label: 'Teams', icon: Users, count: teams.length }
    ].filter(Boolean);
    const defaultTab = isDraft ? 'teams' : phase.hasPlayoffs ? 'playoffs' : 'matches';
    const requestedTab = tab ?? searchParams.get('tab');
    const activeTab = tabs.some(t => t.id === requestedTab) ? requestedTab : defaultTab;

    // ---------- actions ----------

    const runWithError = async (fn) => {
        setActionError(null);
        try {
            await fn();
        } catch (err) {
            setActionError(err.message);
        }
    };

    const handleCreatePairs = (pairs, options) => runWithError(async () => {
        setGenerating(true);
        try {
            await TournamentService.createTeamsFromPairs(tournamentId, pairs, options);
            await refetch();
            setShowBuilder(false);
        } finally {
            setGenerating(false);
        }
    });

    const openAddTeam = () => {
        setNewTeamName('');
        setSelectedMembers([]);
        setLastCreatedTeam(null);
        setShowAddTeamModal(true);
    };

    const handleCreateTeam = async (e) => {
        e.preventDefault();
        if (selectedMembers.length === 0) return;

        const players = selectedMembers.map(id => playing.find(m => m.id === id));
        const name = newTeamName.trim() || autoTeamName(players);

        setCreatingTeam(true);
        try {
            const team = await TournamentService.createTeam(tournamentId, name);
            for (const playerId of selectedMembers) {
                await TournamentService.addTeamMember(team.id, playerId);
            }
            // Keep the sheet open so the next pair can be added straight away
            setLastCreatedTeam(name);
            setNewTeamName('');
            setSelectedMembers([]);
            await refetch();
        } catch (err) {
            console.error('Error creating team:', err);
            alert(err.message || 'Failed to create team');
        } finally {
            setCreatingTeam(false);
        }
    };

    const deleteTeam = async (teamId) => {
        if (!confirm('Delete this team?')) return;
        runWithError(async () => {
            await TournamentService.deleteTeam(teamId);
            await refetch();
        });
    };

    const handleStartTournament = () => runWithError(async () => {
        await startTournament();
        setTab('matches');
    });

    const handleFinishLeague = () => runWithError(async () => {
        await completeTournament();
        setShowFinishModal(false);
    });

    const openStartPlayoffs = () => {
        setPlayoffSize(defaultPlayoffSize);
        setPlayoffMode(DEFAULT_PAIRING);
        setRepairing(false);
        setShowPlayoffModal(true);
    };

    /** Reopen the playoff setup on a started bracket, with its current pairing */
    const openChangePairings = () => {
        const size = Math.max(...phase.playoffMatches.map(m => m.round_size));
        const bySlot = phase.playoffMatches
            .filter(m => m.round_size === size)
            .sort((x, y) => x.bracket_slot - y.bracket_slot)
            .map(m => [phase.seeds.get(m.team_a_id), phase.seeds.get(m.team_b_id)]);
        setPlayoffSize(size);
        setPlayoffMode(detectPairing(size, bySlot) || DEFAULT_PAIRING);
        setRepairing(true);
        setShowPlayoffModal(true);
    };

    const handleStartPlayoffs = () => runWithError(async () => {
        await startPlayoffs(playoffSize, playoffMode, { replace: repairing });
        setShowPlayoffModal(false);
        setTab('playoffs');
    });

    const handleDeleteTournament = async () => {
        setDeleting(true);
        setActionError(null);
        try {
            await TournamentService.deleteTournament(tournamentId);
            setShowDeleteTournamentModal(false);
            navigate('/tournaments', { replace: true });
        } catch (err) {
            setShowDeleteTournamentModal(false);
            setActionError(err.message);
            setDeleting(false);
        }
    };

    // ---------- roster ----------

    const openPlayers = () => {
        loadPickerData();
        setShowPlayersModal(true);
    };

    const openImport = () => {
        loadPickerData();
        setShowImportModal(true);
    };

    const createPlayer = async (name) => {
        const player = await RosterService.createPlayer(name);
        setAllPlayers((prev) => [...(prev || []), player]);
        return player;
    };

    /** RosterPicker gives the whole list; save only the difference */
    const changeRoster = (ids) => runWithError(async () => {
        const before = new Set(playing.map((m) => m.id));
        const after = new Set(ids);
        const added = ids.filter((id) => !before.has(id));
        const removed = [...before].filter((id) => !after.has(id));
        const byId = new Map((allPlayers || []).map((p) => [p.id, p]));
        // Show it straight away, then save
        setMembers(ids.map((id) => byId.get(id) || playing.find((m) => m.id === id)).filter(Boolean));
        try {
            if (added.length) await RosterService.addToRoster(groupId, added, ownerId);
            for (const id of removed) await RosterService.removeFromRoster(groupId, id, ownerId);
        } finally {
            await loadRoster();
        }
    });

    const handleImport = async ({ pairs, names, replace }) => {
        await RosterService.addToRoster(groupId, pairs.flat().map((p) => p.id), ownerId);
        await TournamentService.createTeamsFromPairs(tournamentId, pairs, { replace, names });
        await Promise.all([refetch(), loadRoster()]);
        setShowImportModal(false);
        setShowBuilder(false);
    };

    // ---------- scores ----------

    const handleScoreSaved = async ({ match, sets, winner }) => {
        await refetch();
        const a = teamsById.get(match.team_a_id)?.name || 'Team A';
        const b = teamsById.get(match.team_b_id)?.name || 'Team B';
        if (!sets.length) setSavedNote(`Cleared ${a} vs ${b}`);
        else if (!winner) setSavedNote(`Saved progress: ${a} vs ${b}`);
        else {
            const [w, l] = winner === 'a' ? [a, b] : [b, a];
            const score = sets.map((x) => (winner === 'a' ? `${x.a}–${x.b}` : `${x.b}–${x.a}`)).join(', ');
            setSavedNote(`Saved: ${w} beat ${l} ${score}`);
        }
    };

    const handleCreateCustomMatch = async () => {
        if (!selectedTeamA || !selectedTeamB || selectedTeamA === selectedTeamB) return;
        setCreatingMatch(true);
        try {
            await TournamentService.createCustomMatch(tournamentId, selectedTeamA, selectedTeamB);
            setShowAddMatchModal(false);
            setSelectedTeamA('');
            setSelectedTeamB('');
            await refetch();
        } catch (err) {
            alert(err.message);
        } finally {
            setCreatingMatch(false);
        }
    };

    const toggleMemberSelection = (playerId) => {
        setSelectedMembers(prev =>
            prev.includes(playerId)
                ? prev.filter(id => id !== playerId)
                : prev.length >= 2 ? prev : [...prev, playerId]
        );
    };

    const openMatch = (m) => {
        const returnParams = new URLSearchParams(searchParams);
        returnParams.set('tab', activeTab);
        navigate(`/matches/${m.id}`, {
            state: { returnTo: `/tournaments/${tournamentId}?${returnParams}` }
        });
    };

    // ---------- render helpers ----------

    const renderPhaseCard = () => {
        if (isDraft) {
            const matchCount = teams.length * (teams.length - 1) / 2;
            return (
                <div className="card section-gap" style={{ padding: '16px' }}>
                    {!canManage ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center' }}>
                            Teams are still being set up. Matches appear once the league starts.
                        </p>
                    ) : teams.length < 2 ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center' }}>
                            Add at least 2 teams below to start the league.
                        </p>
                    ) : (
                        <button
                            onClick={handleStartTournament}
                            disabled={actionLoading}
                            className="btn-primary btn-lg btn-block"
                        >
                            {actionLoading ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
                            Start league · {teams.length} teams, {matchCount} matches
                        </button>
                    )}
                </div>
            );
        }

        if (isCompleted && championTeam) {
            return (
                <div className="card section-gap champion-card">
                    <div className="eyebrow">Champions</div>
                    <div className="champion-name">
                        <UmpireCircle delay={0.25}>{championTeam.name}</UmpireCircle>
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        {teamPlayers(championTeam).map(playerDisplayName).join(' & ')}
                    </div>
                    {runnerUpTeam && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '12px', fontSize: '13px', color: 'var(--text-muted)' }}>
                            <Medal size={14} /> Runner-up: <strong style={{ color: 'var(--text-primary)' }}>{runnerUpTeam.name}</strong>
                        </div>
                    )}
                </div>
            );
        }

        if (!isActive || phase.hasPlayoffs) return null;

        if (canStartPlayoffs && canManage) {
            return (
                <div className="card section-gap" style={{ padding: '16px' }}>
                    <div className="notice notice-success" style={{ marginBottom: '12px' }}>
                        <CheckCircle size={18} style={{ flexShrink: 0 }} />
                        <span>League complete! Top teams can now go into the playoffs.</span>
                    </div>
                    <button
                        onClick={openStartPlayoffs}
                        className="btn-primary btn-lg btn-block"
                    >
                        <GitBranch size={18} />
                        Start playoffs
                    </button>
                    <div style={{ textAlign: 'center', marginTop: '6px' }}>
                        <button className="btn-link" onClick={() => setShowFinishModal(true)}>
                            Finish without playoffs
                        </button>
                    </div>
                </div>
            );
        }

        return (
            <p className="phase-hint">
                <Lock size={14} aria-hidden="true" />
                {canStartPlayoffs
                    ? 'League done · waiting for the organiser to start playoffs'
                    : `Playoffs unlock after ${phase.leaguePending} more league ${phase.leaguePending === 1 ? 'match' : 'matches'}`}
            </p>
        );
    };

    const renderMatchesTab = () => (
        <div className="list-gap" style={{ gap: '20px' }}>
            <p className="sr-only" role="status" aria-live="polite">{savedNote}</p>
            {canScore && pendingMatches.length > 0 && (
                <p className="score-tip">
                    Score right here. {autofillHint(tournament)} Saved matches move down to Played; tap one to fix it.
                </p>
            )}
            {savedNote && <div className="saved-note" aria-hidden="true">{savedNote}</div>}
            {matches.length > 0 && (
                <div className="match-filters" role="search" aria-label="Find a tournament match">
                    <label className="match-filter-label" htmlFor="match-search">
                        Find a match
                        <span className="match-search-input">
                            <Search size={18} aria-hidden="true" />
                            <input
                                id="match-search"
                                type="search"
                                className="input-field"
                                placeholder="Player, team or match number"
                                value={filters.query}
                                onChange={e => updateFilter('q', e.target.value)}
                            />
                        </span>
                    </label>
                    <div className="match-filter-selects">
                        <label className="match-filter-label" htmlFor="match-team">
                            Team
                            <select id="match-team" className="select-field" value={filters.teamId} onChange={e => updateFilter('team', e.target.value)}>
                                <option value="">All teams</option>
                                {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                            </select>
                        </label>
                        <label className="match-filter-label" htmlFor="match-status">
                            Score status
                            <select id="match-status" className="select-field" value={filters.status} onChange={e => updateFilter('status', e.target.value)}>
                                <option value="">All matches</option>
                                <option value="pending">Needs score</option>
                                <option value="played">Played</option>
                            </select>
                        </label>
                    </div>
                    <div className="match-filter-summary">
                        <span role="status">Showing {visibleCount} of {matches.length} matches</span>
                        {hasFilters && <button type="button" className="btn-link" onClick={clearFilters}>Clear filters</button>}
                    </div>
                </div>
            )}
            {matches.length > 0 && visibleCount === 0 && (
                <EmptyState
                    icon={Search}
                    title="No matches found"
                    description="Try another player or team, or clear the filters."
                    action={<button type="button" className="btn-secondary" onClick={clearFilters}>Clear filters</button>}
                />
            )}
            {visiblePending.length > 0 && (
                <div>
                    <div className="eyebrow" style={{ marginBottom: '8px' }}>Up next · {visiblePending.length}</div>
                    <div className="list-gap score-list">
                        {visiblePending.map(m => (
                            <ScoreCard
                                key={m.id}
                                match={m}
                                tournament={tournament}
                                teamsById={teamsById}
                                seeds={m.stage === 'playoff' ? phase.seeds : undefined}
                                label={m.id === nextUp?.id ? `Next up · ${matchLabel(m)}` : matchLabel(m)}
                                highlight={m.id === nextUp?.id}
                                canEdit={canScore}
                                onSaved={handleScoreSaved}
                                onOpen={() => openMatch(m)}
                            />
                        ))}
                    </div>
                </div>
            )}

            {canManage && isActive && !phase.hasPlayoffs && teams.length >= 2 && (
                <button
                    onClick={() => { setSelectedTeamA(''); setSelectedTeamB(''); setShowAddMatchModal(true); }}
                    className="btn-secondary btn-block"
                >
                    <Plus size={16} />
                    Add extra league match
                </button>
            )}

            {visiblePlayed.length > 0 && (
                <div>
                    <div className="eyebrow" style={{ marginBottom: '8px' }}>Played · {visiblePlayed.length}</div>
                    <div className="list-gap score-list">
                        {visiblePlayed.map(m => (
                            <ScoreCard
                                key={m.id}
                                match={m}
                                tournament={tournament}
                                teamsById={teamsById}
                                seeds={m.stage === 'playoff' ? phase.seeds : undefined}
                                label={matchLabel(m)}
                                canEdit={canScore}
                                onSaved={handleScoreSaved}
                                onOpen={() => openMatch(m)}
                            />
                        ))}
                    </div>
                </div>
            )}

            {matches.length === 0 && (
                <EmptyState icon={Swords} title="No matches yet" description="Matches appear once the league starts" />
            )}
        </div>
    );

    const renderTableTab = () => {
        if (standings.length === 0) {
            return <EmptyState icon={ListOrdered} title="No standings yet" description="Play some matches first" />;
        }
        const showCutoff = !phase.hasPlayoffs && isActive && defaultPlayoffSize < teams.length;

        return (
            <div className="card" style={{ padding: '12px' }}>
                <div style={{ overflowX: 'auto' }}>
                    <table className="standings">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Team</th>
                                <th>P</th>
                                <th>W</th>
                                <th>L</th>
                                <th className="hide-mobile">Sets</th>
                                <th>+/-</th>
                                <th>Pts</th>
                            </tr>
                        </thead>
                        <tbody>
                            {standings.map((s, index) => {
                                const fullTeam = teamsById.get(s.team.id);
                                const qualified = phase.seeds.has(s.team.id);
                                const eliminated = phase.hasPlayoffs && !qualified;
                                const diff = s.pointsWon - s.pointsLost;
                                const classes = [
                                    eliminated && 'eliminated',
                                    showCutoff && index === defaultPlayoffSize - 1 && 'cutoff'
                                ].filter(Boolean).join(' ');

                                return (
                                    <tr key={s.team.id} className={classes}>
                                        <td style={{ fontWeight: 700 }}>{index + 1}</td>
                                        <td>
                                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.team.name}</span>
                                                {s.team.id === phase.championTeamId && <Trophy size={14} style={{ color: 'var(--umpire)', flexShrink: 0 }} aria-label="Champions" />}
                                                {qualified && s.team.id !== phase.championTeamId && (
                                                    <span className="badge badge-success" style={{ padding: '1px 6px', fontSize: '10px' }}>Q</span>
                                                )}
                                            </div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                                {teamPlayers(fullTeam).map(firstName).join(' & ')}
                                            </div>
                                        </td>
                                        <td>{s.matchesPlayed}</td>
                                        <td style={{ color: 'var(--success-color)', fontWeight: 600 }}>{s.matchesWon}</td>
                                        <td>{s.matchesLost}</td>
                                        <td className="hide-mobile">{s.setsWon}-{s.setsLost}</td>
                                        <td style={{ color: diff > 0 ? 'var(--success-color)' : diff < 0 ? 'var(--danger-color)' : undefined }}>
                                            {diff > 0 ? `+${diff}` : diff}
                                        </td>
                                        <td style={{ fontWeight: 800, color: 'var(--accent-primary)', fontSize: '16px' }}>{s.points}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '10px' }}>
                    Win = 2 pts. Ties broken by wins, set difference, then point difference.
                    {showCutoff && ` Top ${defaultPlayoffSize} above the dashed line make the playoffs.`}
                    {phase.hasPlayoffs && ' League only, playoff results are in the Playoffs tab.'}
                </p>
            </div>
        );
    };

    const renderPlayoffsTab = () => {
        const firstRound = Math.max(...phase.playoffMatches.map(m => m.round_size));
        const rounds = [];
        for (let size = firstRound; size >= 2; size /= 2) rounds.push(size);

        return (
            <div className="list-gap" style={{ gap: '20px' }}>
                {canChangePairings && (
                    <div className="pairing-bar">
                        <span>Not happy with who plays who? You can change it until the first score is in.</span>
                        <button type="button" className="btn-secondary" onClick={openChangePairings}>
                            <Shuffle size={16} aria-hidden="true" /> Change pairings
                        </button>
                    </div>
                )}
                {rounds.map(size => (
                    <div key={size}>
                        <div className="eyebrow" style={{ marginBottom: '8px' }}>{ROUND_PLURAL[size] || `Round of ${size}`}</div>
                        <div className="list-gap score-list">
                            {Array.from({ length: size / 2 }, (_, slot) => {
                                const m = phase.playoffMatches.find(pm => pm.round_size === size && pm.bracket_slot === slot);
                                if (m) {
                                    return (
                                        <ScoreCard
                                            key={m.id}
                                            match={m}
                                            tournament={tournament}
                                            teamsById={teamsById}
                                            seeds={phase.seeds}
                                            label={size > 2 ? `${ROUND_SHORT[size] || 'R'}${slot + 1}` : 'Final'}
                                            highlight={m.id === nextUp?.id}
                                            canEdit={canScore}
                                            onSaved={handleScoreSaved}
                                            onOpen={() => openMatch(m)}
                                        />
                                    );
                                }
                                // Not created until both earlier matches are decided: show who's through so far
                                const feeder = ROUND_SHORT[size * 2] || 'R';
                                const sides = [0, 1].map(i => {
                                    const from = phase.playoffMatches.find(pm => pm.round_size === size * 2 && pm.bracket_slot === slot * 2 + i);
                                    const team = from?.winner_team_id ? teamsById.get(from.winner_team_id) : null;
                                    return { key: `${feeder}${slot * 2 + i + 1}`, team };
                                });
                                return (
                                    <div key={`tbd-${size}-${slot}`} className="match-card match-card-tbd">
                                        <div className="match-card-head">
                                            <span className="eyebrow">
                                                {size > 2 ? `${ROUND_SHORT[size] || 'R'}${slot + 1} · ` : ''}Up after {sides[0].key} & {sides[1].key}
                                            </span>
                                            <Lock size={14} aria-hidden="true" className="tbd-lock" />
                                        </div>
                                        <div className="match-card-body">
                                            {sides.map(({ key, team }) => (
                                                <div key={key} className={`match-line ${team ? '' : 'is-tbd'}`}>
                                                    <div className="match-team">
                                                        {team && phase.seeds?.get(team.id)
                                                            ? <span className="seed">{phase.seeds.get(team.id)}</span>
                                                            : <span className="seed seed-tbd" aria-hidden="true">?</span>}
                                                        <div className="match-team-text">
                                                            <div className="match-team-name">{team ? team.name : `Winner of ${key}`}</div>
                                                            <div className="match-team-players">
                                                                {team ? teamPlayers(team).map(playerDisplayName).join(' & ') : `Decided when ${key} is scored`}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Numbers are league seeds. Winners move on automatically when a score is saved.
                </p>
            </div>
        );
    };

    const renderTeamsTab = () => {
        const editable = isDraft && canManage;
        const waiting = playing.filter(m => !inTeamIds.has(m.id));
        return (
            <div>
                {editable && (
                    <section className="card players-card" aria-labelledby="players-h">
                        <div className="players-card-head">
                            <h2 id="players-h" className="eyebrow">Playing · {playing.length}</h2>
                            <button type="button" className="btn-secondary players-edit" onClick={openPlayers}>
                                <UserPlus size={16} aria-hidden="true" /> {playing.length ? 'Add or remove' : 'Add players'}
                            </button>
                        </div>
                        {playing.length === 0 ? (
                            <p className="roster-empty">No players yet. Add who’s playing, or paste the team list.</p>
                        ) : (
                            <p className="players-line">
                                {waiting.length > 0
                                    ? <>Not in a team yet: {waiting.map(playerDisplayName).join(', ')}</>
                                    : 'Everyone is in a team.'}
                            </p>
                        )}
                    </section>
                )}

                {editable && (
                    <div className="team-actions">
                        <button onClick={openAddTeam} className="btn-primary" disabled={playing.length < 1}>
                            <Plus size={16} />
                            Add team
                        </button>
                        <button
                            onClick={() => setShowBuilder(open => !(open ?? teams.length === 0))}
                            disabled={playing.length < 2}
                            className={builderOpen ? 'btn-secondary choice-active' : 'btn-secondary'}
                        >
                            <Shuffle size={16} />
                            Team builder
                        </button>
                        <button onClick={openImport} className="btn-secondary">
                            <ClipboardList size={16} />
                            Paste list
                        </button>
                    </div>
                )}

                {editable && builderOpen && (
                    <TeamBuilder
                        members={playing}
                        teams={teams}
                        busy={generating}
                        onCreate={handleCreatePairs}
                    />
                )}

                {teams.length === 0 ? (
                    <EmptyState
                        icon={Users}
                        title="No teams yet"
                        description={editable ? 'Paste the team list, use the team builder, or add teams by hand' : 'Teams appear here once they’re made'}
                    />
                ) : (
                    <div className="grid-2" style={{ gap: '10px' }}>
                        {teams.map((team) => (
                            <div key={team.id} className="item-row" style={{ justifyContent: 'space-between' }}>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{team.name}</div>
                                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                                        {teamPlayers(team).map(playerDisplayName).join(' & ')}
                                    </div>
                                </div>
                                {editable && (
                                    <button
                                        onClick={() => deleteTeam(team.id)}
                                        className="btn-danger-ghost"
                                        aria-label={`Delete ${team.name}`}
                                        style={{ padding: '8px' }}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    // ---------- page ----------

    const playedCount = matches.filter(m => m.winner_team_id || m.match_sets?.length).length;
    const assignedPlayerIds = new Set(teams.flatMap(t => t.team_members?.map(tm => tm.player_id) || []));
    const availableMembers = playing.filter(m => !assignedPlayerIds.has(m.id));
    const selectedPlayers = selectedMembers.map(id => playing.find(m => m.id === id)).filter(Boolean);
    const playoffPairings = playoffSize ? TournamentService.buildPlayoffPairings(standings, playoffSize, playoffMode) : [];
    const pairingModes = playoffSize ? pairingModesFor(playoffSize) : [];
    // Pairings can change until the first playoff score is in
    const canChangePairings = canManage && isActive && phase.hasPlayoffs
        && !phase.playoffMatches.some(m => m.winner_team_id || m.match_sets?.length > 0);
    const playoffEliminated = playoffSize ? standings.slice(playoffSize) : [];

    const statusBadge = isCompleted
        ? <span className="badge badge-success">Completed</span>
        : isActive
            ? <span className="badge badge-live">{phase.hasPlayoffs ? 'Playoffs' : 'League'}</span>
            : <span className="badge badge-draft">Draft</span>;

    return (
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            <button onClick={() => navigate('/tournaments')} className="back-button">
                <ArrowLeft size={18} />
                Tournaments
            </button>

            {/* Header */}
            <div className="card" style={{ padding: '16px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(30px, 5.5vw, 44px)', fontWeight: 540, lineHeight: 1.02, letterSpacing: '-0.025em', color: 'var(--ink)', overflowWrap: 'anywhere' }}>
                            {tournament.name}
                        </h1>
                        <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
                            {formatShortLabel(tournament)} · {teams.length} teams
                        </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        {statusBadge}
                        {canManage && (
                            <button
                                onClick={() => setShowDeleteTournamentModal(true)}
                                className="btn-danger-ghost"
                                style={{ padding: '8px' }}
                                aria-label="Delete tournament"
                                title="Delete tournament"
                            >
                                <Trash2 size={16} />
                            </button>
                        )}
                    </div>
                </div>

                {isActive && (
                    <div style={{ marginTop: '14px' }}>
                        {phase.hasPlayoffs ? (
                            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>
                                League done · now playing the {TournamentService.getRoundLabel(phase.currentRound).toLowerCase()}
                                {phase.currentRound > 2 ? 's' : ''}
                            </div>
                        ) : (
                            <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
                                    <span>League progress</span>
                                    <span>{phase.leagueDone} / {phase.leagueTotal}</span>
                                </div>
                                <div className="progress-track">
                                    <div
                                        className="progress-fill"
                                        style={{ width: `${phase.leagueTotal ? (phase.leagueDone / phase.leagueTotal) * 100 : 0}%` }}
                                    />
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {actionError && (
                <div className="notice notice-error" style={{ marginBottom: '16px' }}>
                    <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                    <span>{actionError}</span>
                </div>
            )}

            {/* Each tab shows only its own content; the phase card (start league,
                start playoffs, champions) belongs with the matches */}
            {(isDraft || activeTab === 'matches' || activeTab === 'playoffs') && renderPhaseCard()}

            {/* Tabs */}
            {tabs.length > 1 && (
                <div className="tabs" role="tablist">
                    {tabs.map(t => {
                        const Icon = t.icon;
                        return (
                            <button
                                key={t.id}
                                role="tab"
                                aria-selected={activeTab === t.id}
                                className={`tab ${activeTab === t.id ? 'tab-active' : ''}`}
                                onClick={() => setTab(t.id)}
                            >
                                <Icon size={16} />
                                {t.label}
                                {t.count ? <span className="tab-count">{t.count}</span> : null}
                            </button>
                        );
                    })}
                </div>
            )}

            {activeTab === 'matches' && renderMatchesTab()}
            {activeTab === 'table' && renderTableTab()}
            {activeTab === 'playoffs' && renderPlayoffsTab()}
            {activeTab === 'teams' && renderTeamsTab()}

            {/* Add Team Modal */}
            <Modal
                isOpen={showAddTeamModal}
                onClose={() => setShowAddTeamModal(false)}
                title="Add team"
                description="Tap two players. The name is optional."
            >
                <form onSubmit={handleCreateTeam}>
                    {lastCreatedTeam && (
                        <div className="notice notice-success" style={{ marginBottom: '16px' }}>
                            <CheckCircle size={18} style={{ flexShrink: 0 }} />
                            <span>{lastCreatedTeam} added. Pick the next pair or tap Done.</span>
                        </div>
                    )}

                    <div style={{ marginBottom: '20px' }}>
                        <div className="eyebrow" style={{ marginBottom: '8px' }}>
                            Players ({selectedMembers.length}/2)
                        </div>
                        {availableMembers.length === 0 ? (
                            <p style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)', fontSize: '14px' }}>
                                Everyone is already in a team
                            </p>
                        ) : (
                            <div className="chip-grid" style={{ maxHeight: '240px', overflowY: 'auto' }}>
                                {availableMembers.map((member) => {
                                    const selected = selectedMembers.includes(member.id);
                                    return (
                                        <button
                                            key={member.id}
                                            type="button"
                                            className={`chip ${selected ? 'chip-active' : ''}`}
                                            onClick={() => toggleMemberSelection(member.id)}
                                            disabled={!selected && selectedMembers.length >= 2}
                                        >
                                            {selected && <CheckCircle size={16} />}
                                            {playerDisplayName(member)}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="eyebrow" htmlFor="team-name" style={{ display: 'block', marginBottom: '8px' }}>
                            Team name (optional)
                        </label>
                        <input
                            id="team-name"
                            type="text"
                            placeholder={autoTeamName(selectedPlayers) || 'Uses player names if left empty'}
                            className="input-field"
                            value={newTeamName}
                            onChange={(e) => setNewTeamName(e.target.value)}
                            maxLength={40}
                        />
                    </div>

                    <ModalFooter>
                        <button type="button" onClick={() => setShowAddTeamModal(false)} className="btn-secondary">
                            Done
                        </button>
                        <button
                            type="submit"
                            disabled={creatingTeam || selectedMembers.length === 0}
                            className="btn-primary"
                        >
                            {creatingTeam ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
                            {creatingTeam ? 'Adding…' : 'Add team'}
                        </button>
                    </ModalFooter>
                </form>
            </Modal>

            {/* Start Playoffs Modal */}
            <Modal
                isOpen={showPlayoffModal}
                onClose={() => setShowPlayoffModal(false)}
                title={repairing ? 'Change pairings' : 'Start playoffs'}
                description="Top teams from the league table go into a knockout bracket. Numbers are league positions."
            >
                <div className="eyebrow" style={{ margin: '16px 0 8px' }}>How many teams qualify?</div>
                <div className="choice-grid">
                    {playoffOptions.map(size => (
                        <button
                            key={size}
                            type="button"
                            className={`choice ${playoffSize === size ? 'choice-active' : ''}`}
                            onClick={() => setPlayoffSize(size)}
                        >
                            Top {size}
                            <small>{PLAYOFF_CHOICE_LABEL[size]}</small>
                        </button>
                    ))}
                </div>

                {pairingModes.length > 1 && (
                    <>
                        <div className="eyebrow" style={{ margin: '20px 0 8px' }} id="pairing-h">Who plays who?</div>
                        <div className="pairing-modes" role="radiogroup" aria-labelledby="pairing-h">
                            {pairingModes.map(mode => (
                                <button
                                    key={mode.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={playoffMode === mode.id}
                                    className={`choice pairing-mode ${playoffMode === mode.id ? 'choice-active' : ''}`}
                                    onClick={() => setPlayoffMode(mode.id)}
                                >
                                    <span className="pairing-mode-label">{mode.label}</span>
                                    <span className="pairing-mode-pairs">{describePairing(playoffSize, mode.id)}</span>
                                </button>
                            ))}
                        </div>
                    </>
                )}

                <div className="eyebrow" style={{ margin: '20px 0 8px' }}>
                    {TournamentService.getRoundLabel(playoffSize || 2)}{playoffSize > 2 ? 's' : ''}
                </div>
                <div className="list-gap" style={{ gap: '8px' }}>
                    {playoffPairings.map(p => (
                        <div key={p.slot} className="item-row" style={{ padding: '10px 12px', gap: '8px', fontSize: '14px' }}>
                            <span className="seed">{p.seedA}</span>
                            <strong style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.teamA?.name}</strong>
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px', fontWeight: 700 }}>vs</span>
                            <strong style={{ flex: 1, minWidth: 0, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.teamB?.name}</strong>
                            <span className="seed" style={{ marginRight: 0, marginLeft: '4px' }}>{p.seedB}</span>
                        </div>
                    ))}
                </div>

                {playoffEliminated.length > 0 && (
                    <div className="notice notice-warning" style={{ marginTop: '16px' }}>
                        <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                        <span>
                            Eliminated: {playoffEliminated.map(s => s.team.name).join(', ')}
                        </span>
                    </div>
                )}

                <ModalFooter>
                    <button onClick={() => setShowPlayoffModal(false)} className="btn-secondary" disabled={actionLoading}>
                        Cancel
                    </button>
                    <button onClick={handleStartPlayoffs} className="btn-primary" disabled={actionLoading || !playoffSize}>
                        {actionLoading ? <Loader2 className="animate-spin" size={16} /> : <GitBranch size={16} />}
                        {repairing ? 'Save pairings' : 'Start playoffs'}
                    </button>
                </ModalFooter>
            </Modal>

            {/* Finish Without Playoffs Modal */}
            <Modal
                isOpen={showFinishModal}
                onClose={() => setShowFinishModal(false)}
                title="Finish without playoffs"
                description="The league leader becomes the champion."
            >
                {standings[0] && (
                    <div className="notice notice-success" style={{ marginTop: '16px' }}>
                        <Trophy size={18} style={{ flexShrink: 0 }} />
                        <span>
                            <strong>{standings[0].team.name}</strong>, {standings[0].matchesWon} wins, {standings[0].points} pts
                        </span>
                    </div>
                )}
                <ModalFooter>
                    <button onClick={() => setShowFinishModal(false)} className="btn-secondary" disabled={actionLoading}>
                        Cancel
                    </button>
                    <button onClick={handleFinishLeague} className="btn-primary" disabled={actionLoading}>
                        {actionLoading ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle size={16} />}
                        Finish tournament
                    </button>
                </ModalFooter>
            </Modal>

            {/* Delete Tournament Modal */}
            <Modal
                isOpen={showDeleteTournamentModal}
                onClose={() => !deleting && setShowDeleteTournamentModal(false)}
                title={`Delete “${tournament.name.trim()}”?`}
                description="The tournament, its teams and every score go for good. It also disappears from the table, titles and recaps."
                size="sm"
            >
                <ul className="delete-list">
                    <li><strong>{teams.length}</strong> {teams.length === 1 ? 'team' : 'teams'}</li>
                    <li><strong>{matches.length}</strong> {matches.length === 1 ? 'match' : 'matches'}</li>
                    <li><strong>{playedCount}</strong> {playedCount === 1 ? 'result' : 'results'} entered</li>
                </ul>
                <ModalFooter>
                    <button onClick={() => setShowDeleteTournamentModal(false)} className="btn-secondary" disabled={deleting}>
                        Keep it
                    </button>
                    <button
                        onClick={handleDeleteTournament}
                        disabled={deleting}
                        className="btn-primary btn-danger"
                    >
                        {deleting ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />}
                        {deleting ? 'Deleting…' : 'Delete tournament'}
                    </button>
                </ModalFooter>
            </Modal>

            {/* Players Modal */}
            <Modal
                isOpen={showPlayersModal}
                onClose={() => setShowPlayersModal(false)}
                title="Who’s playing"
                description="Changes save as you tap. Players already in a team stay."
                size="md"
            >
                {allPlayers ? (
                    <RosterPicker
                        players={allPlayers}
                        value={playing.map((m) => m.id)}
                        onChange={changeRoster}
                        regulars={rankRegulars(recentEvents)}
                        lastEvent={lastEventWithPlayers(recentEvents)}
                        meId={user?.id}
                        canCreate={isAdmin}
                        onCreatePlayer={createPlayer}
                        locked={inTeamIds}
                    />
                ) : (
                    <LoadingSpinner label="Loading players…" />
                )}
                <ModalFooter>
                    <button type="button" className="btn-primary" onClick={() => setShowPlayersModal(false)}>
                        Done
                    </button>
                </ModalFooter>
            </Modal>

            {/* Paste Team List Modal */}
            <Modal
                isOpen={showImportModal}
                onClose={() => setShowImportModal(false)}
                title="Paste the team list"
                description="Straight from the group chat. Players are added to this tournament as well."
                size="md"
            >
                {allPlayers ? (
                    <TeamImport
                        players={allPlayers}
                        existingTeams={teams}
                        canCreate={isAdmin}
                        onCreatePlayer={createPlayer}
                        onSubmit={handleImport}
                    />
                ) : (
                    <LoadingSpinner label="Loading players…" />
                )}
            </Modal>

            {/* Add Custom Match Modal */}
            <Modal
                isOpen={showAddMatchModal}
                onClose={() => setShowAddMatchModal(false)}
                title="Add league match"
                description="Counts towards the league table."
            >
                <div className="list-gap" style={{ gap: '12px', marginTop: '16px' }}>
                    <select
                        value={selectedTeamA}
                        onChange={(e) => setSelectedTeamA(e.target.value)}
                        className="select-field"
                        aria-label="Team A"
                    >
                        <option value="">Select team…</option>
                        {teams.map(team => (
                            <option key={team.id} value={team.id} disabled={team.id === selectedTeamB}>
                                {team.name}
                            </option>
                        ))}
                    </select>
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontWeight: 700, fontSize: '13px' }}>VS</div>
                    <select
                        value={selectedTeamB}
                        onChange={(e) => setSelectedTeamB(e.target.value)}
                        className="select-field"
                        aria-label="Team B"
                    >
                        <option value="">Select team…</option>
                        {teams.map(team => (
                            <option key={team.id} value={team.id} disabled={team.id === selectedTeamA}>
                                {team.name}
                            </option>
                        ))}
                    </select>
                </div>
                <ModalFooter>
                    <button onClick={() => setShowAddMatchModal(false)} className="btn-secondary" disabled={creatingMatch}>
                        Cancel
                    </button>
                    <button
                        onClick={handleCreateCustomMatch}
                        className="btn-primary"
                        disabled={creatingMatch || !selectedTeamA || !selectedTeamB}
                    >
                        {creatingMatch ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
                        Create match
                    </button>
                </ModalFooter>
            </Modal>
        </div>
    );
};

export default TournamentDetailPage;
