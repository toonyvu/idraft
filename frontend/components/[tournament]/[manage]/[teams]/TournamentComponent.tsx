"use client";

import type { TeamGet, Tournament } from "@/types/types";
import type { TournamentTeams } from "@/types/types";
type Props = {
  id: number;
};

import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { changeTournamentStatus, getTournamentById } from "@/api/tournaments";
import { uploadTeamImage } from "@/lib/uploadImages";
import { createTeam, getTournamentTeams } from "@/api/teams";
import { deleteTeam } from "@/api/teams";
import Image from "next/image";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
type TeamInsert = {
  teamName: string;
  image_url: string;
  acronym: string;
};

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function TournamentComponent({ id }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isStartDialogOpen, setIsStartDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const startTournamentMutation = useMutation({
    mutationFn: () => changeTournamentStatus(Number(id), "in_progress"),

    onSuccess: () => {
      setIsStartDialogOpen(false);

      // Every query that shows or depends on this tournament's status.
      queryClient.invalidateQueries({ queryKey: ["tournamentQuery", id] });
      queryClient.invalidateQueries({
        queryKey: ["TournamentStatusQuery", id],
      });
      queryClient.invalidateQueries({ queryKey: ["tournamentsQuery"] });
      queryClient.invalidateQueries({ queryKey: ["TeamQuery"] });
    },
  });

  const removeTeamMutation = useMutation({
    mutationFn: (teamId: number) => deleteTeam(teamId, Number(id)),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["TeamsQuery", id] });
    },
  });
  const [formData, setFormData] = useState<TeamInsert>({
    teamName: "",
    image_url: "",
    acronym: "",
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    try {
      setUploading(true);
      const imgUrl = await uploadTeamImage(file);

      setFormData((prev) => ({
        ...prev,
        image_url: imgUrl,
      }));
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const {
    data: tournament,
    isError: isTournamentError,
    isLoading: isTournamentLoading,
  } = useQuery<Tournament>({
    queryKey: ["tournamentQuery", id],

    queryFn: async () => {
      const res = getTournamentById(Number(id));

      return res;
    },
  });

  const { data: teams, isError: isTeamsError } = useQuery<TournamentTeams>({
    queryKey: ["TeamsQuery", id],
    queryFn: async () => {
      const res = await getTournamentTeams(id);
      return res;
    },
  });

  if (isTournamentLoading) {
    return (
      <p className="px-10 py-10 text-lg italic text-stone-500">
        Loading tournament...
      </p>
    );
  }

  if (isTournamentError || !tournament) {
    return (
      <div className="px-10 py-10">
        <div className="border border-blood bg-blood/10 p-6 text-center">
          <p className="text-lg text-stone-200">
            Something went wrong while fetching this tournament.
          </p>
          <p className="text-stone-500">Please refresh the page to try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-blood pb-6">
        <div className="min-w-0">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
            Tournament Overview
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-4">
            <h1 className="text-4xl font-semibold tracking-wide text-stone-100">
              {tournament.name}
            </h1>
            <StatusBadge status={tournament.status} />
          </div>
          <p className="mt-3 max-w-2xl text-lg text-stone-400">
            {tournament.description || (
              <span className="italic text-stone-600">No description.</span>
            )}
          </p>
        </div>

        {tournament.status === "created" && (
          <Dialog
            open={isStartDialogOpen}
            onOpenChange={(open) => {
              setIsStartDialogOpen(open);
              if (!open) startTournamentMutation.reset();
            }}
          >
            <DialogTrigger
              render={
                <button className="border-2 border-blood px-5 py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white">
                  Start Tournament
                </button>
              }
            ></DialogTrigger>
            <DialogContent className="rounded-none border border-blood bg-stone-950 text-stone-200 ring-0">
              <DialogHeader>
                <DialogTitle className="text-2xl text-stone-100">
                  Start Tournament
                </DialogTitle>
                <DialogDescription className="text-base text-stone-400">
                  Once the tournament starts, you can no longer add or remove
                  teams or change team rosters.{" "}
                  <span className="font-semibold text-red-500">
                    This cannot be undone.
                  </span>
                </DialogDescription>
              </DialogHeader>
              {startTournamentMutation.isError && (
                <p className="border border-blood bg-blood/10 px-3 py-2 text-stone-200">
                  {startTournamentMutation.error.message}
                </p>
              )}
              <DialogFooter>
                <DialogClose
                  render={
                    <button className="border border-stone-700 px-4 py-2 text-stone-300 transition-colors duration-100 hover:bg-stone-800">
                      Cancel
                    </button>
                  }
                />
                <button
                  className="border-2 border-blood bg-blood px-4 py-2 font-semibold text-white transition-colors duration-100 hover:bg-transparent hover:text-blood disabled:cursor-wait disabled:opacity-60"
                  disabled={startTournamentMutation.isPending}
                  onClick={() => {
                    startTournamentMutation.mutate();
                  }}
                >
                  {startTournamentMutation.isPending
                    ? "Starting..."
                    : "Start Tournament"}
                </button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      {/* Teams */}
      <section className="mt-10">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl text-stone-100">
            Competing Teams
            <span className="ml-3 font-sans text-lg text-stone-500">
              {teams?.length ?? 0}
            </span>
          </h2>
          <Link
            href={`/tournaments/${id}/teams/manage`}
            className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
          >
            Manage teams →
          </Link>
        </div>

        {isTeamsError ? (
          <p className="border border-blood bg-blood/10 p-4 text-stone-300">
            Something went wrong while fetching teams.
          </p>
        ) : !teams || teams.length === 0 ? (
          <div className="border border-dashed border-stone-700 px-6 py-12 text-center">
            <p className="text-lg text-stone-300">No teams yet.</p>
            <p className="mt-1 text-stone-500">
              Add teams from the{" "}
              <Link
                href={`/tournaments/${id}/teams/manage`}
                className="text-stone-300 underline decoration-blood underline-offset-4 hover:text-stone-100"
              >
                Manage Teams
              </Link>{" "}
              page.
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {teams.map((team: TeamGet) => (
              <li
                key={team.id}
                className="flex items-center gap-4 border border-stone-800 bg-stone-950/80 p-4 backdrop-blur-sm transition-colors duration-100 hover:border-blood"
              >
                <div className="flex size-14 shrink-0 items-center justify-center border border-stone-800 bg-black">
                  <Image
                    src={team.logo_url}
                    width={44}
                    height={44}
                    alt={team.name}
                    className="object-contain"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-semibold text-stone-100">
                    {team.name}
                  </p>
                  <p className="text-sm uppercase tracking-widest text-stone-500">
                    {team.acronym}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    className="border border-stone-700 px-3 py-1 text-stone-200 transition-colors duration-100 hover:border-blood hover:bg-blood hover:text-white"
                    onClick={() => {
                      router.push(`/tournaments/${id}/teams/manage/${team.id}`);
                    }}
                  >
                    Roster
                  </button>
                  <button
                    className="px-3 py-1 text-sm text-stone-500 transition-colors duration-100 hover:text-red-500 disabled:cursor-wait disabled:opacity-60"
                    disabled={
                      removeTeamMutation.isPending &&
                      removeTeamMutation.variables === team.id
                    }
                    onClick={() => {
                      removeTeamMutation.mutate(team.id);
                    }}
                  >
                    {removeTeamMutation.isPending &&
                    removeTeamMutation.variables === team.id
                      ? "Removing..."
                      : "Remove"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Matches */}
      <section className="mt-12">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl text-stone-100">Matches</h2>
          <Link
            href={`/tournaments/${id}/matches`}
            className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
          >
            View all matches →
          </Link>
        </div>

        <div className="border border-dashed border-stone-700 px-6 py-10 text-center text-stone-500">
          {tournament.status === "created"
            ? "Matches can be created once the tournament has started."
            : "Head to the matches page to create and manage matches."}
        </div>
      </section>
    </div>
  );
}
