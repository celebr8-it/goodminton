/**
 * Roster Service
 * Players, and who is playing in a tournament.
 *
 * Groups are gone from the app, but the database still files every
 * tournament under a group and its access rules are built on that: the
 * group's owner manages the tournament, and only group members can be put
 * in teams. So each new tournament gets a private group of its own, and that
 * group's members are the tournament's roster. Nobody sees these groups.
 *
 * Roster rows: role 'member' = playing. The organiser always has a row (the
 * database requires it to make teams); 'admin' means organising only.
 */

import { supabase } from "../lib/supabase";
import { markAfter } from "../lib/dataEvents";
import { eventsFromRows } from "../lib/roster";
import { tidyName } from "../lib/playerSearch";

const PLAYING = "member";
const ORGANISING = "admin";

export class RosterService {
  /** Every player, A–Z */
  static async getPlayers() {
    const { data, error } = await supabase
      .from("players")
      .select("id, full_name, email")
      .order("full_name", { ascending: true });
    if (error) throw error;
    return data || [];
  }

  /**
   * Add a player who has no account yet. Their stats join up if they sign up
   * later with an account an admin links to this player.
   * The database only lets the admin account create players.
   */
  static async createPlayer(name) {
    const fullName = tidyName(name);
    if (fullName.length < 2) throw new Error("Type at least two letters for the name");
    const { data, error } = await supabase
      .from("players")
      .insert([{ id: crypto.randomUUID(), full_name: fullName }])
      .select("id, full_name, email")
      .single();
    if (error) {
      if (error.code === "42501") throw new Error("Only the admin account can add new players.");
      throw error;
    }
    return data;
  }

  /**
   * Recent tournaments with who played, newest first, for the regulars list
   * and "same players as last time".
   */
  static async getRecentEvents(limit = 10) {
    const { data, error } = await supabase
      .from("tournaments")
      .select("id, name, created_at, group_id, scoring_type, win_points, max_sets, deuce, point_cap, teams(team_members(player_id))")
      .eq("archived", false)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    const rows = data || [];

    // Events without teams yet: fall back to their roster
    const bare = rows.filter((t) => !(t.teams || []).some((team) => team.team_members?.length));
    const rosterByGroup = new Map();
    if (bare.length) {
      const { data: members, error: rosterError } = await supabase
        .from("group_members")
        .select("group_id, player_id, role")
        .in("group_id", bare.map((t) => t.group_id))
        .eq("role", PLAYING);
      if (rosterError) throw rosterError;
      (members || []).forEach((m) => {
        if (!rosterByGroup.has(m.group_id)) rosterByGroup.set(m.group_id, []);
        rosterByGroup.get(m.group_id).push(m.player_id);
      });
    }
    return eventsFromRows(rows, rosterByGroup);
  }

  /** Players on a tournament's roster (playing only) */
  static async getRoster(groupId) {
    const { data, error } = await supabase
      .from("group_members")
      .select("role, players(id, full_name, email, avatar_url)")
      .eq("group_id", groupId)
      .eq("role", PLAYING);
    if (error) throw error;
    return (data || []).map((m) => m.players).filter(Boolean);
  }

  /**
   * Put players on a roster. The organiser's own row can't be updated in
   * place (no update rule), so it is swapped from organising to playing.
   */
  static async addToRoster(groupId, playerIds, ownerId) {
    const ids = [...new Set(playerIds)];
    if (!ids.length) return;
    if (ownerId && ids.includes(ownerId)) {
      await this.#setOwnerRole(groupId, ownerId, PLAYING);
    }
    const others = ids.filter((id) => id !== ownerId);
    if (!others.length) return;
    const { error } = await supabase
      .from("group_members")
      .upsert(
        others.map((id) => ({ group_id: groupId, player_id: id, role: PLAYING })),
        { onConflict: "group_id,player_id", ignoreDuplicates: true }
      );
    if (error) throw error;
  }

  /** Take a player off a roster. The organiser stays on as organiser. */
  static async removeFromRoster(groupId, playerId, ownerId) {
    if (playerId === ownerId) {
      await this.#setOwnerRole(groupId, ownerId, ORGANISING);
      return;
    }
    const { error } = await supabase
      .from("group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("player_id", playerId);
    if (error) throw error;
  }

  static async #setOwnerRole(groupId, ownerId, role) {
    const { error: deleteError } = await supabase
      .from("group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("player_id", ownerId);
    if (deleteError) throw deleteError;
    const { error } = await supabase
      .from("group_members")
      .insert([{ group_id: groupId, player_id: ownerId, role }]);
    if (error) throw error;
  }

  /**
   * The private group behind a new tournament, with its roster.
   * @returns {Promise<Object>} the group
   */
  static async createTournamentGroup({ name, ownerId, playerIds }) {
    const { data: group, error } = await supabase
      .from("groups")
      .insert([{ name, owner_id: ownerId }])
      .select()
      .single();
    if (error) throw error;

    try {
      const ids = [...new Set(playerIds)];
      const rows = [
        { group_id: group.id, player_id: ownerId, role: ids.includes(ownerId) ? PLAYING : ORGANISING },
        ...ids.filter((id) => id !== ownerId).map((id) => ({ group_id: group.id, player_id: id, role: PLAYING })),
      ];
      const { error: membersError } = await supabase.from("group_members").insert(rows);
      if (membersError) throw membersError;
      return group;
    } catch (err) {
      await supabase.from("groups").delete().eq("id", group.id);
      throw err;
    }
  }

  /**
   * Delete a tournament's private group once nothing else uses it. Only
   * groups made for that tournament (same name) go; older hand-made groups
   * and any group still holding tournaments or matches are left alone.
   */
  static async cleanUpGroup(groupId, tournamentName) {
    const [{ data: group }, { count: tournaments }, { count: matches }] = await Promise.all([
      supabase.from("groups").select("id, name").eq("id", groupId).maybeSingle(),
      supabase.from("tournaments").select("id", { count: "exact", head: true }).eq("group_id", groupId),
      supabase.from("matches").select("id", { count: "exact", head: true }).eq("group_id", groupId),
    ]);
    if (group && group.name === tournamentName && tournaments === 0 && matches === 0) {
      await supabase.from("groups").delete().eq("id", groupId);
    }
  }
}

// Any write refreshes cached season stats (table, titles, recaps)
markAfter(RosterService, [
  "createPlayer",
  "addToRoster",
  "removeFromRoster",
  "createTournamentGroup",
]);
