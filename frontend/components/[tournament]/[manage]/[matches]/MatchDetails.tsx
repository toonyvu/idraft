"use client";

type Props = {
  matchId: number;
  tournamentId: number;
};
import type { GamesList as GamesListType, Match, MatchTeam } from "@/types/types";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { getTournamentMatch } from "@/api/matches";
import { getMatchGames } from "@/api/games";
import { getMatchSummary } from "@/api/draft";
import type { MatchSummary, TeamRecord } from "@/types/draft";
import GamesList from "../[games]/GamesList";
import Image from "next/image";
import StatusBadge from "@/components/StatusBadge";

export default function MatchDetails({ matchId, tournamentId }: Props) {
  const {
    data: matchInfo,
    isLoading,
    isError,
  } = useQuery<Match>({
    queryKey: ["matchQuery", tournamentId, matchId],

    queryFn: async () => {
      const res = await getTournamentMatch(tournamentId, matchId);
      return res[0];
    },
  });

  // Shares its cache with GamesList, so this does not fetch twice.
  const { data: games } = useQuery<GamesListType>({
    queryKey: ["gamesList", matchId],
    queryFn: () => getMatchGames(Number(matchId)),
  });

  // W-D-L, points and outcome, all derived by the backend.
  const { data: summary } = useQuery<MatchSummary>({
    queryKey: ["matchSummary", matchId],
    queryFn: () => getMatchSummary(Number(matchId)),
  });

  const backLink = (
    <Link
      href={`/tournaments/${tournamentId}/matches`}
      className="text-stone-400 transition-colors duration-100 hover:text-stone-100"
    >
      ← All matches
    </Link>
  );

  if (isLoading) {
    return (
      <p className="px-10 py-10 text-lg italic text-stone-500">
        Loading match...
      </p>
    );
  }

  if (isError || !matchInfo || !matchInfo.teams || matchInfo.teams.length < 2) {
    return (
      <div className="mx-auto max-w-5xl px-10 py-10">
        <div className="border border-blood bg-blood/10 p-6 text-center">
          <p className="text-lg text-stone-200">
            This match could not be found.
          </p>
          <p className="mt-1 text-stone-500">{backLink}</p>
        </div>
      </div>
    );
  }

  const [team1, team2] = matchInfo.teams;
  const regularGames = (games ?? []).filter((g) => !g.is_tiebreaker).length;
  const canAddGame = summary
    ? summary.canCreateGame
    : regularGames < matchInfo.best_of;
  const record = (teamId: number) => summary?.record[Number(teamId)];
  const winner =
    summary?.winnerTeamId != null
      ? matchInfo.teams.find((t) => Number(t.id) === summary.winnerTeamId)
      : undefined;
  const status = summary?.status ?? matchInfo.status;

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-blood pb-6">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
            Match Details
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-4">
            <h1 className="text-4xl font-semibold tracking-wide text-stone-100">
              {team1.acronym} vs {team2.acronym}
            </h1>
            <StatusBadge status={status} />
          </div>
        </div>
        {backLink}
      </header>

      {/* Scoreboard */}
      <section className="mt-8 border border-stone-800 bg-stone-950/80 backdrop-blur-sm">
        <div className="h-1 bg-blood" />
        {winner && (
          <div className="border-b border-blood bg-blood/20 px-6 py-3 text-center">
            <p className="font-heading text-xl text-stone-100">
              {winner.name} wins the match
            </p>
            <p className="text-sm uppercase tracking-widest text-stone-400">
              {summary?.decidedBy === "points"
                ? "Level on games, decided on total points"
                : summary?.decidedBy === "tiebreaker"
                  ? "Decided by tiebreaker"
                  : "Decided on games won"}
            </p>
          </div>
        )}
        {summary?.needsTiebreaker && (
          <div className="border-b border-blood bg-blood/10 px-6 py-3 text-center text-stone-200">
            Level on games and points. A tiebreaker game on a new map decides
            the match.
          </div>
        )}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-6 px-6 py-10">
          <TeamHero
            team={team1}
            record={record(team1.id)}
            isWinner={winner?.id === team1.id}
          />

          <div className="flex flex-col items-center gap-2">
            <p className="font-heading text-6xl text-stone-100">
              {record(team1.id)?.wins ?? 0}
              <span className="mx-3 text-blood">:</span>
              {record(team2.id)?.wins ?? 0}
            </p>
            <span className="border border-stone-700 px-3 py-1 text-sm uppercase tracking-widest text-stone-300">
              Best of {matchInfo.best_of}
            </span>
          </div>

          <TeamHero
            team={team2}
            record={record(team2.id)}
            isWinner={winner?.id === team2.id}
          />
        </div>

        {/* Rosters */}
        <div className="grid grid-cols-2 border-t border-stone-800">
          <Roster team={team1} />
          <Roster team={team2} className="border-l border-stone-800" />
        </div>
      </section>

      {/* Games */}
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-2xl text-stone-100">
            Games
            <span className="ml-3 font-sans text-lg text-stone-500">
              {regularGames}/{matchInfo.best_of}
            </span>
          </h2>

          {canAddGame ? (
            <Link
              href={`/tournaments/${tournamentId}/matches/${matchId}/games/create`}
              className="border-2 border-blood px-5 py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white"
            >
              {summary?.nextGameIsTiebreaker ? "+ Tiebreaker Game" : "+ New Game"}
            </Link>
          ) : (
            <p className="text-stone-500">
              {winner
                ? "The match is over."
                : `All ${matchInfo.best_of} games have been created.`}
            </p>
          )}
        </div>

        <GamesList
          tournamentId={tournamentId}
          matchId={matchId}
          summary={summary}
          teams={[team1, team2]}
        />
      </section>
    </div>
  );
}

function TeamHero({
  team,
  record,
  isWinner,
}: {
  team: MatchTeam;
  record?: TeamRecord;
  isWinner: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 text-center">
      <div
        className={`relative size-28 border bg-black p-2 ${isWinner ? "border-blood" : "border-stone-800"}`}
      >
        <div className="relative size-full">
          <Image
            loading="eager"
            src={team.logo_url}
            fill
            sizes="112px"
            alt={team.name}
            className="object-contain"
          />
        </div>
      </div>
      <div className="min-w-0">
        <p className="truncate text-2xl font-semibold text-stone-100">
          {team.name}
        </p>
        <p className="text-sm uppercase tracking-widest text-stone-500">
          {team.acronym}
        </p>
      </div>
      <dl className="flex gap-0 border border-stone-800">
        {(
          [
            ["W", record?.wins],
            ["D", record?.draws],
            ["L", record?.losses],
            ["Pts", record?.points],
          ] as const
        ).map(([label, value]) => (
          <div
            key={label}
            className="flex min-w-12 flex-col items-center px-3 py-1 not-last:border-r not-last:border-stone-800"
          >
            <dt className="text-xs uppercase tracking-widest text-stone-500">
              {label}
            </dt>
            <dd className="text-lg text-stone-100">{value ?? 0}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Roster({
  team,
  className = "",
}: {
  team: MatchTeam;
  className?: string;
}) {
  const hunters = team.players.filter((p) => p.role === "hunter");
  const survivors = team.players.filter((p) => p.role !== "hunter");

  return (
    <div className={`px-6 py-5 ${className}`}>
      <p className="mb-3 text-xs uppercase tracking-[0.3em] text-stone-500">
        {team.acronym} Roster
      </p>
      {team.players.length === 0 ? (
        <p className="italic text-stone-600">No players.</p>
      ) : (
        <dl className="flex flex-col gap-2">
          <RosterLine label="Hunters" names={hunters.map((p) => p.name)} />
          <RosterLine label="Survivors" names={survivors.map((p) => p.name)} />
        </dl>
      )}
    </div>
  );
}

function RosterLine({ label, names }: { label: string; names: string[] }) {
  return (
    <div>
      <dt className="text-sm text-stone-500">{label}</dt>
      <dd className="text-stone-200">
        {names.length > 0 ? (
          names.join(", ")
        ) : (
          <span className="italic text-stone-600">None</span>
        )}
      </dd>
    </div>
  );
}
