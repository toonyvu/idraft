"use client";

type Props = {
  tournamentId: number;
  matchId: number;
};
import type { CreateGameType, MapList, Match, Player } from "@/types/types";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { getAllMaps } from "@/api/maps";
import { getTournamentMatch } from "@/api/matches";
import { createGame } from "@/api/games";
import { getMatchSummary } from "@/api/draft";
import type { MatchSummary } from "@/types/draft";

const SURVIVORS_PER_HALF = 4;

export default function CreateGame({ tournamentId, matchId }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    data: maps,
    isError: isMapsError,
    isLoading: isMapsLoading,
  } = useQuery<MapList>({
    queryKey: ["MapsQuery"],

    queryFn: async () => {
      const res = await getAllMaps();
      return res;
    },
  });

  const {
    data: match,
    isError: isMatchError,
    isLoading: isMatchLoading,
  } = useQuery<Match>({
    queryKey: ["matchQuery", tournamentId, matchId],

    queryFn: async () => {
      const res = await getTournamentMatch(tournamentId, matchId);
      return res[0];
    },
  });

  const [mapValue, setMapValue] = useState<string>("");
  const [startingSurvivorTeamId, setStartingSurvivorTeamId] = useState<
    number | null
  >(null);
  const [half1HunterPlayerId, setHalf1HunterPlayerId] = useState<number | null>(
    null,
  );
  const [half1SurvivorPlayerIds, setHalf1SurvivorPlayerIds] = useState<
    number[]
  >([]);
  const [half2HunterPlayerId, setHalf2HunterPlayerId] = useState<number | null>(
    null,
  );
  const [half2SurvivorPlayerIds, setHalf2SurvivorPlayerIds] = useState<
    number[]
  >([]);
  const [formError, setFormError] = useState("");

  // Whether this is the tiebreaker, and which maps the match already used.
  const { data: summary } = useQuery<MatchSummary>({
    queryKey: ["matchSummary", matchId],
    queryFn: () => getMatchSummary(Number(matchId)),
  });
  const isTiebreaker = summary?.nextGameIsTiebreaker ?? false;
  const playedMaps = new Set(
    (summary?.games ?? []).map((g) => g.mapName).filter(Boolean),
  );

  const createGameMutation = useMutation({
    mutationFn: (gameData: CreateGameType) => createGame(gameData, matchId),

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["gamesList", matchId] });
      await queryClient.invalidateQueries({ queryKey: ["matchSummary", matchId] });
      router.push(`/tournaments/${tournamentId}/matches/${matchId}`);
    },
  });

  const team1 = match?.teams[0];
  const team2 = match?.teams[1];

  // The team that plays survivor in half 1 hunts in half 2, and vice versa.
  const half1SurvTeam =
    match?.teams.find((team) => team.id === startingSurvivorTeamId) ?? team1;
  const half1HunterTeam = half1SurvTeam?.id === team1?.id ? team2 : team1;
  const half2SurvTeam = half1HunterTeam;
  const half2HunterTeam = half1SurvTeam;

  const survivorsOf = (players?: Player[]) =>
    players?.filter((player) => player.role === "survivor") ?? [];
  const huntersOf = (players?: Player[]) =>
    players?.filter((player) => player.role === "hunter") ?? [];

  const toggleSurvivor =
    (setter: React.Dispatch<React.SetStateAction<number[]>>) =>
    (playerId: number) => {
      setFormError("");
      setter((prev) => {
        if (prev.includes(playerId)) {
          return prev.filter((id) => id !== playerId);
        }
        if (prev.length >= SURVIVORS_PER_HALF) {
          return prev;
        }
        return [...prev, playerId];
      });
    };

  const handleCreateGame = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!half1SurvTeam || !half1HunterTeam || !half2SurvTeam || !half2HunterTeam) {
      return;
    }

    if (!mapValue) {
      setFormError("Choose a map.");
      return;
    }

    for (const [half, hunterId, survivorIds] of [
      [1, half1HunterPlayerId, half1SurvivorPlayerIds],
      [2, half2HunterPlayerId, half2SurvivorPlayerIds],
    ] as const) {
      if (hunterId === null) {
        setFormError(`Choose the hunter for Half ${half}.`);
        return;
      }
      if (survivorIds.length !== SURVIVORS_PER_HALF) {
        setFormError(
          `Choose ${SURVIVORS_PER_HALF} survivors for Half ${half} (${survivorIds.length} selected).`,
        );
        return;
      }
    }

    setFormError("");
    createGameMutation.mutate({
      mapName: mapValue,
      halves: [
        {
          halfNumber: 1,
          hunterTeamId: half1HunterTeam.id,
          survivorTeamId: half1SurvTeam.id,
          hunterPlayerId: half1HunterPlayerId!,
          survivorPlayerIds: half1SurvivorPlayerIds,
        },
        {
          halfNumber: 2,
          hunterTeamId: half2HunterTeam.id,
          survivorTeamId: half2SurvTeam.id,
          hunterPlayerId: half2HunterPlayerId!,
          survivorPlayerIds: half2SurvivorPlayerIds,
        },
      ],
    });
  };

  const matchLink = (
    <Link
      href={`/tournaments/${tournamentId}/matches/${matchId}`}
      className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
    >
      ← Back to match
    </Link>
  );

  if (isMapsLoading || isMatchLoading) {
    return (
      <p className="px-10 py-10 text-lg italic text-stone-500">Loading...</p>
    );
  }

  if (isMapsError || isMatchError || !maps || !match || !team1 || !team2) {
    return (
      <div className="mx-auto max-w-5xl px-10 py-10">
        <div className="border border-blood bg-blood/10 p-6 text-center">
          <p className="text-lg text-stone-200">
            Something went wrong while loading this match or the map list.
          </p>
          <p className="mt-1 text-stone-500">{matchLink}</p>
        </div>
      </div>
    );
  }

  const activeMaps = maps.filter((map) => map.is_active !== false);

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-blood pb-6">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
            {team1.acronym} vs {team2.acronym} · Best of {match.best_of}
          </p>
          <h1 className="mt-1 text-4xl font-semibold tracking-wide text-stone-100">
            {isTiebreaker ? "Create Tiebreaker" : "Create Game"}
          </h1>
          {isTiebreaker && (
            <p className="mt-2 text-stone-400">
              Level on games and points. The tiebreaker is played on a map not
              used yet in this match, and the winner is picked after both
              halves.
            </p>
          )}
          {summary && !summary.canCreateGame && (
            <p className="mt-2 text-red-500">
              {summary.winnerTeamId !== null
                ? "This match is already decided; no more games can be created."
                : `All ${summary.bestOf} games of this match have been created.`}
            </p>
          )}
        </div>
        {matchLink}
      </header>

      <form onSubmit={handleCreateGame} className="mt-10 flex flex-col gap-12">
        {/* 01 Map */}
        <section>
          <StepHeading step="01" title="Map" />
          <fieldset>
            <legend className="sr-only">Map</legend>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {activeMaps.map((map) => {
                const played = isTiebreaker && playedMaps.has(map.map_name);
                return (
                <label
                  key={map.id}
                  className="group relative block aspect-video cursor-pointer overflow-hidden border border-stone-800 bg-black transition-colors duration-100 hover:border-stone-500 has-checked:border-blood has-checked:ring-2 has-checked:ring-blood has-focus-visible:outline-2 has-focus-visible:outline-stone-400 has-disabled:cursor-not-allowed has-disabled:opacity-40"
                >
                  <input
                    type="radio"
                    name="map"
                    value={map.map_name}
                    className="peer sr-only"
                    disabled={played}
                    checked={mapValue === map.map_name}
                    onChange={() => {
                      setMapValue(map.map_name);
                      setFormError("");
                    }}
                  />
                  {map.map_img_url && (
                    <Image
                      src={map.map_img_url}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 300px, 50vw"
                      className="object-cover opacity-50 transition-opacity duration-100 group-hover:opacity-70 peer-checked:opacity-90"
                    />
                  )}
                  <div className="absolute inset-0 bg-linear-to-t from-black via-black/20 to-transparent" />
                  <span className="absolute top-2 right-2 hidden bg-blood px-2 py-0.5 text-xs font-semibold uppercase tracking-widest text-white peer-checked:block">
                    Selected
                  </span>
                  {played && (
                    <span className="absolute top-2 left-2 bg-black/80 px-2 py-0.5 text-xs uppercase tracking-widest text-stone-400">
                      Played
                    </span>
                  )}
                  <span className="absolute right-3 bottom-2 left-3 truncate font-heading text-lg text-stone-100">
                    {map.map_name}
                  </span>
                </label>
                );
              })}
            </div>
          </fieldset>
        </section>

        {/* 02 Sides */}
        <section>
          <StepHeading step="02" title="Sides" />
          <fieldset>
            <legend className="mb-3 text-stone-400">
              Which team plays <span className="text-stone-100">survivor</span>{" "}
              in Half 1? The other team hunts first, and they swap for Half 2.
            </legend>
            <div className="grid max-w-xl grid-cols-2">
              {match.teams.map((team) => (
                <label
                  key={team.id}
                  className="flex cursor-pointer items-center justify-center gap-3 border border-stone-700 bg-stone-950/80 px-4 py-3 text-lg text-stone-400 transition-colors duration-100 not-last:border-r-0 hover:text-stone-100 has-checked:border-blood has-checked:bg-blood has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-stone-400"
                >
                  <input
                    type="radio"
                    name="startingSurvivor"
                    className="sr-only"
                    checked={half1SurvTeam?.id === team.id}
                    onChange={() => {
                      setStartingSurvivorTeamId(team.id);
                      setHalf1HunterPlayerId(null);
                      setHalf1SurvivorPlayerIds([]);
                      setHalf2HunterPlayerId(null);
                      setHalf2SurvivorPlayerIds([]);
                      setFormError("");
                    }}
                  />
                  <Image
                    src={team.logo_url}
                    width={28}
                    height={28}
                    alt=""
                    className="object-contain"
                  />
                  <span className="truncate">{team.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        {/* 03 Halves */}
        <section>
          <StepHeading step="03" title="Players" />
          <div className="grid gap-6 lg:grid-cols-2">
            <HalfPanel
              half={1}
              survivorTeamName={half1SurvTeam?.name ?? ""}
              hunterTeamName={half1HunterTeam?.name ?? ""}
              survivors={survivorsOf(half1SurvTeam?.players)}
              hunters={huntersOf(half1HunterTeam?.players)}
              selectedSurvivorIds={half1SurvivorPlayerIds}
              selectedHunterId={half1HunterPlayerId}
              onToggleSurvivor={toggleSurvivor(setHalf1SurvivorPlayerIds)}
              onSelectHunter={(id) => {
                setHalf1HunterPlayerId(id);
                setFormError("");
              }}
            />
            <HalfPanel
              half={2}
              survivorTeamName={half2SurvTeam?.name ?? ""}
              hunterTeamName={half2HunterTeam?.name ?? ""}
              survivors={survivorsOf(half2SurvTeam?.players)}
              hunters={huntersOf(half2HunterTeam?.players)}
              selectedSurvivorIds={half2SurvivorPlayerIds}
              selectedHunterId={half2HunterPlayerId}
              onToggleSurvivor={toggleSurvivor(setHalf2SurvivorPlayerIds)}
              onSelectHunter={(id) => {
                setHalf2HunterPlayerId(id);
                setFormError("");
              }}
            />
          </div>
        </section>

        {/* Submit */}
        <div className="flex flex-col items-end gap-3 border-t border-stone-800 pt-6">
          {(formError || createGameMutation.isError) && (
            <p className="w-full border border-blood bg-blood/10 px-3 py-2 text-stone-200">
              {formError || createGameMutation.error?.message}
            </p>
          )}
          <button
            type="submit"
            disabled={createGameMutation.isPending}
            className="border-2 border-blood px-8 py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white disabled:cursor-wait disabled:opacity-60"
          >
            {createGameMutation.isPending ? "Creating..." : "Create Game"}
          </button>
        </div>
      </form>
    </div>
  );
}

function StepHeading({ step, title }: { step: string; title: string }) {
  return (
    <h2 className="mb-4 text-2xl text-stone-100">
      <span className="mr-3 font-sans text-lg text-blood">{step}</span>
      {title}
    </h2>
  );
}

type HalfPanelProps = {
  half: 1 | 2;
  survivorTeamName: string;
  hunterTeamName: string;
  survivors: Player[];
  hunters: Player[];
  selectedSurvivorIds: number[];
  selectedHunterId: number | null;
  onToggleSurvivor: (playerId: number) => void;
  onSelectHunter: (playerId: number) => void;
};

function HalfPanel({
  half,
  survivorTeamName,
  hunterTeamName,
  survivors,
  hunters,
  selectedSurvivorIds,
  selectedHunterId,
  onToggleSurvivor,
  onSelectHunter,
}: HalfPanelProps) {
  const chip =
    "border px-3 py-1.5 text-left transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-40";
  const chipOn = "border-blood bg-blood text-white";
  const chipOff =
    "border-stone-700 bg-black/40 text-stone-300 hover:border-stone-500 hover:text-stone-100";

  return (
    <div className="border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
      <div className="h-1 bg-blood" />
      <div className="flex flex-col gap-6 p-5">
        <h3 className="text-xl text-stone-100">Half {half}</h3>

        {/* Survivors */}
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <p className="text-sm uppercase tracking-widest text-stone-500">
              Survivors · <span className="text-stone-300">{survivorTeamName}</span>
            </p>
            <span
              className={`text-sm ${
                selectedSurvivorIds.length === SURVIVORS_PER_HALF
                  ? "text-stone-200"
                  : "text-stone-500"
              }`}
            >
              {selectedSurvivorIds.length}/{SURVIVORS_PER_HALF}
            </span>
          </div>
          {survivors.length === 0 ? (
            <p className="italic text-stone-600">
              This team has no survivors on its roster.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {survivors.map((player) => {
                const selected = selectedSurvivorIds.includes(player.id);
                return (
                  <button
                    key={player.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={
                      !selected &&
                      selectedSurvivorIds.length >= SURVIVORS_PER_HALF
                    }
                    onClick={() => onToggleSurvivor(player.id)}
                    className={`${chip} ${selected ? chipOn : chipOff}`}
                  >
                    {player.name}
                  </button>
                );
              })}
            </div>
          )}
          {survivors.length > 0 && survivors.length < SURVIVORS_PER_HALF && (
            <p className="mt-2 text-sm text-red-500">
              Only {survivors.length} survivor
              {survivors.length === 1 ? "" : "s"} on this roster. Add more on
              the team&apos;s roster page.
            </p>
          )}
        </div>

        {/* Hunter */}
        <div>
          <p className="mb-2 text-sm uppercase tracking-widest text-stone-500">
            Hunter · <span className="text-stone-300">{hunterTeamName}</span>
          </p>
          {hunters.length === 0 ? (
            <p className="italic text-stone-600">
              This team has no hunters on its roster.
            </p>
          ) : (
            <div role="radiogroup" className="flex flex-wrap gap-2">
              {hunters.map((player) => {
                const selected = selectedHunterId === player.id;
                return (
                  <button
                    key={player.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelectHunter(player.id)}
                    className={`${chip} ${selected ? chipOn : chipOff}`}
                  >
                    {player.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
