// Mirrors DraftState in backend/services/draft.service.ts.

export type DraftSide = "hunter" | "survivor";
export type DraftActionType = "ban" | "pick";

export type DraftAction = {
  index: number;
  step: number;
  side: DraftSide;
  action: DraftActionType;
};

export type DraftTeam = {
  id: number;
  name: string;
  acronym: string;
  logoUrl: string | null;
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

export type DraftHistoryPick = {
  gameNumber: number;
  teamId: number;
  characterId: number;
  characterName: string;
  faction: string;
  spriteUrl: string | null;
};

export type DraftState = {
  halfId: number;
  halfNumber: number;
  gameId: number;
  gameNumber: number;
  matchId: number;
  hunterTeamId: number;
  survivorTeamId: number;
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
  globalBans: { hunterTeam: number[]; survivorTeam: number[] };

  // Order, lock and result (see backend/services/results.service.ts).
  status: HalfStatus;
  isTiebreaker: boolean;
  blockedReason: string | null;
  canUndo: boolean;
  canEnterResult: boolean;
  canEditResult: boolean;
  result: {
    escapes: number | null;
    points: { hunter: number; survivor: number } | null;
  } | null;
  nextHalf: {
    halfId: number;
    gameId: number;
    gameNumber: number;
    halfNumber: number;
  } | null;
  match: {
    status: MatchStatus;
    record: Record<number, TeamRecord>;
    winnerTeamId: number | null;
    decidedBy: MatchDecidedBy;
    needsTiebreaker: boolean;
    tiebreakerWinnerTeamId: number | null;
  };
};

export type GameHalf = {
  id: number;
  halfNumber: number;
  hunterTeamId: number;
  survivorTeamId: number;
  isCompleted: boolean;
};

// ---------------------------------------------------------------------------
// Results — mirrors MatchSummary in backend/services/results.service.ts.
// ---------------------------------------------------------------------------

export type HalfStatus = "waiting" | "drafting" | "drafted" | "completed";
export type MatchStatus = "created" | "in_progress" | "completed";
export type MatchDecidedBy = "wins" | "points" | "tiebreaker" | null;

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
  winnerTeamId: number | null;
};

export type MatchSummary = {
  matchId: number;
  bestOf: number;
  teamIds: number[];
  games: GameSummary[];
  record: Record<number, TeamRecord>;
  status: MatchStatus;
  winnerTeamId: number | null;
  decidedBy: MatchDecidedBy;
  needsTiebreaker: boolean;
  nextHalfId: number | null;
  canCreateGame: boolean;
  nextGameIsTiebreaker: boolean;
};

/** Escapes (0-4) → points for each side: 4 → 5-0, 3 → 3-1, 2 → 2-2, 1 → 1-3, 0 → 0-5. */
export function halfPoints(escapes: number) {
  return {
    survivor: escapes === 4 ? 5 : escapes,
    hunter: escapes === 0 ? 5 : 4 - escapes,
  };
}
