import { rate, shortDate, playerPath } from './helpers';
import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { useAuth } from '../../lib/AuthContext';
import { buildWeeklyActivity, percentage, summarizeParticipation } from '../../lib/analytics';
import { playerDisplayName } from '../../lib/names';
import { filterResults, playerRecord, prepareAnalytics, timestamp } from '../../lib/playerAnalytics';
import { useAnalyticsRead } from '../../hooks/useAnalyticsRead';
import { getAnalyticsGroups, getAnalyticsTournaments, getGroupAnalytics } from '../../services/AnalyticsService';
import EmptyState from '../EmptyState';
import LoadingSpinner from '../LoadingSpinner';
import { AnalyticsCard, Avatar, FilterBar, Form, Meter, MetricStrip, MatchResults } from './AnalyticsUI';

export default function GroupDashboard({ groupId, groups: catalog, embedded = false }) {
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();
    const userId = user.id;
    const load = useCallback(async () => {
        const groups = (catalog ?? await getAnalyticsGroups(userId)).filter(group => group.id === groupId);
        if (!groups.length) return null;
        const tournaments = await getAnalyticsTournaments(groups);
        return prepareAnalytics({ groups, tournaments, matches: await getGroupAnalytics(groupId, tournaments), memberships: [] });
    }, [userId, groupId, catalog]);
    const { data, loading, error, retry } = useAnalyticsRead(userId + '/' + groupId, load);
    if (loading) return <LoadingSpinner />;
    if (error) return <EmptyState icon={BarChart3} title="Could not load group analytics"
        action={<button className="btn-secondary" onClick={retry}>Retry</button>} />;
    if (!data) return <EmptyState icon={BarChart3} title="Group analytics unavailable" />;

    const scoped = new URLSearchParams(params);
    scoped.set('group', groupId);
    const matches = filterResults(data.matches, scoped);
    const weeks = [4, 8, 12].includes(Number(params.get('weeks'))) ? Number(params.get('weeks')) : 12;
    const { series } = buildWeeklyActivity(matches, weeks);
    const selectedWeek = series.find(week => week.date.toISOString() === params.get('week'));
    const peak = Math.max(1, ...series.map(week => week.casual + week.tournaments));
    const sort = params.get('sort') ?? 'matches';
    const changeSort = value => setParams(previous => {
        const next = new URLSearchParams(previous);
        next.set('sort', value);
        return next;
    }, { preventScrollReset: true });
    const hosted = matches.filter(match => match.tournament_id).length;
    const { players, distinctPairs } = summarizeParticipation(matches);
    players.sort((a, b) => (sort === 'rate' ? b.wins / b.played - a.wins / a.played : 0)
        || b.played - a.played || playerDisplayName(a.player).localeCompare(playerDisplayName(b.player)));
    const appearances = players.map(row => row.played);
    const min = Math.min(...appearances), max = Math.max(...appearances);
    const average = appearances.length ? appearances.reduce((sum, value) => sum + value, 0) / appearances.length : 0;
    const margins = matches.flatMap(match => match.score?.margins ?? []);
    const central = new URLSearchParams(params);
    central.delete('tab');
    return <section className="analytics-stack" aria-label="Group analytics">
        {embedded && <Link className="analytics-link" to={'/analytics/groups/' + groupId + '?' + central}>View in Analytics</Link>}
        {embedded && <FilterBar />}
        <MetricStrip items={[
            ['players', 'Active players', players.length], ['matches', 'Matches', matches.length, hosted + ' tournament · ' + (matches.length - hosted) + ' casual'],
            ['pairs', 'Distinct pairs', distinctPairs],
            ['close', 'Close sets', percentage(margins.filter(margin => margin <= 2).length, margins.length), margins.length + ' scored sets'],
        ]} />
        <div className="analytics-grid">
            <AnalyticsCard title="Weekly matches" description={'Last ' + weeks + ' weeks · Mondays in UTC'}
                action={<div className="analytics-chart-key"><span>Tournament</span><span>Casual</span></div>}>
                <div className="analytics-scroll"><div className="analytics-weeks stacked">
                    {series.map(week => <button className="analytics-week" key={week.date.toISOString()} aria-pressed={selectedWeek === week}
                        onClick={() => setParams(previous => {
                            const next = new URLSearchParams(previous);
                            if (selectedWeek === week) next.delete('week');
                            else next.set('week', week.date.toISOString());
                            return next;
                        }, { preventScrollReset: true })}>
                        <span>{week.casual + week.tournaments}</span>
                        <div className="analytics-column" role="img" aria-label={week.tournaments + ' tournament and ' + week.casual + ' casual matches'}>
                            <i style={{ height: (100 * week.tournaments / peak) + '%' }} /><i style={{ height: (100 * week.casual / peak) + '%' }} />
                        </div>
                        <small>{shortDate(week.date)}</small>
                    </button>)}
                </div></div>
            </AnalyticsCard>
            <AnalyticsCard title="Participation" description="Matches per active player">
                {appearances.length ? <div className="analytics-stack">
                    <Meter label="Most played" count={max} total={max} detail={max} />
                    <Meter label="Group average" count={average} total={max} detail={average.toFixed(1)} color="#15bda1" />
                    <Meter label="Fewest played" count={min} total={max} detail={min} color="#9ba6bd" />
                    <p className="analytics-note">The gap is {max - min} matches.</p>
                </div> : <p className="analytics-muted">No completed results in this selection.</p>}
            </AnalyticsCard>
        </div>
        {selectedWeek && <AnalyticsCard title={'Week of ' + shortDate(selectedWeek.date)}>
            <MatchResults matches={matches.filter(match => timestamp(match) >= selectedWeek.date.getTime() &&
                timestamp(match) < selectedWeek.date.getTime() + 604800000).reverse()} />
        </AnalyticsCard>}
        <AnalyticsCard title="Player breakdown" description="Select a player to see their results"
            action={<div className="analytics-segments"><button aria-pressed={sort === 'matches'} onClick={() => changeSort('matches')}>Played</button>
                <button aria-pressed={sort === 'rate'} onClick={() => changeSort('rate')}>Win %</button></div>}>
            <div className="analytics-scroll"><table className="analytics-table">
                <thead><tr><th>Player</th><th>Played</th><th>Partners</th><th>W–L</th><th>Win %</th><th>Point share</th><th>Last 5</th></tr></thead>
                <tbody>{players.map(({ player, played, wins, partners }) => {
                    const record = playerRecord(matches, player.id);
                    return <tr key={player.id}>
                        <td><Link className="analytics-person" to={playerPath(player.id, scoped)}><Avatar player={player} />{playerDisplayName(player)}</Link></td>
                        <td>{played}</td><td>{partners.size}</td><td>{wins}–{played - wins}</td><td>{percentage(wins, played)}</td>
                        <td>{rate(record.pointRate)}</td><td><Form results={record.outcomes.slice(-5)} /></td>
                    </tr>;
                })}</tbody>
            </table></div>
            {!players.length && <p className="analytics-muted">No completed results in this selection.</p>}
        </AnalyticsCard>
    </section>;
}
