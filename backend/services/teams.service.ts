import { pool } from "../database.js";

import type { Team } from "../types/types.js";

export async function getTeamsFromTournament(
  tournamentId: number,
  userId?: number,
) {
  if (userId) {
    const teamsResult = await pool.query(
      `
            SELECT tt.*, t.status
            FROM tournament_teams tt
            INNER JOIN tournaments t
            ON t.id = tt.tournament_id
            WHERE t.id = $1
            AND t.owner_id = $2
        `,
      [tournamentId, userId],
    );

    return teamsResult.rows;
  } else {
    const teamsResult = await pool.query(
      `
        SELECT * FROM tournament_teams WHERE tournament_id = $1
        `,
      [tournamentId],
    );

    return teamsResult.rows;
  }
}

export async function insertTeamToTournament(
  tournamentId: number,
  team: Team,
  userId: number,
) {
  console.log(team);
  await pool.query(
    `
      INSERT INTO tournament_teams (name, acronym, tournament_id, logo_url)
      VALUES ($1, $2, $3, $4)
    `,
    [team.teamName, team.acronym, tournamentId, team.image_url],
  );
}

export async function getTeamFromTournament(
  tournamentId: number,
  teamId: number,
) {
  const teamResult = await pool.query(
    `
      SELECT tournament_teams.*, tournaments.status
      FROM tournaments
      INNER JOIN tournament_teams
      ON tournament_teams.tournament_id = tournaments.id
      WHERE tournament_teams.id = $1
      AND tournament_teams.tournament_id = $2

    `,
    [teamId, tournamentId],
  );

  return teamResult.rows[0];
}

export async function deleteTeamFromTournament(
  teamId: number,
  tournamentId: number,
) {
  await pool.query(
    `
      DELETE FROM tournament_teams
      WHERE id = $1
      AND tournament_id = $2   
    `,
    [teamId, tournamentId],
  );
}
