import { pool } from "../database.js";

export async function getPlayersFromTeam(teamId: number, userId: number) {
  const playersResult = await pool.query(
    `
        SELECT tp.* FROM team_players tp
        INNER JOIN tournament_teams tt ON tt.id = tp.team_id
        INNER JOIN tournaments t ON t.id = tt.tournament_id
        WHERE tp.team_id = $1
        AND t.owner_id = $2
        `,
    [teamId, userId],
  );

  return playersResult.rows;
}

export async function insertTeamPlayer(
  teamId: number,
  userId: number,
  role: number,
  name: string,
) {
  const teamResult = await pool.query(
    `
        SELECT acronym FROM tournament_teams
        WHERE id = $1
        `,
    [teamId],
  );

  if (teamResult.rows.length === 0) {
    throw new Error("Team not found.");
  }

  const teamAcronym = teamResult.rows[0].acronym;
  const playerName = `${teamAcronym}_${name}`;

  const insertResult = await pool.query(
    `
        INSERT INTO team_players(name, role, team_id)
        VALUES ($1, $2, $3) RETURNING name
        `,
    [playerName, role, teamId],
  );

  return insertResult.rows[0];
}

export async function deletePlayer(teamId: number, playerId: number) {
  await pool.query(
    `
    DELETE FROM team_players
    WHERE id = $1
    AND team_id = $2
    `,
    [playerId, teamId],
  );
}
