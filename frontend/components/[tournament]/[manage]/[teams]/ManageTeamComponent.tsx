"use client";

import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { getTeam } from "@/api/teams";
import {
  createTeamPlayer,
  deleteTeamPlayer,
  getTeamPlayers,
} from "@/api/players";

import type { PlayerGet, PlayersTeam, TeamGet } from "@/types/types";

type Props = {
  id: number;
  teamId: number;
};

type Role = "survivor" | "hunter";

type FormData = {
  plrName: string;
  role: Role;
};

export default function ManageTeamComponent({ id, teamId }: Props) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<FormData>({
    plrName: "",
    role: "survivor",
  });
  const [nameError, setNameError] = useState("");

  const {
    data: team,
    isError: isTeamError,
    isLoading: isTeamLoading,
  } = useQuery<TeamGet>({
    queryKey: ["TeamQuery", id, teamId],
    queryFn: async () => {
      const team = await getTeam(teamId, id);
      return team;
    },
  });

  const {
    data: players,
    isError: isPlayersError,
    isLoading: isPlayersLoading,
  } = useQuery<PlayersTeam>({
    queryKey: ["PlayerQuery", teamId],

    queryFn: async () => {
      const players = await getTeamPlayers(teamId);
      return players;
    },
  });

  const createPlayerMutation = useMutation({
    mutationFn: (player: FormData) =>
      createTeamPlayer(player.plrName, player.role, teamId),

    onSuccess: () => {
      setFormData((prev) => ({ ...prev, plrName: "" }));
      queryClient.invalidateQueries({
        queryKey: ["PlayerQuery", teamId],
      });
    },
  });

  const deletePlayerMutation = useMutation({
    mutationFn: (playerId: number) => deleteTeamPlayer(teamId, playerId),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["PlayerQuery", teamId],
      });
    },
  });

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.plrName.trim()) {
      setNameError("Player name cannot be empty.");
      return;
    }

    setNameError("");
    createPlayerMutation.mutate({
      ...formData,
      plrName: formData.plrName.trim(),
    });
  };

  if (isTeamLoading || isPlayersLoading) {
    return (
      <p className="px-10 py-10 text-lg italic text-stone-500">
        Loading team...
      </p>
    );
  }

  if (isTeamError || isPlayersError || !team) {
    return (
      <div className="px-10 py-10">
        <div className="border border-blood bg-blood/10 p-6 text-center">
          <p className="text-lg text-stone-200">
            Something went wrong while fetching this team.
          </p>
          <p className="text-stone-500">Please refresh the page to try again.</p>
        </div>
      </div>
    );
  }

  const isLocked = team.status !== "created";
  const hunters = players?.filter((p) => p.role === "hunter") ?? [];
  const survivors = players?.filter((p) => p.role !== "hunter") ?? [];

  const renderPlayer = (player: PlayerGet) => {
    const isDeleting =
      deletePlayerMutation.isPending &&
      deletePlayerMutation.variables === player.id;

    return (
      <li
        key={player.id}
        className="flex items-center gap-4 border border-stone-800 bg-stone-950/80 px-4 py-3 backdrop-blur-sm transition-colors duration-100 hover:border-blood"
      >
        <p className="min-w-0 flex-1 truncate text-lg text-stone-100">
          {player.name}
        </p>

        {!isLocked && (
          <button
            className="shrink-0 px-2 py-1 text-sm text-stone-500 transition-colors duration-100 hover:text-red-500 disabled:cursor-wait disabled:opacity-60"
            disabled={isDeleting}
            onClick={() => {
              deletePlayerMutation.mutate(player.id);
            }}
          >
            {isDeleting ? "Removing..." : "Remove"}
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-blood pb-6">
        <div className="flex min-w-0 items-center gap-5">
          <div className="flex size-20 shrink-0 items-center justify-center border border-stone-800 bg-black">
            {team.logo_url && (
              <Image
                src={team.logo_url}
                width={64}
                height={64}
                alt={team.name}
                className="object-contain"
              />
            )}
          </div>

          <div className="min-w-0">
            <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
              Team Roster
            </p>
            <h1 className="mt-1 truncate text-4xl font-semibold tracking-wide text-stone-100">
              {team.name}
            </h1>
            <p className="mt-1 text-sm uppercase tracking-widest text-stone-500">
              {team.acronym}
            </p>
          </div>
        </div>

        <Link
          href={`/tournaments/${id}/teams/manage`}
          className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
        >
          ← All teams
        </Link>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem]">
        {/* Roster */}
        <section className="flex flex-col gap-8">
          <RosterGroup title="Hunters" count={hunters.length}>
            {hunters.length === 0 ? (
              <EmptyRow text="No hunters yet." />
            ) : (
              <ul className="flex flex-col gap-2">
                {hunters.map(renderPlayer)}
              </ul>
            )}
          </RosterGroup>

          <RosterGroup title="Survivors" count={survivors.length}>
            {survivors.length === 0 ? (
              <EmptyRow text="No survivors yet." />
            ) : (
              <ul className="flex flex-col gap-2">
                {survivors.map(renderPlayer)}
              </ul>
            )}
          </RosterGroup>
        </section>

        {/* Add player */}
        <aside className="h-fit border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
          <div className="h-1 bg-blood" />
          <div className="p-5">
            <h2 className="text-xl text-stone-100">Add Player</h2>

            {isLocked ? (
              <p className="mt-3 text-stone-400">
                The tournament has started, so this roster is locked.
              </p>
            ) : (
              <form className="mt-4 flex flex-col gap-5" onSubmit={handleSubmit}>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="plrName"
                    className="text-sm uppercase tracking-widest text-stone-500"
                  >
                    Player Name
                  </label>
                  <input
                    id="plrName"
                    type="text"
                    value={formData.plrName}
                    onChange={(e) => {
                      setFormData({ ...formData, plrName: e.target.value });
                      if (nameError) setNameError("");
                    }}
                    aria-invalid={nameError ? true : undefined}
                    className="border border-stone-700 bg-black px-3 py-2 text-lg text-stone-100 outline-none transition-colors duration-100 placeholder:text-stone-600 focus:border-blood aria-invalid:border-red-500"
                    placeholder="e.g. Nightfall"
                  />
                  {nameError && (
                    <p className="text-sm text-red-500">{nameError}</p>
                  )}
                  <p className="text-sm text-stone-600">
                    The team acronym is added in front automatically.
                  </p>
                </div>

                <fieldset className="flex flex-col gap-1">
                  <legend className="mb-1 text-sm uppercase tracking-widest text-stone-500">
                    Role
                  </legend>
                  <div className="grid grid-cols-2">
                    {(["survivor", "hunter"] as const).map((role) => (
                      <label
                        key={role}
                        className="cursor-pointer border border-stone-700 py-2 text-center capitalize text-stone-400 transition-colors duration-100 first:border-r-0 hover:text-stone-100 has-checked:border-blood has-checked:bg-blood has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-stone-400"
                      >
                        <input
                          type="radio"
                          name="role"
                          value={role}
                          className="sr-only"
                          checked={formData.role === role}
                          onChange={() => setFormData({ ...formData, role })}
                        />
                        {role}
                      </label>
                    ))}
                  </div>
                </fieldset>

                {createPlayerMutation.isError && (
                  <p className="border border-blood bg-blood/10 px-3 py-2 text-sm text-stone-200">
                    {createPlayerMutation.error.message}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={createPlayerMutation.isPending}
                  className="border-2 border-blood py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white disabled:cursor-wait disabled:opacity-60"
                >
                  {createPlayerMutation.isPending ? "Adding..." : "Add Player"}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function RosterGroup({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="mb-3 text-2xl text-stone-100">
        {title}
        <span className="ml-3 font-sans text-lg text-stone-500">{count}</span>
      </h2>
      {children}
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <p className="border border-dashed border-stone-700 px-4 py-6 text-center text-stone-500">
      {text}
    </p>
  );
}
