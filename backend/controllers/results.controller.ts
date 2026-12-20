import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../middleware/authenticateToken.js";
import { HttpError } from "../errors.js";
import {
  getMatchSummary,
  setHalfResult,
  setTiebreakerWinner,
} from "../services/results.service.js";
import { broadcastMatch } from "../websockets/tournamentSocket.js";

function requireId(value: unknown, name: string): number {
  const id = Number(value);

  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, `A valid ${name} is required.`);
  }

  return id;
}

// GET /results/match?matchId=
export async function getMatchSummaryController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const matchId = requireId(req.query.matchId, "matchId");
    return res.status(200).json(await getMatchSummary(matchId));
  } catch (err) {
    next(err);
  }
}

// POST /results/half  { halfId, escapes }   (escapes omitted/null for a tiebreaker half)
export async function setHalfResultController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const halfId = requireId(req.body?.halfId, "halfId");
    const raw = req.body?.escapes;
    const escapes = raw === undefined || raw === null ? null : Number(raw);

    const summary = await setHalfResult(halfId, escapes);
    void broadcastMatch(summary.matchId);
    return res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
}

// POST /results/tiebreaker  { gameId, winnerTeamId }
export async function setTiebreakerWinnerController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const gameId = requireId(req.body?.gameId, "gameId");
    const winnerTeamId = requireId(req.body?.winnerTeamId, "winnerTeamId");

    const summary = await setTiebreakerWinner(gameId, winnerTeamId);
    void broadcastMatch(summary.matchId);
    return res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
}
