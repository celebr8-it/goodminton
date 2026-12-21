import { MATCH_STAGE } from './constants.js';

export function compareStanding(a, b) {
  if (b.points !== a.points) return b.points - a.points;
  if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;

  const aSetDiff = a.setsWon - a.setsLost;
  const bSetDiff = b.setsWon - b.setsLost;
  if (bSetDiff !== aSetDiff) return bSetDiff - aSetDiff;

  const aPointDiff = a.pointsWon - a.pointsLost;
  const bPointDiff = b.pointsWon - b.pointsLost;
  return bPointDiff - aPointDiff;
}

export function leagueStandings(teams, allMatches) {
  // Only league games count towards the table; playoffs are knockout
  const matches = allMatches.filter((m) => m.stage !== MATCH_STAGE.PLAYOFF);

  // Initialize standings
  const standings = teams.map((team) => ({
    team,
    matchesPlayed: 0,
    matchesWon: 0,
    matchesLost: 0,
    setsWon: 0,
    setsLost: 0,
    pointsWon: 0,
    pointsLost: 0,
    points: 0, // Win = 2 points, Draw = 1 point (if applicable)
  }));

  const standingsMap = new Map(standings.map((s) => [s.team.id, s]));

  // Process completed matches
  matches.forEach((match) => {
    if (!match.winner_team_id) return; // Skip incomplete matches

    const teamAStats = standingsMap.get(match.team_a_id);
    const teamBStats = standingsMap.get(match.team_b_id);

    if (!teamAStats || !teamBStats) return;

    // Count matches
    teamAStats.matchesPlayed++;
    teamBStats.matchesPlayed++;

    // Calculate set scores
    let teamASets = 0;
    let teamBSets = 0;
    let teamAPoints = 0;
    let teamBPoints = 0;

    match.match_sets?.forEach((set) => {
      teamAPoints += set.score_team_a;
      teamBPoints += set.score_team_b;

      if (set.score_team_a > set.score_team_b) {
        teamASets++;
      } else if (set.score_team_b > set.score_team_a) {
        teamBSets++;
      }
    });

    teamAStats.setsWon += teamASets;
    teamAStats.setsLost += teamBSets;
    teamAStats.pointsWon += teamAPoints;
    teamAStats.pointsLost += teamBPoints;

    teamBStats.setsWon += teamBSets;
    teamBStats.setsLost += teamASets;
    teamBStats.pointsWon += teamBPoints;
    teamBStats.pointsLost += teamAPoints;

    // Award match win
    if (match.winner_team_id === match.team_a_id) {
      teamAStats.matchesWon++;
      teamAStats.points += 2;
      teamBStats.matchesLost++;
    } else {
      teamBStats.matchesWon++;
      teamBStats.points += 2;
      teamAStats.matchesLost++;
    }
  });

  // Sort standings: Points > Matches Won > Set Difference > Point Difference
  return standings.sort(compareStanding);
}
