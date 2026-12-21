/**
 * Season data access — the only file in features/stats that talks to Supabase.
 *
 * fetchSeasonRaw(year) returns every non-archived tournament created in that
 * calendar year with its teams, decided matches (with sets) and the players
 * involved. Requests are paginated so the result stays correct past
 * Supabase's 1000-row default limit.
 */

import { supabase } from '../../lib/supabase';

const PAGE = 1000;

async function selectAll(buildQuery) {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await buildQuery().range(from, from + PAGE - 1);
        if (error) throw error;
        rows.push(...(data || []));
        if (!data || data.length < PAGE) return rows;
    }
}

const chunk = (list, size) => {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
};

export async function fetchSeasonRaw(year, client = supabase) {
    const start = new Date(Date.UTC(year, 0, 1)).toISOString();
    const end = new Date(Date.UTC(year + 1, 0, 1)).toISOString();

    const tournaments = await selectAll(() =>
        client
            .from('tournaments')
            .select('id, name, created_at, group_id, status')
            .eq('archived', false)
            .gte('created_at', start)
            .lt('created_at', end)
            .order('created_at', { ascending: true })
    );

    if (tournaments.length === 0) {
        return { year, tournaments, teams: [], matches: [], players: [] };
    }

    const ids = tournaments.map((t) => t.id);
    const teams = [];
    const matches = [];
    // Keep `in (...)` lists short enough for the URL
    for (const part of chunk(ids, 50)) {
        const [teamRows, matchRows] = await Promise.all([
            selectAll(() =>
                client
                    .from('teams')
                    .select('id, tournament_id, name, team_members(player_id)')
                    .in('tournament_id', part)
                    .order('id')
            ),
            selectAll(() =>
                client
                    .from('matches')
                    .select('id, tournament_id, team_a_id, team_b_id, winner_team_id, stage, round_size, bracket_slot, created_at, match_sets(set_number, score_team_a, score_team_b)')
                    .in('tournament_id', part)
                    .not('winner_team_id', 'is', null)
                    .order('id')
            ),
        ]);
        teams.push(...teamRows);
        matches.push(...matchRows);
    }

    const playerIds = [...new Set(teams.flatMap((t) => (t.team_members || []).map((tm) => tm.player_id)))];
    const players = [];
    for (const part of chunk(playerIds, 100)) {
        const rows = await selectAll(() =>
            client.from('players').select('id, full_name, email, avatar_url').in('id', part).order('id')
        );
        players.push(...rows);
    }

    return { year, tournaments, teams, matches, players };
}
