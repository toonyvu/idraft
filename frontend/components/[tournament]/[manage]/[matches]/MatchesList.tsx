"use client";

import Link from "next/link";
import MatchCard from "./MatchCard";
import { useQuery } from "@tanstack/react-query";
import { getTournamentMatches } from "@/api/matches";
import { getTournamentById } from "@/api/tournaments";
import StatusBadge from "@/components/StatusBadge";
import type { MatchList, Tournament } from "@/types/types";

type Props = {
  tournamentId: number;
};

export default function MatchesList({ tournamentId }: Props) {
  const { data: tournament } = useQuery<Tournament>({
    queryKey: ["tournamentQuery", tournamentId],
    queryFn: () => getTournamentById(tournamentId),
  });

  const {
    data: matches,
    isError,
    isLoading,
  } = useQuery<MatchList>({
    queryKey: ["MatchesQuery", tournamentId],

    queryFn: async () => {
      const res = await getTournamentMatches(tournamentId);

      return res;
    },
  });

  const canCreateMatch = tournament?.status === "in_progress";

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-blood pb-6">
        <div className="min-w-0">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
            {tournament?.name ?? "Tournament"}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-4">
            <h1 className="text-4xl font-semibold tracking-wide text-stone-100">
              Matches
            </h1>
            {tournament && <StatusBadge status={tournament.status} />}
          </div>
        </div>

        {canCreateMatch && (
          <Link
            href={`/tournaments/${tournamentId}/matches/create`}
            className="border-2 border-blood px-5 py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white"
          >
            + New Match
          </Link>
        )}
      </header>

      {/* Content */}
      <div className="mt-8">
        {isLoading ? (
          <p className="text-lg italic text-stone-500">Loading matches...</p>
        ) : isError ? (
          <div className="border border-blood bg-blood/10 p-6 text-center">
            <p className="text-lg text-stone-200">
              Something went wrong while fetching matches.
            </p>
            <p className="text-stone-500">Please refresh the page to try again.</p>
          </div>
        ) : !matches || matches.length === 0 ? (
          <div className="border border-dashed border-stone-700 px-6 py-16 text-center">
            <h2 className="text-2xl text-stone-200">No matches yet</h2>
            <p className="mt-2 text-stone-500">
              {canCreateMatch
                ? "Create the first match with the New Match button above."
                : "Matches can be created once the tournament has started."}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {matches.map((match, index) => (
              <li key={match.id}>
                <MatchCard
                  match={match}
                  matchNumber={index + 1}
                  tournamentId={tournamentId}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
