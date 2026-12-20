import { shortDate, rate } from './helpers';
import { Link, useSearchParams } from 'react-router-dom';
import { Activity, Flame, Layers3, Repeat2, Swords, Target, Trophy, Users } from 'lucide-react';
import { playerDisplayName } from '../../lib/names';
import { playerSide, timestamp } from '../../lib/playerAnalytics';
import './analytics.css';

const icons = { matches: Swords, players: Users, wins: Trophy, sets: Layers3,
    close: Target, deciders: Flame, pairs: Repeat2, activity: Activity };
export function MetricStrip({ items }) {
    return <div className="card analytics-metrics">
        {items.map(([icon, label, value, description]) => {
            const Icon = icons[icon] ?? Activity;
            return <div className="analytics-stat" key={label}>
                <span className="analytics-metric-label"><i><Icon size={15} /></i>{label}</span>
                <strong>{value}</strong>{description && <small>{description}</small>}
            </div>;
        })}
    </div>;
}

export function AnalyticsCard({ title, description, action, children, className = '' }) {
    return <section className={`card analytics-card ${className}`}>
        <header><div><h3>{title}</h3>{description && <small>{description}</small>}</div>{action}</header>
        {children}
    </section>;
}

export function Avatar({ player }) {
    return <span className="analytics-avatar" aria-hidden="true">
        {player.avatar_url ? <img alt="" src={player.avatar_url} /> : playerDisplayName(player).split(/\s+/).slice(0, 2).map(part => part[0]).join('')}
    </span>;
}

export function FilterBar({ groups, defaultType = 'all', extra }) {
    const [params, setParams] = useSearchParams();
    const update = (key, value) => setParams(previous => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value); else next.delete(key);
        return next;
    });
    return <div className="analytics-filters">
        {extra}
        {groups && <label>Group<select value={params.get('group') ?? ''} onChange={event => update('group', event.target.value)}>
            <option value="">All my groups</option>{groups.map(group => <option value={group.id} key={group.id}>{group.name}</option>)}
        </select></label>}
        <label>Period<select value={params.get('weeks') ?? '12'} onChange={event => update('weeks', event.target.value)}>
            <option value="12">Last 12 weeks</option><option value="8">Last 8 weeks</option>
            <option value="4">Last 4 weeks</option><option value="0">All history</option>
        </select></label>
        <label>Match type<select value={params.get('type') ?? defaultType} onChange={event => update('type', event.target.value)}>
            <option value="all">All matches</option><option value="tournaments">Tournaments</option><option value="casual">Casual</option>
        </select></label>
    </div>;
}

export function Form({ results }) {
    return <div className="analytics-form">{results.map((won, index) =>
        <span key={index} className={won ? 'win' : 'loss'} aria-label={won ? 'Win' : 'Loss'}>{won ? 'W' : 'L'}</span>)}</div>;
}

export function Meter({ label, count, total, color, detail }) {
    const fraction = total ? count / total : 0;
    return <div className="analytics-bar">
        <div><span>{label}</span><strong>{detail ?? rate(total ? fraction : null)}</strong></div>
        <progress value={fraction} max="1" aria-label={label} style={{ '--meter': color }} />
    </div>;
}

export function MatchResults({ matches, playerId, empty = 'No recorded results in this selection.' }) {
    if (!matches.length) return <p className="analytics-muted">{empty}</p>;
    return <ul className="analytics-results">{matches.map(match => {
        const firstSide = playerId ? playerSide(match, playerId) : match.winner_team_id === match.team_a_id ? 'a' : 'b';
        const otherSide = firstSide === 'b' ? 'a' : 'b';
        const firstTeam = match[`team_${firstSide}_id`];
        const firstName = match[`team_${firstSide}`]?.name || 'Team';
        const otherName = match[`team_${otherSide}`]?.name || 'Team';
        return <li key={match.id}>
            <details>
                <summary>
                    <div><strong>{firstName} vs {otherName}</strong>
                        <small>{shortDate(timestamp(match))} · {match.event?.name ?? (match.tournament_id ? 'Tournament' : 'Casual')}</small></div>
                    <div className="analytics-score">{[...(match.match_sets ?? [])].sort((a, b) => a.set_number - b.set_number)
                        .map(set => <span className={set[`score_team_${firstSide}`] > set[`score_team_${otherSide}`] ? 'won-set' : undefined} key={set.set_number}>{set[`score_team_${firstSide}`]}–{set[`score_team_${otherSide}`]}</span>)}</div>
                </summary>
                <p>{match.winner_team_id === firstTeam ? firstName : otherName} won.</p>
                <div className="analytics-actions">
                    {[...(match.a ?? []), ...(match.b ?? [])].map(player => <Link key={player.id} to={`/players/${player.id}`}>{playerDisplayName(player)}</Link>)}
                    <Link to={`/matches/${match.id}`}>Match details</Link>
                </div>
            </details>
        </li>;
    })}</ul>;
}

export function LineChart({ values, label }) {
    const peak = Math.max(1, ...values);
    const points = values.map((value, index) => `${8 + (index * 384 / Math.max(1, values.length - 1))},${92 - value / peak * 80}`);
    return <svg className="analytics-line" viewBox="0 0 400 100" preserveAspectRatio="none" role="img" aria-label={label + '. ' + values.join(', ')}>
        {[12, 52, 92].map(y => <path key={y} d={`M8 ${y}H392`} stroke="currentColor" opacity=".28" strokeDasharray="4 4" />)}
        <polygon points={`8,92 ${points.join(' ')} ${points.at(-1)?.split(',')[0] ?? 392},92`} fill="#69efd0" opacity=".18" />
        <polyline points={points.join(' ')} fill="none" stroke="#74f3d5" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        {points.map((point, index) => {
            const [x, y] = point.split(',');
            return <circle key={index} cx={x} cy={y} r="3" fill="#aaffea"><title>{values[index]}</title></circle>;
        })}
    </svg>;
}
