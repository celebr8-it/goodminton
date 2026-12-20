import { playerPath } from '../components/analytics/helpers';
import { createElement, useCallback, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Activity, BarChart3, Layers3, Swords, Trophy, UserRound, Users } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useAnalyticsRead } from '../hooks/useAnalyticsRead';
import { buildPlayerRows, filterResults, prepareAnalytics, relationships } from '../lib/playerAnalytics';
import { playerDisplayName } from '../lib/names';
import { getAnalyticsDataset, getAnalyticsGroups, getAnalyticsTournaments, getTournamentAnalytics } from '../services/AnalyticsService';
import TournamentDashboard from '../components/analytics/TournamentDashboard';
import GroupDashboard from '../components/analytics/GroupDashboard';
import { CompareDashboard, PlayerDashboard } from '../components/analytics/PlayerDashboard';
import { FilterBar } from '../components/analytics/AnalyticsUI';
import Leaderboard from '../components/analytics/Leaderboard';
import Overview from '../components/analytics/Overview';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

const tabs = [
    ['overview', 'Overview', '', Activity], ['leaderboard', 'Leaderboard', '/leaderboard', Layers3],
    ['tournaments', 'Tournament', '/tournaments', Trophy], ['players', 'Player', '/players', UserRound],
    ['compare', 'Head-to-head', '/compare', Swords], ['groups', 'Group', '/groups', Users],
];

export default function Analytics({ section = 'overview', profile = false }) {
    const { user } = useAuth();
    const { tournamentId: eventParam, groupId: groupParam, playerId } = useParams();
    const [params, setParams] = useSearchParams();
    const navigate = useNavigate();
    const userId = user.id;
    const scope = ['groups', 'tournaments'].includes(section) ? section : 'history';
    const scoped = scope !== 'history';
    const load = useCallback(async () => {
        if (scope === 'history') return prepareAnalytics(await getAnalyticsDataset(userId));
        const groups = await getAnalyticsGroups(userId);
        const tournaments = scope === 'tournaments' ? await getAnalyticsTournaments(groups) : [];
        return { groups, tournaments };
    }, [userId, scope]);
    const catalog = useAnalyticsRead(userId + '/' + scope, load);
    const data = catalog.data;
    const tournamentId = eventParam ?? (section === 'tournaments' ? data?.tournaments[0]?.id : undefined);
    const groupId = groupParam ?? params.get('group') ?? data?.groups[0]?.id;
    const selected = data?.tournaments.find(item => item.id === tournamentId);
    const loadTournament = useCallback(() => getTournamentAnalytics(selected), [selected]);
    const recap = useAnalyticsRead(selected ? userId + '/' + selected.id : null, loadTournament);
    const type = section === 'leaderboard' ? 'tournaments' : 'all';
    const search = params.toString();
    const resultFilters = new URLSearchParams({
        group: params.get('group') ?? '', weeks: params.get('weeks') ?? '12', type: params.get('type') ?? type,
    }).toString();
    const matches = useMemo(() => data?.matches ? filterResults(data.matches, new URLSearchParams(resultFilters)) : [],
        [data, resultFilters]);
    const players = useMemo(() => data?.players && ['overview', 'leaderboard'].includes(section)
        ? buildPlayerRows(matches, data.players) : [], [data, matches, section]);
    const error = catalog.error || recap.error;

    function update(key, value) {
        setParams(previous => {
            const next = new URLSearchParams(previous);
            if (value) next.set(key, value); else next.delete(key);
            return next;
        }, { preventScrollReset: true });
    }

    let body, controls;
    if (catalog.loading || recap.loading) body = <LoadingSpinner />;
    else if (error) body = <EmptyState icon={BarChart3} title="Could not load analytics"
        action={<button className="btn-secondary" onClick={catalog.error ? catalog.retry : recap.retry}>Retry</button>} />;
    else if (data && scoped) {
        const tournamentView = section === 'tournaments';
        const options = tournamentView ? data.tournaments : data.groups;
        const id = tournamentView ? tournamentId : groupId;
        const selection = options.find(option => option.id === id);
        controls = <label className="analytics-select analytics-picker">{tournamentView ? 'Tournament' : 'Group'}
                <select value={selection?.id ?? ''} onChange={event => {
                    const next = new URLSearchParams(params);
                    if (!tournamentView) {
                        next.delete('group');
                        next.delete('week');
                    }
                    navigate('/analytics/' + section + '/' + event.target.value + (next.size ? '?' + next : ''));
                }}>
                    <option value="" disabled>Select {tournamentView ? 'a tournament' : 'a group'}</option>
                    {options.map(option => <option key={option.id} value={option.id}>{option.name}{option.archived ? ' · Archived' : ''}</option>)}
                </select>
            </label>;
        if (!tournamentView) controls = <FilterBar extra={controls} />;
        body = <>
            {recap.data ? <><TournamentDashboard {...recap.data} /><Link className="analytics-link" to={'/tournaments/' + tournamentId + '?tab=analytics'}>Open Tournament Detail</Link></>
                : selection && !tournamentView ? <><GroupDashboard groups={data.groups} groupId={groupId} /><Link className="analytics-link" to={'/groups/' + groupId + '?tab=analytics&' + search}>Open Group Detail</Link></>
                    : <EmptyState icon={BarChart3} title={id ? 'Selection unavailable' : options.length ? 'Select an event or group above' : 'No results available'} />}
        </>;
    } else if (data) {
        const people = data.players;
        const id = section === 'compare' ? params.get('player') : playerId;
        const player = people.find(person => person.id === (id ?? userId)) ?? (!id && !profile ? people[0] : null);
        const rivalId = params.get('rival');
        const together = params.get('mode') === 'together';
        const suggested = section === 'compare' && player && !rivalId
            ? relationships(matches, player.id, together)[0]?.player : null;
        const rival = suggested ?? people.find(person => person.id !== player?.id && (!rivalId || person.id === rivalId));
        const switchMode = mode => {
            if (!player || !rival) return update('mode', mode);
            const next = new URLSearchParams(params);
            next.set('player', player.id);
            next.set('rival', rival.id);
            next.set('mode', mode);
            setParams(next, { preventScrollReset: true });
        };
        const playerPicker = !profile && ['players', 'compare'].includes(section) && <label>Player
            <select value={player?.id ?? ''} onChange={event => section === 'compare'
                ? update('player', event.target.value) : navigate(playerPath(event.target.value, search, true))}>
                <option value="" disabled>Select a player</option>
                {people.map(person => <option key={person.id} value={person.id}>{playerDisplayName(person)}</option>)}
            </select>
        </label>;
        const rivalPicker = section === 'compare' && <label>Compare with
            <select value={rival?.id ?? ''} onChange={event => update('rival', event.target.value)}>
                <option value="">Most frequent</option>
                {people.filter(person => person.id !== player?.id).map(person => <option key={person.id} value={person.id}>{playerDisplayName(person)}</option>)}
            </select>
        </label>;
        controls = <FilterBar groups={data.groups} defaultType={type} extra={<>{playerPicker}{rivalPicker}</>} />;
        body = <>
            {profile && player && <Link className="analytics-link" to={playerPath(player.id, search, true)}>View in Analytics</Link>}
            {section === 'overview' && <Overview matches={matches} players={players} groups={data.groups} />}
            {section === 'leaderboard' && <Leaderboard key={resultFilters} rows={players} />}
            {section === 'players' && (player ? <PlayerDashboard player={player} matches={matches} />
                : <EmptyState title="Player profile unavailable" description="Choose a player from your groups." />)}
            {section === 'compare' && <>
                <div className="analytics-segments">
                    <button aria-pressed={!together} onClick={() => switchMode('against')}>Against</button>
                    <button aria-pressed={together} onClick={() => switchMode('together')}>Together</button>
                </div>
                {player && rival ? <CompareDashboard player={player} rival={rival} together={together} matches={matches} />
                    : <EmptyState title="Select two players to compare" />}
            </>}
        </>;
    }

    return <div className="analytics-stack">
        <header className="analytics-heading"><div><h1 className="page-title">{profile ? 'Player profile' : 'Analytics'}</h1>
            <p className="page-subtitle">Results from your groups</p></div>{controls}</header>
        {!profile && <nav className="tabs analytics-tabs" aria-label="Analytics pages">
            {tabs.map(([key, label, path, Icon]) => {
                const filters = new URLSearchParams(search);
                if (section === 'groups' && groupParam) filters.set('group', groupParam);
                for (const name of ['q', 'min', 'sort', 'dir', 'columns', 'rival', 'mode', 'player', 'week']) filters.delete(name);
                return <Link key={key} to={'/analytics' + path + (filters.size ? '?' + filters : '')}
                    className={'tab ' + (section === key ? 'tab-active' : '')} aria-current={section === key ? 'page' : undefined}>
                    {createElement(Icon, { size: 16 })}{label}
                </Link>;
            })}
        </nav>}
        {body}
    </div>;
}
