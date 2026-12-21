import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../lib/AuthContext';
import { ArrowLeft, Users, Loader2 } from 'lucide-react';
import ScoringFormatPicker from '../components/ScoringFormatPicker';
import { DEFAULT_FORMAT } from '../lib/scoringFormat';
import { GroupService } from '../services/GroupService';
import { MatchService } from '../services/MatchService';
import { supabase } from '../lib/supabase';

const CreateMatch = () => {
    const { groupId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [group, setGroup] = useState(null);
    const [teams, setTeams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [formError, setFormError] = useState(null);

    const [teamAId, setTeamAId] = useState('');
    const [teamBId, setTeamBId] = useState('');
    const [format, setFormat] = useState(DEFAULT_FORMAT);

    useEffect(() => {
        fetchData();
    }, [groupId]);

    const fetchData = async () => {
        try {
            const groupData = await GroupService.getGroupById(groupId);
            setGroup(groupData);

            // Get all teams from all tournaments in this group
            const { data: teamsData, error } = await supabase
                .from('teams')
                .select(`
                    *,
                    tournament:tournaments!inner(group_id),
                    team_members(
                        players(id, full_name, email)
                    )
                `)
                .eq('tournaments.group_id', groupId);

            if (error) throw error;
            setTeams(teamsData || []);
        } catch (err) {
            console.error('Error fetching data:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!teamAId || !teamBId) return;
        if (teamAId === teamBId) {
            setFormError('Pick two different teams.');
            return;
        }

        setCreating(true);
        try {
            const match = await GroupService.createStandaloneMatch({
                groupId,
                teamAId,
                teamBId,
                scoringType: format.scoringType,
                custom: format.custom
            });

            navigate(`/matches/${match.id}`);
        } catch (err) {
            console.error('Error creating match:', err);
            setFormError(err.message || 'Couldn’t create the match. Try again.');
        } finally {
            setCreating(false);
        }
    };

    if (loading) {
        return (
            <LoadingSpinner />
        );
    }

    return (
        <div>
            <button onClick={() => navigate(`/groups/${groupId}`)} className="back-button">
                <ArrowLeft size={18} />
                Back to {group?.name || 'group'}
            </button>

            <div className="card" style={{ maxWidth: '560px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
                    <div>
                        <h1 className="page-title" style={{ fontSize: 'clamp(26px, 4.5vw, 34px)' }}>
                            Create Standalone Match
                        </h1>
                        <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
                            Set up a match for {group?.name}
                        </p>
                    </div>
                </div>

                <form onSubmit={handleCreate}>
                    <div style={{ marginBottom: '24px' }}>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-primary)' }}>
                            Team A
                        </label>
                        <select
                            className="select-field"
                            value={teamAId}
                            onChange={(e) => setTeamAId(e.target.value)}
                            required
                        >
                            <option value="">Select Team A</option>
                            {teams.map((team) => (
                                <option key={team.id} value={team.id}>
                                    {team.name} ({team.team_members?.map(tm => tm.players?.full_name || tm.players?.email).join(', ')})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div style={{ marginBottom: '24px' }}>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-primary)' }}>
                            Team B
                        </label>
                        <select
                            className="select-field"
                            value={teamBId}
                            onChange={(e) => setTeamBId(e.target.value)}
                            required
                        >
                            <option value="">Select Team B</option>
                            {teams.map((team) => (
                                <option key={team.id} value={team.id} disabled={team.id === teamAId}>
                                    {team.name} ({team.team_members?.map(tm => tm.players?.full_name || tm.players?.email).join(', ')})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div style={{ marginBottom: '24px' }}>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-primary)' }}>
                            Scoring
                        </label>
                        <ScoringFormatPicker value={format} onChange={setFormat} />
                    </div>

                    <div className="notice" style={{ color: 'var(--form)', background: 'var(--form-soft)', marginBottom: '24px' }}>
                        <Info size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
                        <span>
                            This will be a standalone match (not part of any tournament).
                        </span>
                    </div>

                    {formError && (
                        <div className="notice notice-error" role="alert" style={{ marginBottom: '16px' }}>
                            <span>{formError}</span>
                        </div>
                    )}
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', paddingTop: '20px', borderTop: '1px solid var(--border-color)' }}>
                        <button type="button" onClick={() => navigate(`/groups/${groupId}`)} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={creating || !teamAId || !teamBId} className="btn-primary">
                            {creating ? (
                                <>
                                    <Loader2 className="animate-spin" size={16} />
                                    Creating...
                                </>
                            ) : (
                                <>
                                    <Users size={16} />
                                    Create Match
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateMatch;
