import Image from "next/image";
import type { DraftTeam, TeamRecord } from "@/types/draft";

type Props = {
  tournamentName: string;
  gameNumber: number;
  halfNumber: number;
  mapImageUrl: string | null;
  mapName: string | null;
  // Left = survivor side, right = hunter side, matching the draft panels.
  leftTeam: DraftTeam;
  rightTeam: DraftTeam;
  // W-D-L in this match; the big number is games won.
  leftRecord?: TeamRecord;
  rightRecord?: TeamRecord;
  isTiebreaker?: boolean;
};

const recordLine = (r?: TeamRecord) =>
  `W${r?.wins ?? 0} D${r?.draws ?? 0} L${r?.losses ?? 0}`;

export default function MapDisplay({
  tournamentName,
  gameNumber,
  halfNumber,
  mapImageUrl,
  mapName,
  leftTeam,
  rightTeam,
  leftRecord,
  rightRecord,
  isTiebreaker = false,
}: Props) {
  return (
    <div className="relative h-full w-full overflow-hidden">
      {mapImageUrl && (
        <Image
          src={mapImageUrl}
          alt={mapName ?? ""}
          fill
          sizes="26vw"
          className="object-cover"
        />
      )}

      {/* Tournament information */}
      <div className="absolute inset-x-0 top-2 text-center text-white">
        <p className="text-sm font-bold">{tournamentName}</p>
        <p className="text-xs font-semibold">
          {isTiebreaker ? "Tiebreaker" : `Game ${gameNumber}`},{" "}
          {halfNumber === 1 ? "First" : "Second"} Half
        </p>
      </div>

      {/* Left team */}
      <div className="absolute bottom-15 left-12 flex flex-col items-center">
        <div className="relative h-15 w-15">
          {leftTeam.logoUrl && (
            <Image
              src={leftTeam.logoUrl}
              alt={leftTeam.name}
              fill
              sizes="60px"
              className="object-contain"
            />
          )}
        </div>

        <span className="text-md font-bold text-white">
          {leftRecord?.wins ?? 0}
        </span>

        <span className="text-xs font-bold text-white">
          {recordLine(leftRecord)}
        </span>
      </div>

      {/* Right team */}
      <div className="absolute right-12 bottom-15 flex flex-col items-center">
        <div className="relative h-15 w-15">
          {rightTeam.logoUrl && (
            <Image
              src={rightTeam.logoUrl}
              alt={rightTeam.name}
              fill
              sizes="60px"
              className="object-contain"
            />
          )}
        </div>

        <span className="text-md font-bold text-white">
          {rightRecord?.wins ?? 0}
        </span>

        <span className="text-xs font-bold text-white">
          {recordLine(rightRecord)}
        </span>
      </div>
    </div>
  );
}
