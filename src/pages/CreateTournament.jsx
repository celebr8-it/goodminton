import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../lib/AuthContext';
import { GroupService } from '../services/GroupService';
import { TournamentService } from '../services/TournamentService';
import { ArrowLeft, Trophy, Loader2 } from 'lucide-react';
import ScoringFormatPicker from '../components/ScoringFormatPicker';
import { DEFAULT_FORMAT } from '../lib/scoringFormat';

const CreateTournament = () => {
    const { groupId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [group, setGroup] = useState(null);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [formError, setFormError] = useState(null);

    const [tournamentName, setTournamentName] = useState('');
    const [format, setFormat] = useState(DEFAULT_FORMAT);

    useEffect(() => {
        fetchGroupData();
    }, [groupId]);

    const fetchGroupData = async () => {
        try {
            const groupData = await GroupService.getGroupById(groupId);
            setGroup(groupData);

            const membersData = await GroupService.getGroupMembers(groupId);
            setMembers(membersData);
        } catch (err) {
            console.error('Error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!tournamentName.trim()) return;
        setCreating(true);

        try {
            const tournament = await TournamentService.createTournament({
                groupId,
                name: tournamentName,
                scoringType: format.scoringType,
                custom: format.custom
            });

            navigate(`/tournaments/${tournament.id}`);
        } catch (err) {
            console.error('Error creating tournament:', err);
            setFormError(err.message || 'Couldn’t create the tournament. Try again.');
        } finally {
            setCreating(false);
        }
    };

    if (loading) {
        return <LoadingSpinner />;
    }

    return (
        <div>
            {/* Back Button */}
            <button onClick={() => navigate(`/groups/${groupId}`)} className="back-button">
                <ArrowLeft size={18} />
                Back to {group?.name}
            </button>

            {/* Form Card */}
            <div className="card" style={{ maxWidth: '560px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px', paddingBottom: '24px', borderBottom: '1px solid var(--border-color)' }}>
                    <div>
                        <h1 className="page-title" style={{ fontSize: 'clamp(26px, 4.5vw, 34px)' }}>
                            Create Tournament
                        </h1>
                        <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
                            Set up a new tournament for {group?.name}
                        </p>
                    </div>
                </div>

                <form onSubmit={handleCreate}>
                    <div style={{ marginBottom: '24px' }}>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-primary)' }}>
                            Tournament Name
                        </label>
                        <input
                            type="text"
                            placeholder="e.g., Summer Championship 2025"
                            className="input-field"
                            value={tournamentName}
                            onChange={(e) => setTournamentName(e.target.value)}
                            autoFocus
                        />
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
                            {members.length} members available for team generation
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
                        <button type="submit" disabled={creating || !tournamentName.trim()} className="btn-primary">
                            {creating ? (
                                <>
                                    <Loader2 className="animate-spin" size={16} />
                                    Creating...
                                </>
                            ) : (
                                'Create Tournament'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateTournament;
