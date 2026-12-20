"use client";

import type { TeamGet, Tournament } from "@/types/types";
import type { TournamentTeams } from "@/types/types";
type Props = {
  id: number;
};

import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getTournamentById } from "@/api/tournaments";
import { uploadTeamImage } from "@/lib/uploadImages";
import { createTeam, deleteTeam, getTournamentTeams } from "@/api/teams";
import Image from "next/image";
import StatusBadge from "@/components/StatusBadge";

type TeamInsert = {
  teamName: string;
  image_url: string;
  acronym: string;
};

const emptyForm: TeamInsert = {
  teamName: "",
  image_url: "",
  acronym: "",
};

export default function TeamsList({ id }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [formError, setFormError] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [formData, setFormData] = useState<TeamInsert>(emptyForm);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    try {
      setUploading(true);
      setUploadError("");
      const imgUrl = await uploadTeamImage(file);

      setFormData((prev) => ({
        ...prev,
        image_url: imgUrl,
      }));
    } catch (err) {
      console.error(err);
      setUploadError("Logo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const createTeamMutation = useMutation({
    mutationFn: (team: TeamInsert) => createTeam(team, id),

    onSuccess: () => {
      setFormData(emptyForm);
      // Remount the file input so it forgets the previously chosen file.
      setFileInputKey((key) => key + 1);
      queryClient.invalidateQueries({
        queryKey: ["TeamsQuery", id],
      });
    },
  });

  const removeTeamMutation = useMutation({
    mutationFn: (teamId: number) => deleteTeam(teamId, id),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["TeamsQuery", id],
      });
    },
  });

  const uploadTeam = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.teamName.trim() || !formData.acronym.trim()) {
      setFormError("Please enter a team name and acronym.");
      return;
    }

    if (!formData.image_url) {
      setFormError("Please upload a team logo.");
      return;
    }

    setFormError("");
    createTeamMutation.mutate({
      ...formData,
      teamName: formData.teamName.trim(),
      acronym: formData.acronym.trim(),
    });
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
        Loading teams...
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

  const isLocked = tournament.status !== "created";

  const inputClass =
    "border border-stone-700 bg-black px-3 py-2 text-lg text-stone-100 outline-none transition-colors duration-100 placeholder:text-stone-600 focus:border-blood";
  const labelClass = "text-sm uppercase tracking-widest text-stone-500";

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      {/* Header */}
      <header className="border-b border-blood pb-6">
        <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
          Manage Teams
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-4">
          <h1 className="text-4xl font-semibold tracking-wide text-stone-100">
            {tournament.name}
          </h1>
          <StatusBadge status={tournament.status} />
        </div>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem]">
        {/* Teams */}
        <section>
          <h2 className="mb-4 text-2xl text-stone-100">
            Teams
            <span className="ml-3 font-sans text-lg text-stone-500">
              {teams?.length ?? 0}
            </span>
          </h2>

          {isTeamsError ? (
            <p className="border border-blood bg-blood/10 p-4 text-stone-300">
              Something went wrong while fetching teams.
            </p>
          ) : !teams || teams.length === 0 ? (
            <div className="border border-dashed border-stone-700 px-6 py-12 text-center">
              <p className="text-lg text-stone-300">No teams yet.</p>
              <p className="mt-1 text-stone-500">
                {isLocked
                  ? "Teams can no longer be added to this tournament."
                  : "Create the first one with the form."}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {teams.map((team: TeamGet) => {
                const isRemoving =
                  removeTeamMutation.isPending &&
                  removeTeamMutation.variables === team.id;

                return (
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

                    <div className="flex shrink-0 items-center gap-2">
                      {!isLocked && (
                        <button
                          className="px-3 py-1 text-sm text-stone-500 transition-colors duration-100 hover:text-red-500 disabled:cursor-wait disabled:opacity-60"
                          disabled={isRemoving}
                          onClick={() => {
                            removeTeamMutation.mutate(team.id);
                          }}
                        >
                          {isRemoving ? "Removing..." : "Remove"}
                        </button>
                      )}
                      <button
                        className="border border-stone-700 px-4 py-1 text-stone-200 transition-colors duration-100 hover:border-blood hover:bg-blood hover:text-white"
                        onClick={() => {
                          router.push(
                            `/tournaments/${id}/teams/manage/${team.id}`,
                          );
                        }}
                      >
                        Roster
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Create team */}
        <aside className="h-fit border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
          <div className="h-1 bg-blood" />
          <div className="p-5">
            <h2 className="text-xl text-stone-100">Create Team</h2>

            {isLocked ? (
              <p className="mt-3 text-stone-400">
                The tournament has started, so teams can no longer be added.
              </p>
            ) : (
              <form className="mt-4 flex flex-col gap-5" onSubmit={uploadTeam}>
                <div className="flex flex-col gap-1">
                  <label htmlFor="teamName" className={labelClass}>
                    Team Name
                  </label>
                  <input
                    type="text"
                    id="teamName"
                    value={formData.teamName}
                    onChange={(e) =>
                      setFormData({ ...formData, teamName: e.target.value })
                    }
                    className={inputClass}
                    placeholder="e.g. Midnight Manor"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="teamAcronym" className={labelClass}>
                    Acronym
                  </label>
                  <input
                    type="text"
                    id="teamAcronym"
                    value={formData.acronym}
                    onChange={(e) =>
                      setFormData({ ...formData, acronym: e.target.value })
                    }
                    className={inputClass}
                    placeholder="e.g. MM"
                  />
                  <p className="text-sm text-stone-600">
                    Added in front of each player&apos;s name.
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <span className={labelClass}>Logo (PNG)</span>
                  <div className="flex items-center gap-3">
                    <div className="flex size-14 shrink-0 items-center justify-center border border-stone-800 bg-black">
                      {formData.image_url ? (
                        <Image
                          src={formData.image_url}
                          width={44}
                          height={44}
                          alt="Logo preview"
                          className="object-contain"
                        />
                      ) : (
                        <span className="text-xs text-stone-600">None</span>
                      )}
                    </div>

                    <label
                      htmlFor="teamLogo"
                      className={`flex-1 cursor-pointer border border-stone-700 py-2 text-center text-stone-300 transition-colors duration-100 hover:border-blood hover:text-stone-100 has-focus-visible:outline-2 has-focus-visible:outline-stone-400 ${
                        uploading ? "cursor-wait opacity-60" : ""
                      }`}
                    >
                      {uploading
                        ? "Uploading..."
                        : formData.image_url
                          ? "Change logo"
                          : "Choose file"}
                      <input
                        key={fileInputKey}
                        id="teamLogo"
                        type="file"
                        accept="image/png"
                        className="sr-only"
                        disabled={uploading}
                        onChange={handleImageUpload}
                      />
                    </label>
                  </div>
                  {uploadError && (
                    <p className="text-sm text-red-500">{uploadError}</p>
                  )}
                </div>

                {(formError || createTeamMutation.isError) && (
                  <p className="border border-blood bg-blood/10 px-3 py-2 text-sm text-stone-200">
                    {formError || createTeamMutation.error?.message}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={uploading || createTeamMutation.isPending}
                  className="border-2 border-blood py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white disabled:cursor-wait disabled:opacity-60"
                >
                  {createTeamMutation.isPending ? "Creating..." : "Create Team"}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
