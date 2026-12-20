import type {
  DraftSide,
  DraftState,
  GameHalf,
  MatchSummary,
} from "@/types/draft";

const API = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status}).`);
  }

  return data as T;
}

export function getGameHalves(gameId: number) {
  return request<GameHalf[]>(`/draft/halves?gameId=${gameId}`);
}

export function getDraftState(halfId: number) {
  return request<DraftState>(`/draft?halfId=${halfId}`);
}

export function banCharacter(
  halfId: number,
  side: DraftSide,
  characterId: number,
) {
  return request<DraftState>("/draft/ban", {
    method: "POST",
    body: JSON.stringify({ halfId, side, characterId }),
  });
}

export function pickCharacter(
  halfId: number,
  side: DraftSide,
  characterId: number,
  playerId: number,
) {
  return request<DraftState>("/draft/pick", {
    method: "POST",
    body: JSON.stringify({ halfId, side, characterId, playerId }),
  });
}

export function undoDraftAction(halfId: number) {
  return request<DraftState>("/draft/undo", {
    method: "POST",
    body: JSON.stringify({ halfId }),
  });
}

// Results

export function getMatchSummary(matchId: number) {
  return request<MatchSummary>(`/results/match?matchId=${matchId}`);
}

/** `escapes` is 0-4, or null to mark a tiebreaker half as played. */
export function setHalfResult(halfId: number, escapes: number | null) {
  return request<MatchSummary>("/results/half", {
    method: "POST",
    body: JSON.stringify({ halfId, escapes }),
  });
}

export function setTiebreakerWinner(gameId: number, winnerTeamId: number) {
  return request<MatchSummary>("/results/tiebreaker", {
    method: "POST",
    body: JSON.stringify({ gameId, winnerTeamId }),
  });
}
