import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Plus, Users, Loader2, Crown, ChevronRight } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import Modal, { ModalFooter } from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import PlayerMark from '../components/ui/PlayerMark';
import { GroupService } from '../services/GroupService';
import { EASE_OUT, staggerDelay } from '../lib/motion';

const Groups = () => {
    const { user } = useAuth();
    const reduce = useReducedMotion();
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newGroupName, setNewGroupName] = useState('');
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState(null);

    const fetchGroups = async () => {
        if (!user) return;
        try {
            const data = await GroupService.getUserGroups(user.id);
            setGroups(data || []);
        } catch (err) {
            console.error('Error fetching groups:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchGroups();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user]);

    const handleCreateGroup = async (e) => {
        e.preventDefault();
        if (!newGroupName.trim()) return;
        setCreating(true);
        setCreateError(null);
        try {
            await GroupService.createGroup(user.id, newGroupName.trim());
            setNewGroupName('');
            setShowCreateModal(false);
            fetchGroups();
        } catch (err) {
            console.error('Error creating group:', err);
            setCreateError(err.message || 'Couldn’t create the group. Try again.');
        } finally {
            setCreating(false);
        }
    };

    const openCreate = () => {
        setCreateError(null);
        setShowCreateModal(true);
    };

    return (
        <div>
            <div className="page-head">
                <div>
                    <h1 className="page-title">Groups</h1>
                    <p className="page-subtitle">Your badminton circles. Tournaments and members live here.</p>
                </div>
                <button onClick={openCreate} className="btn-primary">
                    <Plus size={18} /> New group
                </button>
            </div>

            {loading ? (
                <LoadingSpinner label="Fetching groups…" />
            ) : groups.length === 0 ? (
                <div className="card">
                    <EmptyState
                        icon={Users}
                        title="No groups yet"
                        description="Create a group, share the join code, and start organising tournaments."
                        action={
                            <button onClick={openCreate} className="btn-primary">
                                <Plus size={18} /> Create your first group
                            </button>
                        }
                    />
                </div>
            ) : (
                <div className="grid-3">
                    {groups.map((item, i) => (
                        <motion.div
                            key={item.groups.id}
                            initial={reduce ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, ease: EASE_OUT, delay: staggerDelay(i, 0.05) }}
                        >
                            <Link to={`/groups/${item.groups.id}`} className="card card-hover group-card">
                                {item.groups.image_url ? (
                                    <img src={item.groups.image_url} alt="" className="group-card-img" />
                                ) : (
                                    <PlayerMark id={item.groups.id} name={item.groups.name} size={48} />
                                )}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <h3 className="group-card-name">{item.groups.name}</h3>
                                    <p className="group-card-role">
                                        {item.role === 'admin' ? (
                                            <>
                                                <Crown size={13} aria-hidden="true" /> Admin
                                            </>
                                        ) : (
                                            'Member'
                                        )}
                                    </p>
                                </div>
                                <ChevronRight size={18} style={{ color: 'var(--ink-3)', flexShrink: 0 }} aria-hidden="true" />
                            </Link>
                        </motion.div>
                    ))}
                </div>
            )}

            <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="New group" description="Name it something the group will recognise.">
                <form onSubmit={handleCreateGroup}>
                    <label className="field-label" htmlFor="group-name">
                        Group name
                    </label>
                    <input
                        id="group-name"
                        type="text"
                        placeholder="e.g. Thursday Smashers"
                        className="input-field"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        maxLength={50}
                    />
                    {createError && (
                        <div className="notice notice-error" style={{ marginTop: 12 }}>
                            <span>{createError}</span>
                        </div>
                    )}
                    <ModalFooter>
                        <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={creating || !newGroupName.trim()} className="btn-primary">
                            {creating ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
                            {creating ? 'Creating…' : 'Create group'}
                        </button>
                    </ModalFooter>
                </form>
            </Modal>
        </div>
    );
};

export default Groups;
