import type { PoolClient } from "pg";
import { pool } from "../database.js";
import { HttpError } from "../errors.js";
import type { PhaseAction } from "../types/types.js";
import {
  flattenSequence,
  getSequence,
  type DraftAction,
  type Side,
} from "./draftSequence.js";
import {
  canEditResult,
  draftBlockedReason,
  findHalf,
  halfPoints,
  loadMatchSummary,
  syncMatchOutcome,
  type HalfStatus,
  type TeamRecord,
} from "./results.service.js";

export { flattenSequence, getSequence, type DraftAction, type Side };

/**
 * Ban/pick draft engine.
 *
 * The draft position is never stored. It is derived from what has been saved:
 * the sequence for the round is unrolled into single actions, and the next
 * action is at index (bans saved + picks saved). Undo is therefore just
 * removing the most recent ban or pick.
 *
 * Rules:
 * - Round = the game's number in the match: Game 1 uses R1, Game 2 uses R2,
 *   Game 3 onwards uses R3+. Both halves of a game use the same sequence.
 * - The hunter side bans survivor characters; the survivor side bans hunter
 *   characters. Each side picks characters of its own faction.
 * - A character cannot be banned or picked twice in the same half.
 * - Global bans: a character a team picked in an earlier game of the match is
 *   unavailable to that team (not the other team) for the rest of the match.
 *   Halves of the same game do not affect each other.
 * - Halves are drafted strictly in order (G1H1 → G1H2 → G2H1 ...). A half's
 *   draft opens once every earlier half has its result, and locks once the
 *   last pick is made (see results.service.ts).
 */

type HalfContext = {
  halfId: number;
  halfNumber: number;
  gameId: number;
  gameNumber: number;
  matchId: number;
  hunterTeamId: number;
  survivorTeamId: number;
};

export type DraftBan = {
  id: number;
  characterId: number;
  characterName: string;
  faction: string;
  spriteUrl: string | null;
  teamId: number;
  banOrder: number;
};

export type DraftPlayer = {
  playerId: number;
  playerName: string;
  teamId: number;
  characterId: number | null;
  characterName: string | null;
  spriteUrl: string | null;
  pickedAt: string | null;
};

export type DraftTeam = {
  id: number;
  name: string;
  acronym: string;
  logoUrl: string | null;
};

/** A character a team picked in an earlier game of this match. */
export type DraftHistoryPick = {
  gameNumber: number;
  teamId: number;
  characterId: number;
  characterName: string;
  faction: string;
  spriteUrl: string | null;
};

export type DraftState = HalfContext & {
  round: number;
  tournamentName: string;
  bestOf: number;
  map: { name: string; imageUrl: string | null } | null;
  teams: { hunter: DraftTeam; survivor: DraftTeam };
  history: DraftHistoryPick[];
  sequence: (DraftAction & { done: boolean })[];
  nextAction: (DraftAction & { teamId: number }) | null;
  isComplete: boolean;
  bans: DraftBan[];
  players: DraftPlayer[];
  // Characters each team may no longer pick, from earlier games of the match.
  globalBans: { hunterTeam: number[]; survivorTeam: number[] };

  // Order, lock and result.
  status: HalfStatus;
  isTiebreaker: boolean;
  // Why ban/pick is refused right now; null when the draft is open.
  blockedReason: string | null;
  canUndo: boolean;
  canEnterResult: boolean;
  canEditResult: boolean;
  result: {
    escapes: number | null;
    points: { hunter: number; survivor: number } | null;
  } | null;
  // The half to go to after this one (the next one in play).
  nextHalf: { halfId: number; gameId: number; gameNumber: number; halfNumber: number } | null;
  match: {
    status: "created" | "in_progress" | "completed";
    record: Record<number, TeamRecord>;
    winnerTeamId: number | null;
    decidedBy: "wins" | "points" | "tiebreaker" | null;
    needsTiebreaker: boolean;
    // The tiebreaker winner, once picked.
    tiebreakerWinnerTeamId: number | null;
  };
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const oppositeSide = (side: Side): Side =>
  side === "hunter" ? "survivor" : "hunter";

const teamIdForSide = (ctx: HalfContext, side: Side) =>
  side === "hunter" ? ctx.hunterTeamId : ctx.survivorTeamId;

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

async function loadHalfContext(
  client: PoolClient,
  halfId: number,
): Promise<HalfContext> {
  const res = await client.query(
    `
    SELECT gh.id, gh.half_number, gh.hunter_team_id, gh.survivor_team_id,
           mg.id AS game_id, mg.game_number, mg.match_id
    FROM game_halves gh
    JOIN match_games mg ON mg.id = gh.game_id
    WHERE gh.id = $1
    `,
    [halfId],
  );

  const row = res.rows[0];
  if (!row) {
    throw new HttpError(404, "Half not found.");
  }

  return {
    halfId: Number(row.id),
    halfNumber: Number(row.half_number),
    gameId: Number(row.game_id),
    gameNumber: Number(row.game_number),
    matchId: Number(row.match_id),
    hunterTeamId: Number(row.hunter_team_id),
    survivorTeamId: Number(row.survivor_team_id),
  };
}

async function loadHistory(
  client: PoolClient,
  ctx: HalfContext,
): Promise<DraftHistoryPick[]> {
  const res = await client.query(
    `
    SELECT mg.game_number, tp.team_id, hp.character_id,
           c.name, c.faction, c.ban_sprite_url
    FROM half_players hp
    JOIN game_halves gh ON gh.id = hp.half_id
    JOIN match_games mg ON mg.id = gh.game_id
    JOIN team_players tp ON tp.id = hp.player_id
    JOIN characters c ON c.id = hp.character_id
    WHERE mg.match_id = $1
      AND mg.game_number < $2
    ORDER BY mg.game_number, hp.picked_at, hp.id
    `,
    [ctx.matchId, ctx.gameNumber],
  );

  return res.rows.map((row) => ({
    gameNumber: Number(row.game_number),
    teamId: Number(row.team_id),
    characterId: Number(row.character_id),
    characterName: row.name,
    faction: row.faction,
    spriteUrl: row.ban_sprite_url,
  }));
}

async function loadMeta(client: PoolClient, ctx: HalfContext) {
  const metaRes = await client.query(
    `
    SELECT t.name AS tournament_name, m.best_of, mp.map_name, mp.map_img_url
    FROM match_games mg
    JOIN matches m ON m.id = mg.match_id
    JOIN tournaments t ON t.id = m.tournament_id
    LEFT JOIN maps mp ON mp.id = mg.map_id
    WHERE mg.id = $1
    `,
    [ctx.gameId],
  );

  const teamsRes = await client.query(
    `
    SELECT id, name, acronym, logo_url
    FROM tournament_teams
    WHERE id = ANY($1::bigint[])
    `,
    [[ctx.hunterTeamId, ctx.survivorTeamId]],
  );

  const meta = metaRes.rows[0];
  const toTeam = (id: number): DraftTeam => {
    const row = teamsRes.rows.find((r) => Number(r.id) === id);
    return {
      id,
      name: row?.name ?? "Unknown team",
      acronym: row?.acronym ?? "?",
      logoUrl: row?.logo_url ?? null,
    };
  };

  return {
    tournamentName: (meta?.tournament_name as string | undefined) ?? "",
    bestOf: Number(meta?.best_of ?? 0),
    map: meta?.map_name
      ? { name: meta.map_name as string, imageUrl: meta.map_img_url as string | null }
      : null,
    teams: {
      hunter: toTeam(ctx.hunterTeamId),
      survivor: toTeam(ctx.survivorTeamId),
    },
  };
}

async function loadState(
  client: PoolClient,
  ctx: HalfContext,
): Promise<DraftState> {
  const bansRes = await client.query(
    `
    SELECT hb.id, hb.character_id, hb.team_id, hb.ban_order,
           c.name, c.faction, c.ban_sprite_url
    FROM half_bans hb
    JOIN characters c ON c.id = hb.character_id
    WHERE hb.half_id = $1
    ORDER BY hb.ban_order
    `,
    [ctx.halfId],
  );

  const playersRes = await client.query(
    `
    SELECT hp.player_id, tp.name AS player_name, tp.team_id,
           hp.character_id, hp.picked_at,
           c.name AS character_name, c.pick_sprite_url
    FROM half_players hp
    JOIN team_players tp ON tp.id = hp.player_id
    LEFT JOIN characters c ON c.id = hp.character_id
    WHERE hp.half_id = $1
    ORDER BY hp.id
    `,
    [ctx.halfId],
  );

  const bans: DraftBan[] = bansRes.rows.map((row) => ({
    id: Number(row.id),
    characterId: Number(row.character_id),
    characterName: row.name,
    faction: row.faction,
    spriteUrl: row.ban_sprite_url,
    teamId: Number(row.team_id),
    banOrder: Number(row.ban_order),
  }));

  const players: DraftPlayer[] = playersRes.rows.map((row) => ({
    playerId: Number(row.player_id),
    playerName: row.player_name,
    teamId: Number(row.team_id),
    characterId: row.character_id === null ? null : Number(row.character_id),
    characterName: row.character_name,
    spriteUrl: row.pick_sprite_url,
    pickedAt: row.picked_at ? new Date(row.picked_at).toISOString() : null,
  }));

  const history = await loadHistory(client, ctx);
  const meta = await loadMeta(client, ctx);

  // Global bans: what each team picked in earlier games of the match.
  const usedBy = (teamId: number) => [
    ...new Set(history.filter((h) => h.teamId === teamId).map((h) => h.characterId)),
  ];

  const actions = flattenSequence(getSequence(ctx.gameNumber));
  const picksDone = players.filter((p) => p.characterId !== null).length;
  const doneCount = bans.length + picksDone;
  const next = actions[doneCount];

  const summary = await loadMatchSummary(client, ctx.matchId);
  const found = findHalf(summary, ctx.halfId)!;
  const half = found.half;
  const blockedReason = draftBlockedReason(summary, ctx.halfId);

  let result: DraftState["result"] = null;
  if (half.status === "completed") {
    const p = half.escapes === null ? null : halfPoints(half.escapes);
    result = { escapes: half.escapes, points: p };
  }

  // The half after this one in play order, if any.
  const allHalves = summary.games.flatMap((g) =>
    g.halves.map((h) => ({ game: g, half: h })),
  );
  const after = allHalves[allHalves.findIndex((h) => h.half.halfId === ctx.halfId) + 1];
  const tiebreaker = summary.games.find((g) => g.isTiebreaker);

  return {
    ...ctx,
    ...meta,
    history,
    round: ctx.gameNumber,
    sequence: actions.map((a) => ({ ...a, done: a.index < doneCount })),
    nextAction: next ? { ...next, teamId: teamIdForSide(ctx, next.side) } : null,
    isComplete: doneCount >= actions.length,
    bans,
    players,
    globalBans: {
      hunterTeam: usedBy(ctx.hunterTeamId),
      survivorTeam: usedBy(ctx.survivorTeamId),
    },
    status: half.status,
    isTiebreaker: found.game.isTiebreaker,
    blockedReason,
    canUndo: half.status === "drafting" && blockedReason === null,
    canEnterResult: half.status === "drafted" && summary.nextHalfId === ctx.halfId,
    canEditResult: canEditResult(summary, ctx.halfId),
    result,
    nextHalf: after
      ? {
          halfId: after.half.halfId,
          gameId: after.game.gameId,
          gameNumber: after.game.gameNumber,
          halfNumber: after.half.halfNumber,
        }
      : null,
    match: {
      status: summary.status,
      record: summary.record,
      winnerTeamId: summary.winnerTeamId,
      decidedBy: summary.decidedBy,
      needsTiebreaker: summary.needsTiebreaker,
      tiebreakerWinnerTeamId: tiebreaker?.winnerTeamId ?? null,
    },
  };
}

/**
 * Runs `fn` in a transaction holding a lock on the half's match, so two
 * simultaneous requests are processed one after the other: they cannot both
 * claim the same draft position, and a result cannot be saved mid-action.
 * Results take the same match lock (results.service.ts).
 */
async function withLockedHalf<T>(
  halfId: number,
  fn: (client: PoolClient, ctx: HalfContext) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const ctx = await loadHalfContext(client, halfId);
    await client.query(`SELECT id FROM matches WHERE id = $1 FOR UPDATE`, [
      ctx.matchId,
    ]);
    const result = await fn(client, ctx);
    // Keeps matches.status in step (e.g. created → in_progress).
    await syncMatchOutcome(client, ctx.matchId);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function loadCharacter(client: PoolClient, characterId: number) {
  const res = await client.query(
    `SELECT id, name, faction FROM characters WHERE id = $1`,
    [characterId],
  );

  const row = res.rows[0];
  if (!row) {
    throw new HttpError(404, "Character not found.");
  }

  return { id: Number(row.id), name: row.name as string, faction: row.faction as Side };
}

/** Shared turn checks for ban and pick. */
function expectTurn(state: DraftState, side: Side, action: PhaseAction) {
  if (state.blockedReason) {
    throw new HttpError(409, state.blockedReason);
  }

  const next = state.nextAction;

  if (!next) {
    throw new HttpError(409, "The draft for this half is already complete.");
  }

  if (next.side !== side) {
    throw new HttpError(409, `It's the ${next.side} side's turn.`);
  }

  if (next.action !== action) {
    throw new HttpError(
      409,
      `This step is a ${next.action}, not a ${action}.`,
    );
  }

  return next;
}

/** A character may appear only once per half, as either a ban or a pick. */
function expectUnusedInHalf(
  state: DraftState,
  character: { id: number; name: string },
) {
  if (state.bans.some((b) => b.characterId === character.id)) {
    throw new HttpError(409, `${character.name} is already banned in this half.`);
  }

  if (state.players.some((p) => p.characterId === character.id)) {
    throw new HttpError(409, `${character.name} is already picked in this half.`);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function getDraftState(halfId: number): Promise<DraftState> {
  const client = await pool.connect();

  try {
    const ctx = await loadHalfContext(client, halfId);
    return await loadState(client, ctx);
  } finally {
    client.release();
  }
}

export async function getGameHalves(gameId: number) {
  const res = await pool.query(
    `
    SELECT id, half_number, hunter_team_id, survivor_team_id, completed_at
    FROM game_halves
    WHERE game_id = $1
    ORDER BY half_number
    `,
    [gameId],
  );

  return res.rows.map((row) => ({
    id: Number(row.id),
    halfNumber: Number(row.half_number),
    hunterTeamId: Number(row.hunter_team_id),
    survivorTeamId: Number(row.survivor_team_id),
    isCompleted: row.completed_at !== null,
  }));
}

export async function banCharacter(
  halfId: number,
  side: Side,
  characterId: number,
): Promise<DraftState> {
  return withLockedHalf(halfId, async (client, ctx) => {
    const state = await loadState(client, ctx);
    expectTurn(state, side, "ban");

    const character = await loadCharacter(client, characterId);

    // The hunter side bans survivors; the survivor side bans hunters.
    const bannableFaction = oppositeSide(side);
    if (character.faction !== bannableFaction) {
      throw new HttpError(
        400,
        `The ${side} side can only ban ${bannableFaction} characters.`,
      );
    }

    expectUnusedInHalf(state, character);

    await client.query(
      `
      INSERT INTO half_bans (half_id, character_id, team_id, ban_order)
      VALUES ($1, $2, $3, $4)
      `,
      [ctx.halfId, character.id, teamIdForSide(ctx, side), state.bans.length + 1],
    );

    return loadState(client, ctx);
  });
}

export async function pickCharacter(
  halfId: number,
  side: Side,
  characterId: number,
  playerId: number,
): Promise<DraftState> {
  return withLockedHalf(halfId, async (client, ctx) => {
    const state = await loadState(client, ctx);
    expectTurn(state, side, "pick");

    const character = await loadCharacter(client, characterId);

    if (character.faction !== side) {
      throw new HttpError(
        400,
        `The ${side} side can only pick ${side} characters.`,
      );
    }

    const teamId = teamIdForSide(ctx, side);
    const player = state.players.find((p) => p.playerId === playerId);

    if (!player) {
      throw new HttpError(400, "That player is not playing in this half.");
    }

    if (player.teamId !== teamId) {
      throw new HttpError(400, `That player is not on the ${side} team.`);
    }

    if (player.characterId !== null) {
      throw new HttpError(
        409,
        `${player.playerName} has already picked ${player.characterName}.`,
      );
    }

    expectUnusedInHalf(state, character);

    const globalBans =
      side === "hunter" ? state.globalBans.hunterTeam : state.globalBans.survivorTeam;

    if (globalBans.includes(character.id)) {
      throw new HttpError(
        409,
        `${character.name} was used by this team in an earlier game and can't be picked again this match.`,
      );
    }

    await client.query(
      `
      UPDATE half_players
      SET character_id = $1, picked_at = now()
      WHERE half_id = $2 AND player_id = $3
      `,
      [character.id, ctx.halfId, playerId],
    );

    return loadState(client, ctx);
  });
}

/** Removes the most recent ban or pick, stepping the draft back one action. */
export async function undoLastAction(halfId: number): Promise<DraftState> {
  return withLockedHalf(halfId, async (client, ctx) => {
    const state = await loadState(client, ctx);

    if (state.status === "drafted" || state.status === "completed") {
      throw new HttpError(409, "The draft for this half is locked.");
    }
    if (state.blockedReason) {
      throw new HttpError(409, state.blockedReason);
    }

    const doneActions = state.sequence.filter((a) => a.done);
    const last = doneActions[doneActions.length - 1];

    if (!last) {
      throw new HttpError(409, "There is nothing to undo.");
    }

    if (last.action === "ban") {
      await client.query(
        `
        DELETE FROM half_bans
        WHERE half_id = $1
          AND ban_order = (SELECT MAX(ban_order) FROM half_bans WHERE half_id = $1)
        `,
        [ctx.halfId],
      );
    } else {
      // The most recent pick made by that side's team.
      await client.query(
        `
        UPDATE half_players
        SET character_id = NULL, picked_at = NULL
        WHERE id = (
          SELECT hp.id
          FROM half_players hp
          JOIN team_players tp ON tp.id = hp.player_id
          WHERE hp.half_id = $1
            AND tp.team_id = $2
            AND hp.character_id IS NOT NULL
          ORDER BY hp.picked_at DESC, hp.id DESC
          LIMIT 1
        )
        `,
        [ctx.halfId, teamIdForSide(ctx, last.side)],
      );
    }

    return loadState(client, ctx);
  });
}
