import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { formatShortLabel } from '../lib/scoringFormat';

export const StatusBadge = ({ status }) =>
    status === 'active' ? (
        <span className="badge badge-live">Live</span>
    ) : status === 'completed' ? (
        <span className="badge badge-success">Done</span>
    ) : (
        <span className="badge badge-draft">Draft</span>
    );

/** One tournament as a line on the sheet: date box, name, group and format, status. */
export default function TournamentRow({ tournament }) {
    const date = new Date(tournament.created_at);
    return (
        <Link to={`/tournaments/${tournament.id}`} className="t-row">
            <span className="t-row-date" aria-hidden="true">
                <strong>{date.getDate()}</strong>
                <span>{date.toLocaleDateString('en-GB', { month: 'short' })}</span>
            </span>
            <span className="t-row-text">
                <span className="t-row-name">{tournament.name}</span>
                <span className="t-row-meta">
                    {tournament.groups?.name ? `${tournament.groups.name} · ` : ''}
                    {formatShortLabel(tournament)}
                </span>
            </span>
            <StatusBadge status={tournament.status} />
            <ChevronRight size={18} className="t-row-chev" aria-hidden="true" />
        </Link>
    );
}
