"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  banCharacter,
  getDraftState,
  getGameHalves,
  pickCharacter,
  setHalfResult,
  setTiebreakerWinner,
  undoDraftAction,
} from "@/api/draft";
import { getCharacters } from "@/api/characters";
import { useDraftSocket } from "@/lib/useDraftSocket";
import type { Character } from "@/types/types";
import {
  halfPoints,
  type DraftSide,
  type DraftState,
  type DraftTeam,
  type GameHalf,
} from "@/types/draft";

type Props = {
  tournamentId: number;
  matchId: number;
  gameId: number;
};

const opposite = (side: DraftSide): DraftSide =>
  side === "hunter" ? "survivor" : "hunter";

const sideLabel = (side: DraftSide) =>
  side === "hunter" ? "Hunter side" : "Survivor side";

export default function DraftControl({ tournamentId, matchId, gameId }: Props) {
  const queryClient = useQueryClient();
  const [chosenHalfId, setChosenHalfId] = useState<number | null>(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState<number | null>(
    null,
  );
  const [chosenPlayerId, setChosenPlayerId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const { data: halves, isLoading: halvesLoading, isError: halvesError } =
    useQuery({
      queryKey: ["gameHalves", gameId],
      queryFn: () => getGameHalves(gameId),
    });

  // Open on the first half still in play.
  const halfId =
    chosenHalfId ??
    halves?.find((h) => !h.isCompleted)?.id ??
    halves?.[0]?.id ??
    null;

  const { data: state, isError: stateError } = useQuery({
    queryKey: ["draftState", halfId],
    queryFn: () => getDraftState(halfId!),
    enabled: halfId !== null,
  });

  const { data: survivors } = useQuery<Character[]>({
    queryKey: ["characters", "survivor"],
    queryFn: () => getCharacters("survivor"),
    staleTime: Infinity,
  });
  const { data: hunters } = useQuery<Character[]>({
    queryKey: ["characters", "hunter"],
    queryFn: () => getCharacters("hunter"),
    staleTime: Infinity,
  });

  // Live updates: other operators' actions arrive here too.
  const applyState = useCallback(
    (next: DraftState) => {
      queryClient.setQueryData(["draftState", next.halfId], next);
    },
    [queryClient],
  );
  const { status: socketStatus } = useDraftSocket(halfId, applyState);

  const resetSelection = () => {
    setSelectedCharacterId(null);
    setChosenPlayerId(null);
  };

  const onDraftChanged = (next: DraftState) => {
    applyState(next);
    resetSelection();
  };

  const banMutation = useMutation({
    mutationFn: (v: { side: DraftSide; characterId: number }) =>
      banCharacter(halfId!, v.side, v.characterId),
    onSuccess: onDraftChanged,
  });
  const pickMutation = useMutation({
    mutationFn: (v: { side: DraftSide; characterId: number; playerId: number }) =>
      pickCharacter(halfId!, v.side, v.characterId, v.playerId),
    onSuccess: onDraftChanged,
  });
  const undoMutation = useMutation({
    mutationFn: () => undoDraftAction(halfId!),
    onSuccess: onDraftChanged,
  });

  const isBusy =
    banMutation.isPending || pickMutation.isPending || undoMutation.isPending;
  const actionError =
    banMutation.error ?? pickMutation.error ?? undoMutation.error;

  // No ban/pick while the half is locked or out of order.
  const next = state && !state.blockedReason ? state.nextAction : null;

  // Which characters the grid shows for the current step.
  const gridFaction: DraftSide | null = next
    ? next.action === "ban"
      ? opposite(next.side)
      : next.side
    : null;

  const unavailable = useMemo(() => {
    const reasons = new Map<number, string>();
    if (!state) return reasons;

    for (const ban of state.bans) reasons.set(ban.characterId, "Banned");
    for (const p of state.players) {
      if (p.characterId !== null) reasons.set(p.characterId, "Picked");
    }
    if (next?.action === "pick") {
      const used =
        next.side === "hunter"
          ? state.globalBans.hunterTeam
          : state.globalBans.survivorTeam;
      for (const id of used) {
        if (!reasons.has(id)) reasons.set(id, "Used");
      }
    }
    return reasons;
  }, [state, next]);

  const gridCharacters = useMemo(() => {
    const list = gridFaction === "hunter" ? hunters : survivors;
    const term = search.trim().toLowerCase();
    return (list ?? [])
      .filter((c) => !term || c.name.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [gridFaction, hunters, survivors, search]);

  const pickablePlayers =
    next?.action === "pick" && state
      ? state.players.filter(
          (p) => p.teamId === next.teamId && p.characterId === null,
        )
      : [];
  const playerId =
    pickablePlayers.find((p) => p.playerId === chosenPlayerId)?.playerId ??
    pickablePlayers[0]?.playerId ??
    null;

  const selectedCharacter = gridCharacters.find(
    (c) => Number(c.id) === selectedCharacterId,
  );

  const confirm = () => {
    if (!next || selectedCharacterId === null) return;

    if (next.action === "ban") {
      banMutation.mutate({ side: next.side, characterId: selectedCharacterId });
    } else if (playerId !== null) {
      pickMutation.mutate({
        side: next.side,
        characterId: selectedCharacterId,
        playerId,
      });
    }
  };

  const matchHref = `/tournaments/${tournamentId}/matches/${matchId}`;
  const gameHref = (id: number) => `${matchHref}/games/${id}/draft`;

  if (halvesLoading || (halfId !== null && !state && !stateError)) {
    return (
      <p className="px-10 py-10 text-lg italic text-stone-500">
        Loading draft...
      </p>
    );
  }

  if (halvesError || stateError || !halves || halves.length === 0 || !state) {
    return (
      <div className="mx-auto max-w-5xl px-10 py-10">
        <div className="border border-blood bg-blood/10 p-6 text-center">
          <p className="text-lg text-stone-200">
            This game&apos;s draft could not be loaded.
          </p>
          <Link
            href={matchHref}
            className="mt-1 inline-block text-stone-400 hover:text-stone-100"
          >
            ← Back to match
          </Link>
        </div>
      </div>
    );
  }

  const doneCount = state.sequence.filter((a) => a.done).length;
  const teamById = (id: number) =>
    id === state.teams.hunter.id ? state.teams.hunter : state.teams.survivor;
  const winner =
    state.match.winnerTeamId !== null ? teamById(state.match.winnerTeamId) : null;
  const currentTeam = next
    ? next.side === "hunter"
      ? state.teams.hunter
      : state.teams.survivor
    : null;

  return (
    <div className="mx-auto max-w-6xl px-8 py-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-blood pb-6">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
            {state.tournamentName} · Game {state.gameNumber} · Round{" "}
            {Math.min(state.round, 3)}
            {state.round >= 3 ? "+" : ""}
            {state.map ? ` · ${state.map.name}` : ""}
          </p>
          <h1 className="mt-1 text-4xl font-semibold tracking-wide text-stone-100">
            Ban / Pick
            {state.isTiebreaker && (
              <span className="ml-3 align-middle border border-blood px-2 py-0.5 font-sans text-sm uppercase tracking-widest text-red-500">
                Tiebreaker
              </span>
            )}
          </h1>
          <p className="mt-2 text-stone-400">
            {[state.teams.hunter, state.teams.survivor]
              .sort((a, b) => a.id - b.id)
              .map((t) => {
                const r = state.match.record[t.id];
                return r
                  ? `${t.acronym} ${r.wins}W-${r.draws}D-${r.losses}L (${r.points} pts)`
                  : t.acronym;
              })
              .join("  ·  ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <SocketBadge status={socketStatus} />
          <Link
            href={`/overlay?halfId=${state.halfId}`}
            target="_blank"
            className="border border-stone-700 px-4 py-2 text-stone-300 transition-colors duration-100 hover:border-blood hover:text-stone-100"
          >
            Open overlay ↗
          </Link>
          <Link
            href={matchHref}
            className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
          >
            ← Back to match
          </Link>
        </div>
      </header>

      {/* Half tabs */}
      <div role="tablist" className="mt-6 flex gap-0">
        {halves.map((half) => {
          const active = half.id === halfId;
          return (
            <button
              key={half.id}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setChosenHalfId(half.id);
                resetSelection();
              }}
              className={`border px-6 py-2 text-lg transition-colors duration-100 not-last:border-r-0 ${
                active
                  ? "border-blood bg-blood text-white"
                  : "border-stone-700 bg-stone-950/80 text-stone-400 hover:text-stone-100"
              }`}
            >
              Half {half.halfNumber}
              {half.isCompleted && (
                <span className="ml-2 text-sm" aria-label="finished">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>

      {winner && (
        <div className="mt-6 border border-blood bg-blood/20 px-6 py-4 text-center">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-400">
            Match decided
            {state.match.decidedBy === "points" && " on points"}
            {state.match.decidedBy === "tiebreaker" && " by tiebreaker"}
          </p>
          <p className="mt-1 font-heading text-2xl text-stone-100">
            {winner.name} wins
          </p>
        </div>
      )}

      {/* Turn banner */}
      <section className="mt-6 border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
        <div className="h-1 bg-blood" />
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          {next && currentTeam ? (
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
                Step {doneCount + 1} of {state.sequence.length}
              </p>
              <p className="mt-1 text-2xl text-stone-100">
                <span className="font-semibold">{currentTeam.name}</span>{" "}
                <span className="text-stone-500">({sideLabel(next.side)})</span>{" "}
                {next.action === "ban" ? (
                  <>
                    <span className="text-red-500">bans</span> a {gridFaction}
                  </>
                ) : (
                  <>
                    <span className="text-red-500">picks</span> a {gridFaction}
                  </>
                )}
              </p>
            </div>
          ) : (
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
                Half {state.halfNumber}
                {state.status !== "waiting" && state.status !== "drafting" &&
                  " · Locked"}
              </p>
              <p className="mt-1 text-2xl text-stone-100">
                {state.status === "completed"
                  ? "Half finished"
                  : state.status === "drafted"
                    ? "Draft complete"
                    : "Draft not open"}
              </p>
              {state.blockedReason && state.status !== "completed" && (
                <p className="mt-1 text-stone-400">{state.blockedReason}</p>
              )}
            </div>
          )}

          {(state.status === "waiting" || state.status === "drafting") && (
            <button
              onClick={() => undoMutation.mutate()}
              disabled={!state.canUndo || doneCount === 0 || isBusy}
              className="border border-stone-700 px-4 py-2 text-stone-300 transition-colors duration-100 hover:border-stone-500 hover:text-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {undoMutation.isPending ? "Undoing..." : "↶ Undo last"}
            </button>
          )}
        </div>

        {/* Sequence */}
        <ol className="flex flex-wrap gap-1 border-t border-stone-800 px-6 py-4">
          {state.sequence.map((a) => {
            const current = next?.index === a.index;
            return (
              <li
                key={a.index}
                title={`${sideLabel(a.side)} ${a.action}`}
                className={`border px-2 py-1 text-xs uppercase tracking-widest ${
                  current
                    ? "border-blood bg-blood text-white"
                    : a.done
                      ? "border-stone-800 bg-stone-900 text-stone-600"
                      : "border-stone-700 text-stone-400"
                }`}
              >
                {a.side === "hunter" ? "H" : "S"} · {a.action}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Sides */}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <SidePanel
          side="hunter"
          team={state.teams.hunter}
          state={state}
          active={next?.side === "hunter"}
        />
        <SidePanel
          side="survivor"
          team={state.teams.survivor}
          state={state}
          active={next?.side === "survivor"}
        />
      </div>

      {/* Action area */}
      {next && gridFaction && (
        <section className="mt-6 border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 px-6 py-4">
            <h2 className="text-xl capitalize text-stone-100">
              {next.action === "ban" ? "Ban" : "Pick"} a {gridFaction}
            </h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search characters..."
              className="w-60 border border-stone-700 bg-black px-3 py-1.5 text-stone-100 outline-none transition-colors duration-100 placeholder:text-stone-600 focus:border-blood"
            />
          </div>

          {next.action === "pick" && (
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-800 px-6 py-4">
              <span className="mr-2 text-sm uppercase tracking-widest text-stone-500">
                For player
              </span>
              {pickablePlayers.length === 0 ? (
                <span className="text-red-500">
                  No players left without a pick on this team.
                </span>
              ) : (
                pickablePlayers.map((p) => (
                  <button
                    key={p.playerId}
                    type="button"
                    aria-pressed={p.playerId === playerId}
                    onClick={() => setChosenPlayerId(p.playerId)}
                    className={`border px-3 py-1 transition-colors duration-100 ${
                      p.playerId === playerId
                        ? "border-blood bg-blood text-white"
                        : "border-stone-700 text-stone-300 hover:border-stone-500"
                    }`}
                  >
                    {p.playerName}
                  </button>
                ))
              )}
            </div>
          )}

          <ul className="grid max-h-[28rem] grid-cols-4 gap-2 overflow-y-auto p-4 sm:grid-cols-6 lg:grid-cols-8">
            {gridCharacters.map((c) => {
              const id = Number(c.id);
              const reason = unavailable.get(id);
              const selected = id === selectedCharacterId;
              return (
                <li key={id}>
                  <button
                    type="button"
                    disabled={!!reason || isBusy}
                    aria-pressed={selected}
                    onClick={() => setSelectedCharacterId(selected ? null : id)}
                    className={`group relative flex w-full flex-col items-center gap-1 border p-1 transition-colors duration-100 disabled:cursor-not-allowed ${
                      selected
                        ? "border-blood bg-blood/30"
                        : "border-stone-800 bg-black/60 hover:border-stone-500"
                    }`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-stone-900">
                      {c.ban_sprite_url && (
                        <Image
                          src={c.ban_sprite_url}
                          alt=""
                          fill
                          sizes="96px"
                          className={`object-cover ${reason ? "opacity-25 grayscale" : ""}`}
                        />
                      )}
                      {reason && (
                        <span className="absolute inset-x-0 bottom-0 bg-black/80 py-0.5 text-center text-[10px] uppercase tracking-widest text-red-500">
                          {reason}
                        </span>
                      )}
                    </div>
                    <span
                      className={`w-full truncate text-center text-xs ${reason ? "text-stone-600" : "text-stone-300"}`}
                    >
                      {c.name}
                    </span>
                  </button>
                </li>
              );
            })}
            {gridCharacters.length === 0 && (
              <li className="col-span-full py-8 text-center italic text-stone-600">
                No characters match your search.
              </li>
            )}
          </ul>

          <div className="flex flex-wrap items-center justify-end gap-4 border-t border-stone-800 px-6 py-4">
            {actionError && (
              <p className="mr-auto text-red-500">{actionError.message}</p>
            )}
            <button
              onClick={confirm}
              disabled={
                !selectedCharacter ||
                isBusy ||
                (next.action === "pick" && playerId === null)
              }
              className="border-2 border-blood px-6 py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isBusy
                ? "Saving..."
                : selectedCharacter
                  ? `Confirm ${next.action}: ${selectedCharacter.name}`
                  : `Select a character to ${next.action}`}
            </button>
          </div>
        </section>
      )}

      {!next && actionError && (
        <p className="mt-4 text-red-500">{actionError.message}</p>
      )}

      {/* Result, once the draft is locked */}
      {(state.status === "drafted" || state.status === "completed") && (
        <ResultPanel
          key={state.halfId}
          state={state}
          halves={halves}
          gameId={gameId}
          matchId={matchId}
        />
      )}

      {/* Where to go next */}
      {state.status === "completed" && !winner && (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
          {state.nextHalf ? (
            state.nextHalf.gameId === gameId ? (
              <button
                onClick={() => {
                  setChosenHalfId(state.nextHalf!.halfId);
                  resetSelection();
                }}
                className={primaryButton}
              >
                Next: Half {state.nextHalf.halfNumber} →
              </button>
            ) : (
              <Link href={gameHref(state.nextHalf.gameId)} className={primaryButton}>
                Next: Game {state.nextHalf.gameNumber} →
              </Link>
            )
          ) : state.match.needsTiebreaker && !state.isTiebreaker ? (
            <Link href={`${matchHref}/games/create`} className={primaryButton}>
              Points are level: create the tiebreaker →
            </Link>
          ) : !state.isTiebreaker ? (
            <Link href={`${matchHref}/games/create`} className={primaryButton}>
              Create the next game →
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}

const primaryButton =
  "border-2 border-blood px-6 py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

const ESCAPE_OPTIONS = [4, 3, 2, 1, 0];

/**
 * Half result entry. Regular games: the number of survivors who escaped,
 * which sets both teams' points. Tiebreaker games have no points: each half
 * is marked finished, then the operator picks the winner.
 */
function ResultPanel({
  state,
  halves,
  gameId,
  matchId,
}: {
  state: DraftState;
  halves: GameHalf[];
  gameId: number;
  matchId: number;
}) {
  const queryClient = useQueryClient();
  const saved = state.result?.escapes ?? null;
  const [editing, setEditing] = useState(false);
  const [escapes, setEscapes] = useState<number | null>(saved);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["draftState"] });
    queryClient.invalidateQueries({ queryKey: ["gameHalves", gameId] });
    queryClient.invalidateQueries({ queryKey: ["matchSummary", matchId] });
    queryClient.invalidateQueries({ queryKey: ["gamesList", matchId] });
  };

  const resultMutation = useMutation({
    mutationFn: (value: number | null) => setHalfResult(state.halfId, value),
    onSuccess: () => {
      setEditing(false);
      refresh();
    },
  });
  const winnerMutation = useMutation({
    mutationFn: (teamId: number) => setTiebreakerWinner(gameId, teamId),
    onSuccess: refresh,
  });

  const { hunter, survivor } = state.teams;
  const isCompleted = state.status === "completed";
  const allHalvesDone =
    halves.length > 0 &&
    halves.every((h) => h.isCompleted || (h.id === state.halfId && isCompleted));
  const error = resultMutation.error ?? winnerMutation.error;

  // Tiebreaker
  if (state.isTiebreaker) {
    const tbWinner = state.match.tiebreakerWinnerTeamId;
    return (
      <section className="mt-6 border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
        <div className="h-1 bg-blood" />
        <div className="flex flex-col gap-4 px-6 py-5">
          <h2 className="text-xl text-stone-100">Tiebreaker result</h2>
          <p className="text-stone-400">
            The tiebreaker has no points. Mark each half as played; the
            winner is the team whose game lasted longer.
          </p>

          {!isCompleted ? (
            <button
              onClick={() => resultMutation.mutate(null)}
              disabled={!state.canEnterResult || resultMutation.isPending}
              className={`${primaryButton} self-start`}
            >
              {resultMutation.isPending
                ? "Saving..."
                : `Mark half ${state.halfNumber} as played`}
            </button>
          ) : !allHalvesDone ? (
            <p className="text-stone-300">
              Half {state.halfNumber} played. Play the other half, then pick
              the winner.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm uppercase tracking-widest text-stone-500">
                Winner
              </span>
              {[hunter, survivor]
                .sort((a, b) => a.id - b.id)
                .map((team) => (
                  <button
                    key={team.id}
                    onClick={() => winnerMutation.mutate(team.id)}
                    disabled={winnerMutation.isPending || tbWinner !== null}
                    aria-pressed={tbWinner === team.id}
                    className={`border px-5 py-2 text-lg transition-colors duration-100 disabled:cursor-not-allowed ${
                      tbWinner === team.id
                        ? "border-blood bg-blood text-white"
                        : "border-stone-700 text-stone-300 hover:border-blood hover:text-stone-100 disabled:opacity-40"
                    }`}
                  >
                    {team.name}
                  </button>
                ))}
            </div>
          )}
          {error && <p className="text-red-500">{error.message}</p>}
        </div>
      </section>
    );
  }

  // Regular half
  const showForm = !isCompleted || editing;
  const preview = escapes === null ? null : halfPoints(escapes);

  return (
    <section className="mt-6 border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
      <div className="h-1 bg-blood" />
      <div className="flex flex-col gap-5 px-6 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-xl text-stone-100">
            Half {state.halfNumber} result
          </h2>
          {isCompleted && !editing && state.canEditResult && (
            <button
              onClick={() => {
                setEscapes(saved);
                setEditing(true);
              }}
              className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
            >
              Edit result
            </button>
          )}
        </div>

        {!showForm && state.result?.points ? (
          <Score
            survivor={survivor}
            hunter={hunter}
            points={state.result.points}
            escapes={saved}
          />
        ) : (
          <>
            {!state.canEnterResult && !isCompleted ? (
              <p className="text-stone-400">{state.blockedReason}</p>
            ) : (
              <>
                <div>
                  <p className="mb-2 text-sm uppercase tracking-widest text-stone-500">
                    Survivors escaped ({survivor.acronym})
                  </p>
                  <div className="flex flex-wrap gap-0">
                    {ESCAPE_OPTIONS.map((n) => {
                      const p = halfPoints(n);
                      const active = escapes === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setEscapes(n)}
                          className={`flex flex-col items-center border px-5 py-2 transition-colors duration-100 not-last:border-r-0 ${
                            active
                              ? "border-blood bg-blood text-white"
                              : "border-stone-700 text-stone-300 hover:text-stone-100"
                          }`}
                        >
                          <span className="text-2xl font-semibold">{n}</span>
                          <span
                            className={`text-xs ${active ? "text-white/80" : "text-stone-500"}`}
                          >
                            {p.survivor}-{p.hunter}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {preview && (
                  <Score
                    survivor={survivor}
                    hunter={hunter}
                    points={preview}
                    escapes={escapes}
                  />
                )}

                <div className="flex flex-wrap items-center justify-end gap-4">
                  {editing && (
                    <button
                      onClick={() => setEditing(false)}
                      className="text-stone-400 hover:text-stone-100"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={() => escapes !== null && resultMutation.mutate(escapes)}
                    disabled={escapes === null || resultMutation.isPending}
                    className={primaryButton}
                  >
                    {resultMutation.isPending ? "Saving..." : "Save result"}
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {error && <p className="text-red-500">{error.message}</p>}
      </div>
    </section>
  );
}

function Score({
  survivor,
  hunter,
  points,
  escapes,
}: {
  survivor: DraftTeam;
  hunter: DraftTeam;
  points: { hunter: number; survivor: number };
  escapes: number | null;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border border-stone-800 bg-black/40 px-6 py-4">
      <div className="min-w-0 text-right">
        <p className="text-xs uppercase tracking-[0.3em] text-stone-500">Survivors</p>
        <p className="truncate text-lg text-stone-100">{survivor.name}</p>
      </div>
      <p className="font-heading text-4xl text-stone-100">
        {points.survivor}
        <span className="mx-2 text-blood">–</span>
        {points.hunter}
      </p>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-[0.3em] text-stone-500">Hunter</p>
        <p className="truncate text-lg text-stone-100">{hunter.name}</p>
      </div>
      {escapes !== null && (
        <p className="col-span-3 text-center text-sm text-stone-500">
          {escapes} escaped · {4 - escapes} eliminated
        </p>
      )}
    </div>
  );
}

function SocketBadge({ status }: { status: string }) {
  const live = status === "live";
  return (
    <span
      className={`flex items-center gap-2 text-sm uppercase tracking-widest ${live ? "text-stone-300" : "text-stone-500"}`}
    >
      <span
        className={`size-2 rounded-full ${live ? "bg-red-500" : "bg-stone-600"}`}
      />
      {live ? "Live" : status === "connecting" ? "Connecting" : "Reconnecting"}
    </span>
  );
}

function SidePanel({
  side,
  team,
  state,
  active,
}: {
  side: DraftSide;
  team: DraftTeam;
  state: DraftState;
  active: boolean;
}) {
  const banSlots = state.sequence.filter(
    (a) => a.side === side && a.action === "ban",
  ).length;
  const bans = state.bans.filter((b) => b.teamId === team.id);
  const players = state.players.filter((p) => p.teamId === team.id);

  return (
    <div
      className={`border bg-stone-950/80 backdrop-blur-sm transition-colors duration-100 ${active ? "border-blood" : "border-stone-800"}`}
    >
      <div className={`h-1 ${active ? "bg-blood" : "bg-stone-800"}`} />
      <div className="flex flex-col gap-5 p-5">
        <div className="flex items-center gap-3">
          <div className="relative size-12 shrink-0 border border-stone-800 bg-black">
            {team.logoUrl && (
              <Image
                src={team.logoUrl}
                alt=""
                fill
                sizes="48px"
                className="object-contain p-1"
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.3em] text-stone-500">
              {sideLabel(side)}
            </p>
            <p className="truncate text-xl font-semibold text-stone-100">
              {team.name}
            </p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm uppercase tracking-widest text-stone-500">
            Bans{" "}
            <span className="text-stone-600">
              ({side === "hunter" ? "survivors" : "hunters"})
            </span>
          </p>
          {banSlots === 0 ? (
            <p className="italic text-stone-600">No bans this round.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: banSlots }, (_, i) => {
                const ban = bans[i];
                return (
                  <div
                    key={i}
                    title={ban?.characterName}
                    className="relative size-14 overflow-hidden border border-stone-700 bg-black"
                  >
                    {ban?.spriteUrl ? (
                      <Image
                        src={ban.spriteUrl}
                        alt={ban.characterName}
                        fill
                        sizes="56px"
                        className="object-cover grayscale"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-xs text-stone-700">
                        {i + 1}
                      </span>
                    )}
                    {ban && (
                      <span className="absolute inset-0 border-2 border-red-600/70" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <p className="mb-2 text-sm uppercase tracking-widest text-stone-500">
            Picks
          </p>
          <ul className="flex flex-col gap-2">
            {players.map((p) => (
              <li
                key={p.playerId}
                className="flex items-center gap-3 border border-stone-800 bg-black/40 p-2"
              >
                <div className="relative size-10 shrink-0 overflow-hidden border border-stone-800 bg-stone-900">
                  {p.spriteUrl && (
                    <Image
                      src={p.spriteUrl}
                      alt=""
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-stone-200">{p.playerName}</p>
                  <p
                    className={`truncate text-sm ${p.characterName ? "text-stone-400" : "italic text-stone-600"}`}
                  >
                    {p.characterName ?? "Not picked"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
