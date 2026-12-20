import { pool } from "../database.js";
import { HttpError } from "../errors.js";
import { loadMatchSummary, syncMatchOutcome } from "./results.service.js";
import type { CreateHalfType, CreateGameType } from "../types/types.js";

export async function getMatchGames(matchId: number) {
  const res = await pool.query(
    `
        SELECT mg.*, m.map_name, m.map_img_url
        FROM match_games mg
        LEFT JOIN maps m ON m.id = mg.map_id
        WHERE mg.match_id = $1
        ORDER BY mg.game_number
        `,
    [matchId],
  );

  return res.rows;
}

export async function createGame(game: CreateGameType, matchId: number) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Same lock the draft and results use, so the checks below can't race.
    const locked = await client.query(
      `SELECT id FROM matches WHERE id = $1 FOR UPDATE`,
      [matchId],
    );
    if (locked.rows.length === 0) {
      throw new HttpError(404, "Match not found.");
    }

    const summary = await loadMatchSummary(client, matchId);

    if (summary.winnerTeamId !== null) {
      throw new HttpError(409, "This match has already been decided.");
    }
    if (!summary.canCreateGame) {
      throw new HttpError(
        409,
        `All ${summary.bestOf} games of this match have been created.`,
      );
    }
    const isTiebreaker = summary.nextGameIsTiebreaker;

    const mapResult = await client.query(
      `
      SELECT id FROM maps
      WHERE map_name = $1
      `,
      [game.mapName],
    );

    const gameNumberResult = await client.query(
      `
      SELECT COALESCE(MAX(game_number), 0) + 1 AS next_game_number
      FROM match_games
      WHERE match_id = $1
      `,
      [matchId],
    );

    if (mapResult.rows.length === 0) {
      throw new HttpError(400, `Map "${game.mapName}" not found.`);
    }

    const gameNumber = gameNumberResult.rows[0].next_game_number;
    const mapId = Number(mapResult.rows[0].id);

    // The tiebreaker is played on a map not used earlier in the match.
    if (isTiebreaker && summary.games.some((g) => g.mapId === mapId)) {
      throw new HttpError(
        400,
        `The tiebreaker must be on a map not played yet in this match. ${game.mapName} was already played.`,
      );
    }

    const gameInsertResult = await client.query(
      `
      INSERT INTO match_games(match_id, game_number, map_id, is_tiebreaker)
      VALUES ($1, $2, $3, $4) RETURNING id
      `,
      [matchId, gameNumber, mapId, isTiebreaker],
    );

    const gameId = gameInsertResult.rows[0].id;

    for (const half of game.halves) {
      const insertHalfResult = await client.query(
        `
        INSERT INTO game_halves(game_id, half_number, hunter_team_id, survivor_team_id)
        VALUES ($1, $2, $3, $4) RETURNING id
        `,
        [gameId, half.halfNumber, half.hunterTeamId, half.survivorTeamId],
      );

      const halfId = insertHalfResult.rows[0].id;
      await client.query(
        `
        INSERT INTO half_players(half_id, player_id)
        VALUES ($1, $2)
        `,
        [halfId, half.hunterPlayerId],
      );

      for (const survId of half.survivorPlayerIds) {
        await client.query(
          `
          INSERT INTO half_players(half_id, player_id)
          VALUES ($1, $2)
          `,
          [halfId, survId],
        );
      }
    }

    await syncMatchOutcome(client, matchId);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.release();
  }
}
