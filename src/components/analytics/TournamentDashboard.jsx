import { Link } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { percentage, summarizeTournament } from '../../lib/analytics';
import { resolveFormat } from '../../lib/scoringFormat';
import { playerDisplayName, teamPlayers } from '../../lib/names';
import EmptyState from '../EmptyState';
import { AnalyticsCard, Form, MatchResults, Meter, MetricStrip } from './AnalyticsUI';
import { matchOrder } from '../../lib/playerAnalytics';
import { compareStanding } from '../../lib/leagueStandings';
import trophy from '../../assets/analytics-trophy.svg';

function TeamName({ team }) {
    if (!team) return 'Team';
    const players = teamPlayers(team);
    return <><strong>{team.name}</strong>{players.length > 0 && <small>{players.map((player, index) => <span key={player.id}>
        {index > 0 && ' & '}<Link to={'/players/' + player.id}>{playerDisplayName(player)}</Link>
    </span>)}</small>}</>;
}

export default function TournamentDashboard({ tournament, teams, matches, standings, embedded = false }) {
    const summary = summarizeTournament(matches, resolveFormat(tournament));
    const teamsById = new Map(teams.map(team => [team.id, team]));
    const finished = tournament.status === 'completed';
    const hasPlayoffs = matches.some(match => match.stage === 'playoff');
    const [leader, second] = standings;
    const tied = leader && second && compareStanding(leader, second) === 0;
    const champion = summary.final ? teamsById.get(summary.final.winner_team_id) : finished && !hasPlayoffs && !tied ? leader?.team : null;
    const metrics = [
        ['matches', 'Matches', summary.completed.length, summary.pending + ' remaining'],
        ['players', 'Players', new Set(teams.flatMap(team => teamPlayers(team).map(player => player.id))).size, teams.length + ' teams'],
        ['close', 'Close sets', percentage(summary.close, summary.sets), summary.close + ' of ' + summary.sets + ' sets'],
        ['deciders', 'Deciding sets', summary.deciders === null ? '—' : percentage(summary.deciders, summary.scored),
            summary.deciders === null ? 'Single-set format' : summary.deciders + ' of ' + summary.scored + ' scored matches'],
    ];
    if (!summary.completed.length) return <EmptyState icon={BarChart3} title="No completed results yet"
        description="Tournament analytics appear after the first match result is recorded." />;

    const ordered = [...summary.completed].sort(matchOrder);
    const results = ordered.map(match => {
        const team_a = teamsById.get(match.team_a_id);
        const team_b = teamsById.get(match.team_b_id);
        return { ...match, team_a, team_b, a: teamPlayers(team_a), b: teamPlayers(team_b),
            event: { name: match.stage === 'playoff' ? roundLabel(match.round_size) : 'League' } };
    }).reverse();
    const final = results.find(match => match.id === summary.final?.id);
    const wonA = final && final.winner_team_id === final.team_a_id;
    const score = [...(final?.match_sets ?? [])].sort((a, b) => a.set_number - b.set_number)
        .map(set => (wonA ? [set.score_team_a, set.score_team_b] : [set.score_team_b, set.score_team_a]).join('–')).join(', ');
    const runner = wonA ? final?.team_b : final?.team_a;
    const seed = standings.findIndex(row => row.team.id === champion?.id);
    const playoffs = results.filter(match => match.stage === 'playoff').sort((a,b) => a.round_size - b.round_size);
    return <section className="analytics-stack" aria-label="Tournament analytics">
        {embedded && <Link className="analytics-link" to={`/analytics/tournaments/${tournament.id}`}>View in Analytics</Link>}
        <div className="analytics-banner">
            <div>
                <span>{champion ? 'Tournament champion' : finished ? 'Completed tournament' : 'Tournament in progress'}</span>
                <h2>{champion?.name ?? tournament.name}</h2>
                {finished && !hasPlayoffs && tied && <p>First place is tied on the recorded league criteria.</p>}
                {champion && <p>{seed >= 0 && 'League rank #' + (seed + 1)}
                    {runner && <> · Beat {runner.name} in the final{score && ' · ' + score}</>}</p>}
                {final && <Link to={'/matches/' + final.id} state={embedded ? { returnTo: '/tournaments/' + tournament.id + '?tab=analytics' } : undefined}>View final</Link>}
                {!finished && !champion && <p>{summary.completed.length} matches complete · {summary.pending} remaining</p>}
            </div>
            <img className="analytics-trophy" src={trophy} alt="" />
        </div>
        <MetricStrip items={metrics} />
        <div className="analytics-grid">
            <AnalyticsCard title={finished ? 'League standings' : 'Provisional league standings'} description="Form shows the last five league results, latest on the right">
                <div className="analytics-scroll">
                    <table className="analytics-table">
                        <thead><tr><th>Team</th><th>W–L</th><th>± Sets</th><th>± Pts</th><th>Pts</th><th>Form</th></tr></thead>
                        <tbody>{standings.map(({ team, matchesWon, matchesLost, setsWon, setsLost, pointsWon, pointsLost, points }) =>
                            <tr key={team.id}><td><TeamName team={team} /></td><td>{matchesWon}–{matchesLost}</td>
                                <td>{setsWon - setsLost}</td><td>{pointsWon - pointsLost}</td><td><strong>{points}</strong></td>
                                <td><Form results={ordered.filter(match => match.stage !== 'playoff' &&
                                    [match.team_a_id, match.team_b_id].includes(team.id)).slice(-5).map(match => match.winner_team_id === team.id)} /></td></tr>)}</tbody>
                    </table>
                </div>
            </AnalyticsCard>
            <AnalyticsCard title="How close were the sets?" description={'Winning margin across ' + summary.sets + ' sets'}>
                {[[ '1–2 points', summary.close ], [ '3–5 points', summary.moderate, '#08bda3' ], [ '6+ points', summary.wide, '#a5b3cd' ]]
                    .map(([label, count, color]) => <Meter key={label} label={label} count={count} total={summary.sets} color={color}
                        detail={count + ' · ' + percentage(count, summary.sets)} />)}
                <p className="analytics-note">Score metrics cover {summary.scored} of {summary.completed.length} completed matches.</p>
            </AnalyticsCard>
        </div>
        <div className="analytics-grid">
            <AnalyticsCard title={playoffs.length ? 'Playoff results' : 'Match results'}>
                <MatchResults matches={playoffs.length ? playoffs : results} />
                {playoffs.length > 0 && results.length > playoffs.length && <details><summary>League results</summary>
                    <MatchResults matches={results.filter(match => match.stage !== 'playoff')} /></details>}
            </AnalyticsCard>
            <AnalyticsCard title="Tournament highlights" description="From matches with complete scores">
                {[['Comeback wins', summary.sweeps == null ? null : summary.comebacks], ['Straight-set wins', summary.sweeps],
                    ['Total points', summary.points]].map(([label, value]) => <div className="analytics-legend" key={label}>
                        {label}<strong>{summary.scored ? value ?? '—' : '—'}</strong>
                    </div>)}
            </AnalyticsCard>
        </div>
    </section>;
}

const roundLabel = round => ({ 2: 'Final', 4: 'Semi-final', 8: 'Quarter-final' })[round] ?? 'Playoff';
