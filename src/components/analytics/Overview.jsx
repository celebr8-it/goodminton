import { shortDate, playerPath } from './helpers';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { buildWeeklyActivity, percentage } from '../../lib/analytics';
import { playerDisplayName } from '../../lib/names';
import { timestamp } from '../../lib/playerAnalytics';
import { AnalyticsCard, LineChart, MatchResults, Meter, MetricStrip } from './AnalyticsUI';

const colours = ['#5642e9', '#15bda1', '#f2a352'];
const types = ['Casual matches', 'Group tournaments', 'Independent tournaments'];
const category = match => !match.tournament_id ? 0 : match.event?.group_id === null ? 2 : 1;
const activeIds = matches => new Set(matches.flatMap(match => [...match.a, ...match.b].map(player => player.id)));

export default function Overview({ matches, players, groups }) {
    const [params, setParams] = useSearchParams();
    const [chart, setChart] = useState('matches');
    const [week, setWeek] = useState('');
    const weeks = [4, 8, 12].includes(Number(params.get('weeks'))) ? Number(params.get('weeks')) : 12;
    const { series } = buildWeeklyActivity(matches, weeks);
    const buckets = series.map(({ date }) => matches.filter(match =>
        timestamp(match) >= date.getTime() && timestamp(match) < date.getTime() + 604800000));
    const breakdown = types.map((_, index) => matches.filter(match => category(match) === index).length);
    const events = [...new Map(matches.filter(match => match.event).map(match => [match.event.id, match.event])).values()];
    const selectedWeek = series.findIndex(item => item.date.toISOString() === week);
    const setMargins = matches.flatMap(match => match.score?.margins ?? []);
    const host = params.get('host') ?? 'all';
    const visibleEvents = events.filter(event => host === 'all' || (host === 'independent') === (event.group_id === null));
    const grouped = activeIds(matches.filter(match => category(match) !== 2));
    const independent = activeIds(matches.filter(match => category(match) === 2));
    const both = [...independent].filter(id => grouped.has(id)).length;
    const cohorts = [grouped.size - both, both, independent.size - both];
    const chartValues = buckets.map(bucket => chart === 'matches' ? bucket.length : activeIds(bucket).size);
    const leaderboardParams = new URLSearchParams(params);
    leaderboardParams.set('type', params.get('type') ?? 'all');
    leaderboardParams.set('sort', 'n');
    leaderboardParams.set('dir', 'desc');
    let offset = 0;
    const stops = breakdown.map((count, index) => {
        const start = offset;
        offset += matches.length ? count * 100 / matches.length : 0;
        return `${colours[index]} ${start}% ${offset}%`;
    });

    return <div className="analytics-stack">
        <MetricStrip items={[
            ['matches', 'Matches', matches.length, `${breakdown[0]} casual · ${breakdown[1] + breakdown[2]} tournament`],
            ['players', 'Active players', players.length],
            ['wins', 'Tournaments', events.length, `${events.filter(event => event.group_id === null).length} independent`],
            ['close', 'Close sets', percentage(setMargins.filter(margin => margin <= 2).length, setMargins.length), `${setMargins.length} scored sets`],
        ]} />
        <div className="analytics-grid">
            <section className="analytics-banner analytics-activity">
                <header><div><h2>Weekly activity</h2><small>Peak of {Math.max(...chartValues)} {chart} · Last {weeks} weeks · UTC</small></div>
                    <div className="analytics-segments">
                        <button aria-pressed={chart === 'matches'} onClick={() => setChart('matches')}>Matches</button>
                        <button aria-pressed={chart === 'players'} onClick={() => setChart('players')}>Players</button>
                    </div></header>
                <div className="analytics-plot">
                    <LineChart values={chartValues} label={`Weekly ${chart}`} />
                    <div className="analytics-dates">
                        {series.map(({ date }, index) => <button key={date.toISOString()}
                            aria-pressed={selectedWeek === index}
                            aria-label={shortDate(date) + ', ' + chartValues[index] + ' ' + chart}
                            onClick={() => setWeek(date.toISOString())}>
                            <span>{shortDate(date)}</span>
                        </button>)}
                    </div>
                </div>
                <label>Explore a week <select value={selectedWeek < 0 ? '' : week} onChange={event => setWeek(event.target.value)}>
                    <option value="">Select week</option>
                    {series.map(({ date }, index) => <option key={date.toISOString()} value={date.toISOString()}>
                        {shortDate(date)} · {chartValues[index]} {chart}
                    </option>)}
                </select></label>
            </section>
            <AnalyticsCard title="Match mix">
                <div className="analytics-donut" role="img" aria-label={types.map((type, i) => `${type}, ${breakdown[i]}`).join(', ')}
                    style={{ background: matches.length ? `conic-gradient(${stops.join(', ')})` : 'var(--border-color)' }}>
                    <div><strong>{matches.length}</strong><small>matches</small></div>
                </div>
                {types.map((type, i) => <div key={type} className="analytics-legend">
                    <i style={{ background: colours[i] }} /><span>{type}</span><strong>{breakdown[i]}</strong><small>{percentage(breakdown[i], matches.length)}</small>
                </div>)}
            </AnalyticsCard>
        </div>
        {selectedWeek >= 0 && <AnalyticsCard title={`Week of ${shortDate(series[selectedWeek].date)}`}>
            <MatchResults matches={[...buckets[selectedWeek]].reverse()} />
        </AnalyticsCard>}
        <div className="analytics-grid equal">
            <AnalyticsCard title="Group activity" description="Casual matches and group tournaments">
                <div className="analytics-scroll"><table className="analytics-table">
                    <thead><tr><th>Group</th><th>Players</th><th>Matches</th><th>Events</th></tr></thead>
                    <tbody>{groups.map(group => {
                        const list = matches.filter(match => match.group === group.id);
                        return <tr key={group.id}><td><Link to={`/analytics/groups/${group.id}?${params}`}>{group.name}</Link></td>
                            <td>{activeIds(list).size}</td><td>{list.length}</td>
                            <td>{new Set(list.map(match => match.tournament_id).filter(Boolean)).size}</td></tr>;
                    })}</tbody>
                </table></div>
            </AnalyticsCard>
            <AnalyticsCard title="Where players compete" description="Distinct players by type of activity">
                <div className="analytics-stack">{['Group only', 'Both', 'Independent only'].map((label, index) =>
                    <Meter key={label} label={label} count={cohorts[index]} total={players.length} color={colours[index]}
                        detail={`${cohorts[index]} · ${percentage(cohorts[index], players.length)}`} />)}</div>
            </AnalyticsCard>
        </div>
        <AnalyticsCard title="Tournament results" description="Select a tournament to explore its standings and scores"
            action={<label className="analytics-inline-filter">Host<select value={host} onChange={event => setParams(current => {
                const next = new URLSearchParams(current); next.set('host', event.target.value); return next;
            })}><option value="all">All</option><option value="group">Group</option><option value="independent">Independent</option></select></label>}>
            <div className="analytics-scroll"><table className="analytics-table">
                <thead><tr><th>Tournament</th><th>Host</th><th>Champions</th><th>Matches</th><th>Deciders</th><th>Close sets</th></tr></thead>
                <tbody>{visibleEvents.map(event => {
                    const list = matches.filter(match => match.tournament_id === event.id);
                    const final = list.find(match => match.stage === 'playoff' && match.round_size === 2);
                    const winner = final ? (final.winner_team_id === final.team_a_id ? final.team_a : final.team_b) : event.leagueChampion;
                    const margins = list.flatMap(match => match.score?.margins ?? []);
                    const deciders = list.filter(match => match.format.maxSets > 1 && match.score?.sets.length === match.format.maxSets);
                    return <tr key={event.id}><td><Link to={`/analytics/tournaments/${event.id}`}>{event.name}</Link></td>
                        <td>{groups.find(group => group.id === event.group_id)?.name ?? 'Independent'}</td><td>{winner?.name ?? '—'}</td>
                        <td>{list.length}</td><td>{deciders.length}</td><td>{percentage(margins.filter(value => value <= 2).length, margins.length)}</td></tr>;
                })}</tbody>
            </table></div>
            {!visibleEvents.length && <p className="analytics-muted">No tournament results in this selection.</p>}
        </AnalyticsCard>
        <AnalyticsCard title="Player leaderboard" description="Most matches played"
            action={<Link to={`/analytics/leaderboard?${leaderboardParams}`}>All players</Link>}>
            <div className="analytics-scroll"><table className="analytics-table">
                <thead><tr><th>Player</th><th>Tournaments</th><th>Titles</th><th>Played</th><th>W–L</th></tr></thead>
                <tbody>{[...players].sort((a, b) => b.n - a.n || b.w - a.w).slice(0, 5).map(row => <tr key={row.player.id}>
                    <td><Link to={playerPath(row.player.id, params)}>{playerDisplayName(row.player)}</Link></td>
                    <td>{row.entries}</td><td>{row.titles}</td><td>{row.n}</td><td>{row.w}–{row.l}</td>
                </tr>)}</tbody>
            </table></div>
        </AnalyticsCard>
    </div>;
}
