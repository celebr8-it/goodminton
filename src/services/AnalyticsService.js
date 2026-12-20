import { supabase } from '../lib/supabase';
import { TournamentService } from './TournamentService';

const size = 200;
export async function readPages(buildQuery) {
    const rows = [];
    for (let from = 0; ; from += size) {
        const { data, error } = await buildQuery().range(from, from + size - 1);
        if (error) throw error;
        rows.push(...data);
        if (data.length < size) return rows;
    }
}

export async function getAnalyticsGroups(userId) {
    const [memberships, owned] = await Promise.all([
        readPages(() => supabase.from('group_members')
            .select('group_id, groups(id, name)').eq('player_id', userId).order('group_id')),
        readPages(() => supabase.from('groups').select('id, name').eq('owner_id', userId).order('id')),
    ]);
    const groups = [...memberships.map(row => row.groups).filter(Boolean), ...owned];
    return [...new Map(groups.map(group => [group.id, group])).values()]
        .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getAnalyticsTournaments(groups) {
    const batches = [];
    for (let start = 0; start < groups.length; start += 40) {
        const groupIds = groups.slice(start, start + 40).map(group => group.id);
        batches.push(readPages(() => supabase.from('tournaments')
            .select('id, name, group_id, status, created_at, archived, scoring_type, win_points, max_sets, deuce, point_cap')
            .in('group_id', groupIds).order('id')));
    }
    const rows = (await Promise.all(batches)).flat();
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
}

const setFields = 'match_sets(set_number, score_team_a, score_team_b)';
const matchFields = 'id, tournament_id, group_id, status, team_a_id, team_b_id, winner_team_id, stage, round_size, match_order, created_at, end_time, scoring_type, win_points, max_sets, deuce, point_cap';
const teamFields = 'id, name, team_members(player_id, players(id, full_name, avatar_url))';

export async function getTournamentAnalytics(tournament) {
    const id = tournament.id;
    const [teams, matches] = await Promise.all([
        readPages(() => supabase.from('teams').select(teamFields).eq('tournament_id', id).order('name').order('id')),
        readPages(() => supabase.from('matches').select(matchFields + ', ' + setFields)
            .eq('tournament_id', id).order('match_order', { nullsFirst: false }).order('created_at').order('id')),
    ]);
    const standings = await TournamentService.calculateStandings(id, { teams, matches });
    return { tournament, teams, matches, standings };
}

const matchWithPlayers = [
    matchFields, setFields,
    `team_a:teams!matches_team_a_id_fkey(${teamFields})`,
    `team_b:teams!matches_team_b_id_fkey(${teamFields})`,
].join(', ');

export async function getGroupAnalytics(groupId, tournaments) {
    return getAnalyticsMatches([groupId], tournaments.filter(item => item.group_id === groupId));
}

export async function getAnalyticsMatches(groupIds, tournaments) {
    const read = () => supabase.from('matches').select(matchWithPlayers)
        .not('winner_team_id', 'is', null).order('id');
    const queries = [];
    for (let start = 0; start < groupIds.length; start += 40) {
        const ids = groupIds.slice(start, start + 40);
        queries.push(readPages(() => read().in('group_id', ids).is('tournament_id', null)));
    }
    for (let start = 0; start < tournaments.length; start += 40) {
        const ids = tournaments.slice(start, start + 40).map(tournament => tournament.id);
        queries.push(readPages(() => read().in('tournament_id', ids)));
    }
    const rows = (await Promise.all(queries)).flat();
    return [...new Map(rows.map(row => [row.id, row])).values()];
}

export async function getAnalyticsDataset(userId) {
    const groups = await getAnalyticsGroups(userId);
    const tournaments = await getAnalyticsTournaments(groups);
    const queries = [];
    for (let start = 0; start < groups.length; start += 40) {
        const ids = groups.slice(start, start + 40).map(group => group.id);
        queries.push(readPages(() => supabase.from('group_members')
            .select('group_id, player_id, players(id, full_name, avatar_url)')
            .in('group_id', ids).order('group_id').order('player_id')));
    }
    const [matches, memberships, self] = await Promise.all([
        getAnalyticsMatches(groups.map(group => group.id), tournaments),
        Promise.all(queries),
        supabase.from('players').select('id, full_name, avatar_url').eq('id', userId).maybeSingle(),
    ]);
    if (self.error) throw self.error;
    return { groups, tournaments, matches, memberships: memberships.flat(), self: self.data };
}
