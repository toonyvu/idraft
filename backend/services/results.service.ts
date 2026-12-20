import type { PoolClient } from "pg";
import { pool } from "../database.js";
import { HttpError } from "../errors.js";
import { draftLength } from "./draftSequence.js";

/**
 * Half results, game scores, W-D-L and match outcome.
 *
 * Only escapes per half (0-4), tiebreaker winners and completion times are
 * stored; everything else here is derived, so correcting a result can never
 * leave a stale counter behind.
 *
 * Order of play: halves are played strictly in order (G1H1 → G1H2 → G2H1 ...).
 * A half moves waiting → drafting → drafted → completed, and only the next
 * unfinished half can be drafted or have its result entered.
 *
 * Match outcome (best of N):
 * - A team wins as soon as the other can no longer reach its number of game wins.
 * - If wins are level after N games, total points decide.
 * - If points are also level, a tiebreaker game on an unplayed map decides;
 *   it has no points, the operator picks its winner.
 */

export type HalfStatus = "waiting" | "drafting" | "drafted" | "completed";

/** Survivors who escaped → points for each side. 4 → 5-0, 3 → 3-1, 2 → 2-2, 1 → 1-3, 0 → 0-5. */
export function halfPoints(escapes: number) {
  return {
    survivor: escapes === 4 ? 5 : escapes,
    hunter: escapes === 0 ? 5 : 4 - escapes,
  };
}

export type TeamRecord = {
  wins: number;
  draws: number;
  losses: number;
  points: number;
};

export type HalfSummary = {
  halfId: number;
  halfNumber: number;
  hunterTeamId: number;
  survivorTeamId: number;
  status: HalfStatus;
  actionsDone: number;
  actionsTotal: number;
  escapes: number | null;
  points: Record<number, number> | null;
};

export type GameSummary = {
  gameId: number;
  gameNumber: number;
  isTiebreaker: boolean;
  mapId: number | null;
  mapName: string | null;
  halves: HalfSummary[];
  isComplete: boolean;
  points: Record<number, number>;
  // null when the game is unfinished or a draw.
  winnerTeamId: number | null;
};

export type MatchSummary = {
  matchId: number;
  bestOf: number;
  teamIds: number[];
  games: GameSummary[];
  record: Record<number, TeamRecord>;
  status: "created" | "in_progress" | "completed";
  winnerTeamId: number | null;
  decidedBy: "wins" | "points" | "tiebreaker" | null;
  needsTiebreaker: boolean;
  // The only half that may be drafted or scored next; null if none.
  nextHalfId: number | null;
  canCreateGame: boolean;
  nextGameIsTiebreaker: boolean;
};

export async function loadMatchSummary(
  client: PoolClient,
  matchId: number,
): Promise<MatchSummary> {
  const matchRes = await client.query(
    `SELECT id, best_of FROM matches WHERE id = $1`,
    [matchId],
  );
  const match = matchRes.rows[0];
  if (!match) {
    throw new HttpError(404, "Match not found.");
  }
  const bestOf = Number(match.best_of);

  const teamsRes = await client.query(
    `SELECT team_id FROM match_teams WHERE match_id = $1 ORDER BY id`,
    [matchId],
  );
  const teamIds = teamsRes.rows.map((r) => Number(r.team_id));

  const rowsRes = await client.query(
    `
    SELECT mg.id AS game_id, mg.game_number, mg.is_tiebreaker, mg.winner_team_id,
           mg.map_id, mp.map_name,
           gh.id AS half_id, gh.half_number, gh.hunter_team_id, gh.survivor_team_id,
           gh.escapes, gh.completed_at,
           (SELECT COUNT(*) FROM half_bans hb WHERE hb.half_id = gh.id) AS bans,
           (SELECT COUNT(*) FROM half_players hp
             WHERE hp.half_id = gh.id AND hp.character_id IS NOT NULL) AS picks
    FROM match_games mg
    LEFT JOIN maps mp ON mp.id = mg.map_id
    LEFT JOIN game_halves gh ON gh.game_id = mg.id
    WHERE mg.match_id = $1
    ORDER BY mg.game_number, gh.half_number
    `,
    [matchId],
  );

  // Build games with their halves.
  const games: GameSummary[] = [];
  for (const row of rowsRes.rows) {
    const gameId = Number(row.game_id);
    let game = games.find((g) => g.gameId === gameId);

    if (!game) {
      game = {
        gameId,
        gameNumber: Number(row.game_number),
        isTiebreaker: Boolean(row.is_tiebreaker),
        mapId: row.map_id === null ? null : Number(row.map_id),
        mapName: row.map_name,
        halves: [],
        isComplete: false,
        points: Object.fromEntries(teamIds.map((id) => [id, 0])),
        winnerTeamId:
          row.winner_team_id === null ? null : Number(row.winner_team_id),
      };
      games.push(game);
    }

    if (row.half_id === null) continue;

    const actionsDone = Number(row.bans) + Number(row.picks);
    const actionsTotal = draftLength(game.gameNumber);
    const escapes = row.escapes === null ? null : Number(row.escapes);
    const hunterTeamId = Number(row.hunter_team_id);
    const survivorTeamId = Number(row.survivor_team_id);

    const status: HalfStatus = row.completed_at
      ? "completed"
      : actionsDone >= actionsTotal
        ? "drafted"
        : actionsDone > 0
          ? "drafting"
          : "waiting";

    let points: Record<number, number> | null = null;
    if (escapes !== null) {
      const p = halfPoints(escapes);
      points = { [survivorTeamId]: p.survivor, [hunterTeamId]: p.hunter };
    }

    game.halves.push({
      halfId: Number(row.half_id),
      halfNumber: Number(row.half_number),
      hunterTeamId,
      survivorTeamId,
      status,
      actionsDone,
      actionsTotal,
      escapes,
      points,
    });
  }

  // Game scores and winners.
  for (const game of games) {
    const allHalvesDone =
      game.halves.length > 0 &&
      game.halves.every((h) => h.status === "completed");

    if (game.isTiebreaker) {
      game.isComplete = allHalvesDone && game.winnerTeamId !== null;
      continue;
    }

    for (const half of game.halves) {
      for (const [teamId, pts] of Object.entries(half.points ?? {})) {
        game.points[Number(teamId)] = (game.points[Number(teamId)] ?? 0) + pts;
      }
    }

    game.isComplete = allHalvesDone;
    game.winnerTeamId = null;

    const [a, b] = teamIds;
    if (game.isComplete && a !== undefined && b !== undefined) {
      const pa = game.points[a] ?? 0;
      const pb = game.points[b] ?? 0;
      if (pa !== pb) game.winnerTeamId = pa > pb ? a : b;
    }
  }

  // W-D-L and points over the regular (non-tiebreaker) games.
  const regularGames = games.filter((g) => !g.isTiebreaker).slice(0, bestOf);
  const tiebreaker = games.find((g) => g.isTiebreaker) ?? null;
  const record: Record<number, TeamRecord> = Object.fromEntries(
    teamIds.map((id) => [id, { wins: 0, draws: 0, losses: 0, points: 0 }]),
  );

  const completedRegular = regularGames.filter((g) => g.isComplete);
  for (const game of completedRegular) {
    for (const teamId of teamIds) {
      const r = record[teamId]!;
      r.points += game.points[teamId] ?? 0;
      if (game.winnerTeamId === null) r.draws += 1;
      else if (game.winnerTeamId === teamId) r.wins += 1;
      else r.losses += 1;
    }
  }

  // Match outcome.
  let winnerTeamId: number | null = null;
  let decidedBy: MatchSummary["decidedBy"] = null;
  let needsTiebreaker = false;

  const [a, b] = teamIds;
  if (a !== undefined && b !== undefined) {
    const ra = record[a]!;
    const rb = record[b]!;
    const remaining = bestOf - completedRegular.length;

    if (ra.wins > rb.wins + remaining) {
      winnerTeamId = a;
      decidedBy = "wins";
    } else if (rb.wins > ra.wins + remaining) {
      winnerTeamId = b;
      decidedBy = "wins";
    } else if (remaining <= 0) {
      // Wins are level after every game: points, then a tiebreaker.
      if (ra.points !== rb.points) {
        winnerTeamId = ra.points > rb.points ? a : b;
        decidedBy = "points";
      } else if (tiebreaker?.isComplete && tiebreaker.winnerTeamId !== null) {
        winnerTeamId = tiebreaker.winnerTeamId;
        decidedBy = "tiebreaker";
      } else {
        needsTiebreaker = true;
      }
    }
  }

  // The halves still in play, in order.
  const playableGames = needsTiebreaker && tiebreaker
    ? [...regularGames, tiebreaker]
    : regularGames;
  const nextHalf =
    winnerTeamId === null
      ? playableGames
          .flatMap((g) => g.halves)
          .find((h) => h.status !== "completed")
      : undefined;

  const anyActivity = games.some((g) =>
    g.halves.some((h) => h.status !== "waiting"),
  );

  const regularCount = games.filter((g) => !g.isTiebreaker).length;
  const canCreateRegular = regularCount < bestOf;
  const canCreateTiebreaker = needsTiebreaker && !tiebreaker;

  return {
    matchId,
    bestOf,
    teamIds,
    games,
    record,
    status: winnerTeamId !== null ? "completed" : anyActivity ? "in_progress" : "created",
    winnerTeamId,
    decidedBy,
    needsTiebreaker,
    nextHalfId: nextHalf?.halfId ?? null,
    canCreateGame: winnerTeamId === null && (canCreateRegular || canCreateTiebreaker),
    nextGameIsTiebreaker: !canCreateRegular && canCreateTiebreaker,
  };
}

/** Recomputes the summary and stores the match's status and winner. */
export async function syncMatchOutcome(client: PoolClient, matchId: number) {
  const summary = await loadMatchSummary(client, matchId);

  await client.query(
    `UPDATE matches SET status = $2, winner_team_id = $3 WHERE id = $1`,
    [matchId, summary.status, summary.winnerTeamId],
  );

  return summary;
}

export function findHalf(summary: MatchSummary, halfId: number) {
  for (const game of summary.games) {
    const half = game.halves.find((h) => h.halfId === halfId);
    if (half) return { game, half };
  }
  return null;
}

function halfLabel(summary: MatchSummary, halfId: number) {
  const found = findHalf(summary, halfId);
  return found
    ? `Game ${found.game.gameNumber} Half ${found.half.halfNumber}`
    : "The previous half";
}

/**
 * Why a half cannot be drafted right now, or null if it can.
 * Used by the draft service and shown on the control screen.
 */
export function draftBlockedReason(
  summary: MatchSummary,
  halfId: number,
): string | null {
  const found = findHalf(summary, halfId);
  if (!found) return "This half is not part of the match.";

  if (found.half.status === "completed") {
    return "This half is finished and locked.";
  }

  if (summary.winnerTeamId !== null) {
    return "This match has already been decided.";
  }

  if (found.game.isTiebreaker && !summary.needsTiebreaker) {
    return "This tiebreaker is not needed.";
  }

  if (summary.nextHalfId !== halfId) {
    if (summary.nextHalfId === null) return "This half is not in play.";
    return `${halfLabel(summary, summary.nextHalfId)} must be finished first.`;
  }

  if (found.half.status === "drafted") {
    return "The draft is complete and locked. Enter the half's result to continue.";
  }

  return null;
}

/** True if no half after this one has started (so its result may be corrected). */
function isLatestActivity(summary: MatchSummary, halfId: number) {
  const halves = summary.games.flatMap((g) => g.halves);
  const index = halves.findIndex((h) => h.halfId === halfId);
  return halves.slice(index + 1).every((h) => h.status === "waiting");
}

export function canEditResult(summary: MatchSummary, halfId: number) {
  const found = findHalf(summary, halfId);
  return (
    !!found &&
    found.half.status === "completed" &&
    isLatestActivity(summary, halfId) &&
    // A completed tiebreaker settles the match; its halves stay locked.
    !(found.game.isTiebreaker && found.game.winnerTeamId !== null)
  );
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

async function inMatchTransaction<T>(
  matchId: number,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serialize every result change within a match.
    const locked = await client.query(
      `SELECT id FROM matches WHERE id = $1 FOR UPDATE`,
      [matchId],
    );
    if (locked.rows.length === 0) {
      throw new HttpError(404, "Match not found.");
    }
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function matchIdForHalf(halfId: number) {
  const res = await pool.query(
    `
    SELECT mg.match_id FROM game_halves gh
    JOIN match_games mg ON mg.id = gh.game_id
    WHERE gh.id = $1
    `,
    [halfId],
  );
  if (!res.rows[0]) throw new HttpError(404, "Half not found.");
  return Number(res.rows[0].match_id);
}

export async function getMatchSummary(matchId: number) {
  const client = await pool.connect();
  try {
    return await loadMatchSummary(client, matchId);
  } finally {
    client.release();
  }
}

/**
 * Records (or corrects) a half's result. `escapes` is 0-4 for regular games
 * and must be null for tiebreaker halves, which only need marking as played.
 */
export async function setHalfResult(halfId: number, escapes: number | null) {
  const matchId = await matchIdForHalf(halfId);

  return inMatchTransaction(matchId, async (client) => {
    const summary = await loadMatchSummary(client, matchId);
    const found = findHalf(summary, halfId)!;

    if (found.game.isTiebreaker) {
      if (escapes !== null) {
        throw new HttpError(
          400,
          "Tiebreaker halves have no score. Pick the tiebreaker winner after both halves.",
        );
      }
    } else if (escapes === null || !Number.isInteger(escapes) || escapes < 0 || escapes > 4) {
      throw new HttpError(400, "Escapes must be a whole number from 0 to 4.");
    }

    if (found.half.status === "completed") {
      if (!canEditResult(summary, halfId)) {
        throw new HttpError(
          409,
          "This result can no longer be changed because a later half has started.",
        );
      }
    } else {
      if (found.half.status !== "drafted") {
        throw new HttpError(409, "Finish this half's draft before entering its result.");
      }
      if (summary.nextHalfId !== halfId) {
        throw new HttpError(
          409,
          draftBlockedReason(summary, halfId) ?? "This half is not next in order.",
        );
      }
    }

    await client.query(
      `
      UPDATE game_halves
      SET escapes = $2, completed_at = COALESCE(completed_at, now())
      WHERE id = $1
      `,
      [halfId, escapes],
    );

    return syncMatchOutcome(client, matchId);
  });
}

export async function setTiebreakerWinner(gameId: number, winnerTeamId: number) {
  const res = await pool.query(`SELECT match_id FROM match_games WHERE id = $1`, [gameId]);
  if (!res.rows[0]) throw new HttpError(404, "Game not found.");
  const matchId = Number(res.rows[0].match_id);

  return inMatchTransaction(matchId, async (client) => {
    const summary = await loadMatchSummary(client, matchId);
    const game = summary.games.find((g) => g.gameId === gameId)!;

    if (!game.isTiebreaker) {
      throw new HttpError(400, "Only a tiebreaker game has a picked winner.");
    }
    if (!summary.teamIds.includes(winnerTeamId)) {
      throw new HttpError(400, "That team is not in this match.");
    }
    if (!game.halves.every((h) => h.status === "completed")) {
      throw new HttpError(409, "Finish both tiebreaker halves first.");
    }
    if (summary.winnerTeamId !== null && summary.decidedBy !== "tiebreaker") {
      throw new HttpError(409, "This match has already been decided.");
    }

    await client.query(`UPDATE match_games SET winner_team_id = $2 WHERE id = $1`, [
      gameId,
      winnerTeamId,
    ]);

    return syncMatchOutcome(client, matchId);
  });
}
