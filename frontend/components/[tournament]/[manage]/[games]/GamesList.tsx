"use client";

import { getMatchGames } from "@/api/games";
import type { Game, GamesList as GamesListType, MatchTeam } from "@/types/types";
import type { GameSummary, MatchSummary } from "@/types/draft";

type Props = {
  tournamentId: number;
  matchId: number;
  summary?: MatchSummary;
  teams: [MatchTeam, MatchTeam];
};
import Image from "next/image";
import Link from "next/link";

import { useQuery } from "@tanstack/react-query";

export default function GamesList({
  tournamentId,
  matchId,
  summary,
  teams,
}: Props) {
  const {
    data: games,
    isLoading,
    isError,
  } = useQuery<GamesListType>({
    queryKey: ["gamesList", matchId],

    queryFn: async () => {
      const res = await getMatchGames(Number(matchId));
      return res;
    },
  });

  if (isLoading) {
    return <p className="text-lg italic text-stone-500">Loading games...</p>;
  }

  if (isError) {
    return (
      <p className="border border-blood bg-blood/10 p-4 text-stone-300">
        Something went wrong while fetching games.
      </p>
    );
  }

  if (!games || games.length === 0) {
    return (
      <div className="border border-dashed border-stone-700 px-6 py-12 text-center">
        <p className="text-lg text-stone-300">No games yet.</p>
        <p className="mt-1 text-stone-500">
          Create the first game with the New Game button.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {games.map((game: Game) => {
        const result = summary?.games.find((g) => g.gameId === Number(game.id));
        return (
        <li key={game.id}>
          <Link
            href={`/tournaments/${tournamentId}/matches/${matchId}/games/${game.id}/draft`}
            className="group block overflow-hidden border border-stone-800 bg-stone-950/80 backdrop-blur-sm transition-colors duration-100 hover:border-blood"
          >
            <div className="relative aspect-video bg-black">
              {game.map_img_url && (
                <Image
                  src={game.map_img_url}
                  alt={game.map_name ?? "Map"}
                  fill
                  sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                  className="object-cover opacity-70"
                />
              )}
              <div className="absolute inset-0 bg-linear-to-t from-black via-black/30 to-transparent" />
              <span className="absolute top-3 left-3 bg-blood px-2 py-0.5 text-sm font-semibold uppercase tracking-widest text-white">
                {game.is_tiebreaker ? "Tiebreaker" : `Game ${game.game_number}`}
              </span>
              {result && <GameStatusTag result={result} />}
              <p className="absolute right-3 bottom-3 left-3 truncate font-heading text-xl text-stone-100">
                {game.map_name ?? "Unknown map"}
              </p>
            </div>
            {result && <GameScore result={result} teams={teams} />}
            <div className="flex items-center justify-between px-4 py-2 text-stone-400 transition-colors duration-100 group-hover:bg-blood group-hover:text-white">
              <span>{result?.isComplete ? "View draft & result" : "Ban / Pick"}</span>
              <span aria-hidden>→</span>
            </div>
          </Link>
        </li>
        );
      })}
    </ul>
  );
}

function GameStatusTag({ result }: { result: GameSummary }) {
  const label = result.isComplete
    ? "Final"
    : result.halves.some((h) => h.status !== "waiting")
      ? "Live"
      : "Upcoming";
  return (
    <span
      className={`absolute top-3 right-3 border px-2 py-0.5 text-xs uppercase tracking-widest ${
        label === "Live"
          ? "border-red-500 text-red-500"
          : "border-stone-600 text-stone-300"
      }`}
    >
      {label}
    </span>
  );
}

/** Per-team game score with each half's points, and W/D/L. */
function GameScore({
  result,
  teams,
}: {
  result: GameSummary;
  teams: [MatchTeam, MatchTeam];
}) {
  return (
    <ul className="flex flex-col border-b border-stone-800">
      {teams.map((team) => {
        const id = Number(team.id);
        const outcome = !result.isComplete
          ? null
          : result.winnerTeamId === null
            ? "D"
            : result.winnerTeamId === id
              ? "W"
              : "L";
        return (
          <li
            key={id}
            className="flex items-center gap-3 px-4 py-1.5 not-last:border-b not-last:border-stone-900"
          >
            <span className="w-14 truncate text-sm uppercase tracking-widest text-stone-400">
              {team.acronym}
            </span>
            {result.isTiebreaker ? (
              <span className="mr-auto text-sm italic text-stone-600">
                No points
              </span>
            ) : (
              <span className="mr-auto flex gap-1 text-sm text-stone-500">
                {result.halves.map((h) => (
                  <span key={h.halfId} className="w-5 text-center">
                    {h.points?.[id] ?? "–"}
                  </span>
                ))}
              </span>
            )}
            {!result.isTiebreaker && (
              <span className="text-lg font-semibold text-stone-100">
                {result.points[id] ?? 0}
              </span>
            )}
            <span
              className={`w-6 text-center text-sm font-semibold ${
                outcome === "W"
                  ? "text-red-500"
                  : outcome === "L"
                    ? "text-stone-600"
                    : "text-stone-400"
              }`}
            >
              {outcome ?? ""}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
