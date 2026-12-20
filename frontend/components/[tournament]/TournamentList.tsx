"use client";

import { useQuery, QueryClient, useMutation } from "@tanstack/react-query";
import { deleteTournament, getAllTournaments } from "@/api/tournaments";
import { useRouter } from "next/navigation";

import type { Tournament, TournamentList } from "@/types/types";
import StatusBadge from "@/components/StatusBadge";
import { queryClient } from "@/app/queryClient";

export default function TournamentList() {
  const router = useRouter();

  const {
    data: tournaments,
    isLoading,
    isError,
  } = useQuery<TournamentList>({
    queryKey: ["tournamentsQuery"],
    queryFn: async () => {
      const result = await getAllTournaments();
      return result;
    },
  });

  const deleteTournamentMutation = useMutation({
    mutationFn: (tournamentId: number) => deleteTournament(tournamentId),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["tournamentsQuery"],
      });
    },
  });

  console.log(tournaments);

  if (isLoading) {
    return (
      <p className="mt-10 text-center text-lg italic text-stone-500">
        Fetching tournaments...
      </p>
    );
  }

  if (isError) {
    return (
      <div className="mt-10 border border-blood bg-blood/10 p-6 text-center">
        <p className="text-lg text-stone-200">
          Something went wrong while fetching tournaments.
        </p>
        <p className="text-stone-500">Please refresh the page to try again.</p>
      </div>
    );
  }

  if (!tournaments || tournaments.length === 0) {
    return (
      <div className="mt-10 border border-dashed border-stone-700 px-6 py-16 text-center">
        <h2 className="text-2xl text-stone-200">No tournaments yet</h2>
        <p className="mt-2 text-stone-500">
          Create your first tournament with the{" "}
          <span className="text-stone-300">New Tournament</span> button above.
        </p>
      </div>
    );
  }

  return (
    <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {tournaments.map((tournament: Tournament) => (
        <li
          key={tournament.id}
          className="flex flex-col border border-stone-800 bg-stone-950/80 backdrop-blur-sm transition-colors duration-100 hover:border-blood"
        >
          <div className="h-1 bg-blood" />

          <div className="flex flex-1 flex-col gap-3 p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-semibold text-stone-100">
                {tournament.name}
              </h2>
              <StatusBadge status={tournament.status} />
            </div>

            <p className="flex-1 text-stone-400">
              {tournament.description || (
                <span className="italic text-stone-600">No description.</span>
              )}
            </p>

            <p className="text-sm text-stone-500">
              Created {new Date(tournament.created_at).toLocaleDateString()}
            </p>
          </div>

          <div className="flex border-t border-stone-800">
            <button
              className="flex-1 py-2 text-lg font-semibold text-stone-200 transition-colors duration-100 hover:bg-blood hover:text-white"
              onClick={() => {
                router.push(`/tournaments/${tournament.id}`);
              }}
            >
              Open
            </button>
            <button
              className="border-l border-stone-800 px-5 py-2 text-stone-500 transition-colors duration-100 hover:bg-stone-900 hover:text-red-500"
              onClick={() => {
                deleteTournamentMutation.mutate(tournament.id);
              }}
            >
              Delete
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

