import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../middleware/authenticateToken.js";
import { HttpError } from "../errors.js";
import {
  banCharacter,
  getDraftState,
  getGameHalves,
  pickCharacter,
  undoLastAction,
  type Side,
} from "../services/draft.service.js";
import { broadcastMatch } from "../websockets/tournamentSocket.js";

function requireId(value: unknown, name: string): number {
  const id = Number(value);

  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, `A valid ${name} is required.`);
  }

  return id;
}

function requireSide(value: unknown): Side {
  if (value !== "hunter" && value !== "survivor") {
    throw new HttpError(400, `side must be "hunter" or "survivor".`);
  }

  return value;
}

// GET /draft/halves?gameId=
export async function getGameHalvesController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const gameId = requireId(req.query.gameId, "gameId");
    return res.status(200).json(await getGameHalves(gameId));
  } catch (err) {
    next(err);
  }
}

// GET /draft?halfId=
export async function getDraftStateController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const halfId = requireId(req.query.halfId, "halfId");
    return res.status(200).json(await getDraftState(halfId));
  } catch (err) {
    next(err);
  }
}

// POST /draft/ban  { halfId, side, characterId }
export async function banCharacterController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const halfId = requireId(req.body?.halfId, "halfId");
    const side = requireSide(req.body?.side);
    const characterId = requireId(req.body?.characterId, "characterId");

    const state = await banCharacter(halfId, side, characterId);
    void broadcastMatch(state.matchId, state);
    return res.status(201).json(state);
  } catch (err) {
    next(err);
  }
}

// POST /draft/pick  { halfId, side, characterId, playerId }
export async function pickCharacterController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const halfId = requireId(req.body?.halfId, "halfId");
    const side = requireSide(req.body?.side);
    const characterId = requireId(req.body?.characterId, "characterId");
    const playerId = requireId(req.body?.playerId, "playerId");

    const state = await pickCharacter(halfId, side, characterId, playerId);
    void broadcastMatch(state.matchId, state);
    return res.status(201).json(state);
  } catch (err) {
    next(err);
  }
}

// POST /draft/undo  { halfId }
export async function undoLastActionController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const halfId = requireId(req.body?.halfId, "halfId");
    const state = await undoLastAction(halfId);
    void broadcastMatch(state.matchId, state);
    return res.status(200).json(state);
  } catch (err) {
    next(err);
  }
}
