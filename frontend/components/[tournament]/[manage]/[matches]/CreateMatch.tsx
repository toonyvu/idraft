"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getTournamentTeams } from "@/api/teams";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import type {
  TeamGet,
  TournamentStatus,
  TournamentTeams,
} from "@/types/types";
import { getTournamentStatus } from "@/api/tournaments";
import { createTournamentMatch } from "@/api/matches";

type Props = {
  tournamentId: number;
};

const BEST_OF_OPTIONS = ["1", "3", "5"] as const;

export default function CreateMatch({ tournamentId }: Props) {
  const queryClient = useQueryClient();
  const [selectedTeams, setSelectedTeams] = useState<number[]>([]);
  const [bestOf, setBestOf] = useState<string>("");
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState(false);

  const { data: status, isLoading: statusIsLoading } =
    useQuery<TournamentStatus>({
      queryKey: ["TournamentStatusQuery", tournamentId],
      queryFn: async () => {
        const status = await getTournamentStatus(tournamentId);
        return status;
      },
    });

  const {
    data: teams,
    isLoading: teamsIsLoading,
    isError: teamsIsError,
  } = useQuery<TournamentTeams>({
    queryKey: ["TeamsQuery", tournamentId],

    queryFn: async () => {
      const res = await getTournamentTeams(tournamentId);
      return res;
    },
  });

  const createMatchMutation = useMutation({
    mutationFn: () =>
      createTournamentMatch(tournamentId, Number(bestOf), selectedTeams),

    onSuccess: () => {
      setSelectedTeams([]);
      setBestOf("");
      setCreated(true);
      queryClient.invalidateQueries({
        queryKey: ["MatchesQuery", tournamentId],
      });
    },
  });

  const toggleTeam = (teamId: number) => {
    setCreated(false);
    setFormError("");
    setSelectedTeams((current) => {
      if (current.includes(teamId)) {
        return current.filter((id) => id !== teamId);
      }

      if (current.length >= 2) {
        return current;
      }

      return [...current, teamId];
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (selectedTeams.length !== 2) {
      setFormError("Select two teams.");
      return;
    }

    if (!bestOf) {
      setFormError("Choose a match format.");
      return;
    }

    setFormError("");
    createMatchMutation.mutate();
  };

  const isStarted = status === "in_progress";
  const teamById = (teamId: number | undefined) =>
    teams?.find((team) => team.id === teamId);
  const [teamA, teamB] = [teamById(selectedTeams[0]), teamById(selectedTeams[1])];

  const header = (
    <header className="flex flex-wrap items-end justify-between gap-6 border-b border-blood pb-6">
      <div>
        <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
          New Match
        </p>
        <h1 className="mt-1 text-4xl font-semibold tracking-wide text-stone-100">
          Create Match
        </h1>
      </div>
      <Link
        href={`/tournaments/${tournamentId}/matches`}
        className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
      >
        ← All matches
      </Link>
    </header>
  );

  if (statusIsLoading || teamsIsLoading) {
    return (
      <div className="mx-auto max-w-5xl px-10 py-10">
        {header}
        <p className="mt-8 text-lg italic text-stone-500">Loading...</p>
      </div>
    );
  }

  if (teamsIsError) {
    return (
      <div className="mx-auto max-w-5xl px-10 py-10">
        {header}
        <div className="mt-8 border border-blood bg-blood/10 p-6 text-center">
          <p className="text-lg text-stone-200">
            Something went wrong while fetching teams.
          </p>
          <p className="text-stone-500">Please refresh the page to try again.</p>
        </div>
      </div>
    );
  }

  if (!isStarted || !teams || teams.length < 2) {
    return (
      <div className="mx-auto max-w-5xl px-10 py-10">
        {header}
        <div className="mt-8 border border-dashed border-stone-700 px-6 py-16 text-center">
          <h2 className="text-2xl text-stone-200">
            {!isStarted ? "Tournament not started" : "Not enough teams"}
          </h2>
          <p className="mt-2 text-stone-500">
            {!isStarted
              ? "Start the tournament from the Overview page before creating matches."
              : "A match needs two teams. Add more teams from the Manage Teams page."}
          </p>
          <Link
            href={
              !isStarted
                ? `/tournaments/${tournamentId}`
                : `/tournaments/${tournamentId}/teams/manage`
            }
            className="mt-6 inline-block border-2 border-blood px-5 py-2 font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white"
          >
            {!isStarted ? "Go to Overview" : "Go to Manage Teams"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      {header}

      <form
        onSubmit={handleSubmit}
        className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem]"
      >
        <div className="flex flex-col gap-10">
          {/* Step 1: teams */}
          <section>
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="text-2xl text-stone-100">
                <span className="mr-3 font-sans text-lg text-blood">01</span>
                Select Teams
              </h2>
              <span className="text-stone-500">
                {selectedTeams.length}/2 selected
              </span>
            </div>

            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {teams.map((team: TeamGet) => {
                const order = selectedTeams.indexOf(team.id);
                const isSelected = order !== -1;
                const isDisabled = !isSelected && selectedTeams.length >= 2;

                return (
                  <li key={team.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      disabled={isDisabled}
                      onClick={() => toggleTeam(team.id)}
                      className={`relative flex w-full flex-col items-center gap-2 border p-4 text-center backdrop-blur-sm transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-40 ${
                        isSelected
                          ? "border-blood bg-blood/20"
                          : "border-stone-800 bg-stone-950/80 hover:border-stone-500"
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute top-2 left-2 flex size-6 items-center justify-center bg-blood text-sm font-semibold text-white">
                          {order + 1}
                        </span>
                      )}
                      <div className="flex size-16 items-center justify-center border border-stone-800 bg-black">
                        <Image
                          src={team.logo_url}
                          width={52}
                          height={52}
                          alt={team.name}
                          className="object-contain"
                        />
                      </div>
                      <div className="w-full min-w-0">
                        <p className="truncate font-semibold text-stone-100">
                          {team.name}
                        </p>
                        <p className="text-sm uppercase tracking-widest text-stone-500">
                          {team.acronym}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Step 2: format */}
          <section>
            <h2 className="mb-4 text-2xl text-stone-100">
              <span className="mr-3 font-sans text-lg text-blood">02</span>
              Match Format
            </h2>

            <fieldset>
              <legend className="sr-only">Best of</legend>
              <div className="grid max-w-md grid-cols-3">
                {BEST_OF_OPTIONS.map((option) => (
                  <label
                    key={option}
                    className="cursor-pointer border border-stone-700 bg-stone-950/80 py-3 text-center text-lg text-stone-400 transition-colors duration-100 not-last:border-r-0 hover:text-stone-100 has-checked:border-blood has-checked:bg-blood has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-stone-400"
                  >
                    <input
                      type="radio"
                      name="bestOf"
                      value={option}
                      className="sr-only"
                      checked={bestOf === option}
                      onChange={() => {
                        setBestOf(option);
                        setCreated(false);
                        setFormError("");
                      }}
                    />
                    Best of {option}
                  </label>
                ))}
              </div>
            </fieldset>
          </section>
        </div>

        {/* Summary */}
        <aside className="h-fit border border-stone-800 bg-stone-950/80 backdrop-blur-sm lg:sticky lg:top-6">
          <div className="h-1 bg-blood" />
          <div className="flex flex-col gap-5 p-5">
            <h2 className="text-xl text-stone-100">Match Preview</h2>

            <div className="flex flex-col items-center gap-3">
              <PreviewTeam team={teamA} />
              <div className="flex flex-col items-center">
                <span className="font-heading text-2xl text-blood">VS</span>
                <span className="text-sm uppercase tracking-widest text-stone-500">
                  {bestOf ? `Best of ${bestOf}` : "Format not set"}
                </span>
              </div>
              <PreviewTeam team={teamB} />
            </div>

            {created && (
              <p className="border border-stone-700 bg-stone-900 px-3 py-2 text-sm text-stone-200">
                Match created.{" "}
                <Link
                  href={`/tournaments/${tournamentId}/matches`}
                  className="underline decoration-blood underline-offset-4 hover:text-white"
                >
                  View all matches
                </Link>
              </p>
            )}

            {(formError || createMatchMutation.isError) && (
              <p className="border border-blood bg-blood/10 px-3 py-2 text-sm text-stone-200">
                {formError || createMatchMutation.error?.message}
              </p>
            )}

            <button
              type="submit"
              disabled={createMatchMutation.isPending}
              className="border-2 border-blood py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white disabled:cursor-wait disabled:opacity-60"
            >
              {createMatchMutation.isPending ? "Creating..." : "Create Match"}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}

function PreviewTeam({ team }: { team: TeamGet | undefined }) {
  return (
    <div className="flex w-full items-center gap-3 border border-stone-800 bg-black/60 p-3">
      <div className="flex size-10 shrink-0 items-center justify-center border border-stone-800 bg-black">
        {team && (
          <Image
            src={team.logo_url}
            width={32}
            height={32}
            alt={team.name}
            className="object-contain"
          />
        )}
      </div>
      <p
        className={`min-w-0 truncate ${team ? "text-stone-100" : "italic text-stone-600"}`}
      >
        {team ? team.name : "Select a team"}
      </p>
    </div>
  );
}
