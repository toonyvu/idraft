import Image from "next/image";
import Link from "next/link";

import StatusBadge from "@/components/StatusBadge";
import type { Match, MatchTeam } from "@/types/types";

type Props = {
  match: Match;
  matchNumber: number;
  tournamentId: number;
};

export default function MatchCard({ match, matchNumber, tournamentId }: Props) {
  const [team1, team2] = match.teams;

  return (
    <div className="border border-stone-800 bg-stone-950/80 backdrop-blur-sm transition-colors duration-100 hover:border-blood">
      <div className="flex items-center justify-between gap-4 border-b border-stone-800 px-5 py-2">
        <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
          Match {matchNumber}
        </p>
        <StatusBadge status={match.status} />
      </div>

      <div className="flex flex-wrap items-center gap-6 px-5 py-5">
        {/* Teams */}
        <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-4">
          <TeamSide team={team1} align="left" />

          <div className="flex flex-col items-center">
            <span className="font-heading text-2xl text-blood">VS</span>
            <span className="text-sm uppercase tracking-widest text-stone-500">
              Bo{match.best_of}
            </span>
          </div>

          <TeamSide team={team2} align="right" />
        </div>

        <Link
          href={`/tournaments/${tournamentId}/matches/${match.id}`}
          className="shrink-0 border border-stone-700 px-5 py-2 text-stone-200 transition-colors duration-100 hover:border-blood hover:bg-blood hover:text-white"
        >
          Manage
        </Link>
      </div>
    </div>
  );
}

function TeamSide({
  team,
  align,
}: {
  team: MatchTeam | undefined;
  align: "left" | "right";
}) {
  if (!team) {
    return (
      <p
        className={`italic text-stone-600 ${align === "right" ? "text-right" : ""}`}
      >
        TBD
      </p>
    );
  }

  return (
    <div
      className={`flex min-w-0 items-center gap-3 ${
        align === "right" ? "flex-row-reverse text-right" : ""
      }`}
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
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold text-stone-100">
          {team.name}
        </p>
        <p className="text-sm uppercase tracking-widest text-stone-500">
          {team.acronym}
        </p>
      </div>
    </div>
  );
}
