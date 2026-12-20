import { pool } from "../database.js";
import type { CreateGameType, CreateHalfType } from "../types/types.js";

export async function getTournamentMaps() {
  const result = await pool.query(
    `
        SELECT * FROM maps 
        `,
  );

  return result.rows;
}

