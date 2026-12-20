import { rate, playerPath, comparePath } from './helpers';
import { Link, useLocation } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { playerRecord, playerSide, ratio, relationships } from '../../lib/playerAnalytics';
import { playerDisplayName } from '../../lib/names';
import { AnalyticsCard, Avatar, Form, LineChart, MatchResults, Meter, MetricStrip } from './AnalyticsUI';

function Pressure({ record, player, extra }) {
    return <AnalyticsCard title="Under pressure" description={`Results for ${playerDisplayName(player)}’s side`}>
        <div className="analytics-stack">
            {[['Close sets won', record.close], ['Deciders won', record.deciders], ['Wins after losing set 1', record.comebacks]]
                .map(([label, [wins, total]]) => <Meter key={label} label={label} count={wins} total={total}
                    detail={total ? `${wins} / ${total} · ${rate(ratio(wins, total))}` : 'No eligible results'} />)}
            <p className="analytics-note">Close sets finish within two points. Deciders and comebacks use multi-set results.</p>
            {extra}
        </div>
    </AnalyticsCard>;
}

function Relationships({ title, rows, playerId, together, search }) {
    const rowList = list => <ul className="analytics-people">{list.map(({ player, n, w }) => <li key={player.id}>
        <Link to={comparePath(playerId, player.id, together, search)}>
            <Avatar player={player} /><div><strong>{playerDisplayName(player)}</strong><small>{w}W · {n - w}L{n < 5 && ' · Small sample'}</small></div>
            <progress max={n} value={w} aria-label="Win rate" style={{ '--meter': together ? 'var(--mint)' : 'var(--violet)' }} />
            <span>{rate(w / n)}</span>
        </Link>
    </li>)}</ul>;
    return <AnalyticsCard title={title} description="Most frequent first">
        {rows.length ? rowList(rows.slice(0, 4)) : <p className="analytics-muted">No results in this selection.</p>}
        {rows.length > 4 && <details><summary>See more</summary>{rowList(rows.slice(4))}</details>}
    </AnalyticsCard>;
}

export function PlayerDashboard({ player, matches }) {
    const { search } = useLocation();
    const record = playerRecord(matches, player.id);
    const partners = relationships(record.matches, player.id, true);
    const opponents = relationships(record.matches, player.id, false);
    const favourite = partners[0];
    const recent = record.outcomes.slice(-10);
    const trend = record.outcomes.slice(-20).flatMap((_, index, results) =>
        index < 4 ? [] : [results.slice(index - 4, index + 1).filter(Boolean).length * 20]);
    return <div className="analytics-stack">
        <section className="analytics-banner analytics-player-hero">
            <div>
                <div className="analytics-person"><Avatar player={player} /><div><span>Player profile</span><h2>{playerDisplayName(player)}</h2></div></div>
                {recent.length > 0 && <><p>Last {recent.length} matches · Latest on right</p><Form results={recent} /></>}
            </div>
            <div className="analytics-trend">
                {trend.length ? <><small>Rolling win rate · 5 matches · <strong>{trend.at(-1)}%</strong></small><LineChart values={trend} label="Rolling win rate in percent" /></>
                    : <small>Five matches are needed for a rolling win rate.</small>}
            </div>
        </section>
        {!record.n ? <AnalyticsCard title="No results in this selection" description="Change the period, group, or match type to see more results." /> : <>
            <MetricStrip items={[
                ['matches', 'Matches', record.n, `${record.w} wins · ${record.l} losses`],
                ['wins', 'Win rate', rate(record.win), `Last 5 · ${rate(record.n >= 5 ? trend.at(-1) / 100 : null)}`],
                ['sets', 'Sets won', rate(record.setRate), `${record.sw} won · ${record.sl} lost`],
                ['close', 'Point share', rate(record.pointRate), `${record.pf} for · ${record.pa} against`],
            ]} />
            {favourite && <div className="card analytics-favourite">
                <Avatar player={favourite.player} />
                <div><small><Heart size={14} /> Favourite partner</small><h3>{playerDisplayName(favourite.player)}</h3>
                    <p>{favourite.n} together · {favourite.w}W–{favourite.n - favourite.w}L · {rate(favourite.w / favourite.n)} win rate{favourite.n < 5 && ' · Small sample'}</p></div>
                <Link to={comparePath(player.id, favourite.player.id, true, search)}>View partnership</Link>
            </div>}
            <div className={partners.length ? 'analytics-grid equal' : 'analytics-stack'}>
                {partners.length > 0 && <Relationships title="Doubles partners" rows={partners} playerId={player.id} together search={search} />}
                <Relationships title="Opponents" rows={opponents} playerId={player.id} search={search} />
            </div>
            <div className="analytics-grid">
                <AnalyticsCard title="Recent matches" description="Latest recorded results first">
                    <MatchResults matches={record.matches.slice(-5).reverse()} playerId={player.id} />
                    {record.n > 5 && <details><summary>Older matches</summary><MatchResults matches={record.matches.slice(0, -5).reverse()} playerId={player.id} /></details>}
                </AnalyticsCard>
                <Pressure record={record} player={player} />
            </div>
        </>}
    </div>;
}

export function CompareDashboard({ player, rival, together, matches }) {
    const { search } = useLocation();
    const joint = matches.filter(match => {
        const left = playerSide(match, player.id), right = playerSide(match, rival.id);
        return left && right;
    });
    const sameSide = match => playerSide(match, player.id) === playerSide(match, rival.id);
    const record = playerRecord(joint.filter(match => sameSide(match) === together), player.id);
    const other = playerRecord(joint.filter(match => sameSide(match) !== together), player.id);
    return <div className="analytics-stack">
        <section className="analytics-banner analytics-duel">
            {[player, rival].map(person => <div key={person.id}>
                <Avatar player={person} /><h2>{playerDisplayName(person)}</h2>
                <Link to={playerPath(person.id, search)}>Profile</Link>
            </div>)}
            <div className="analytics-duel-score"><small>{together ? 'Pair record' : 'Match wins'}</small>
                <strong>{record.w} – {record.l}</strong>{record.n > 0 && <progress value={record.w} max={record.n} aria-label="Matches won" />}<span>{together ? 'Wins · Losses' : record.n + ' meetings'}</span></div>
        </section>
        {!record.n ? <AnalyticsCard title={together ? 'No matches together' : 'No meetings'} /> : <>
            <MetricStrip items={[
                ['wins', together ? 'Pair win rate' : 'Win rate', rate(record.win), `${record.w} of ${record.n} matches`],
                ['sets', 'Sets won', record.sw, `${record.sl} lost`],
                ['close', 'Point share', rate(record.pointRate), `${record.pf} for · ${record.pa} against`],
                ['activity', 'Point difference', record.pd, `${record.sw + record.sl} scored sets`],
            ]} />
            <div className="analytics-grid">
                <AnalyticsCard title="Match history" description={`${playerDisplayName(player)}’s side shown first`}>
                    <MatchResults matches={[...record.matches].reverse()} playerId={player.id} />
                </AnalyticsCard>
                <Pressure record={record} player={player} extra={other.n > 0 && <Link className="analytics-link"
                    to={comparePath(player.id, rival.id, !together, search)}>{together ? 'Against' : 'Together'} · {other.w}W–{other.l}L</Link>} />
            </div>
        </>}
    </div>;
}
