import Image from "next/image";
import type { DraftBan, DraftPlayer } from "@/types/draft";

type Props = {
  // Survivor side: its 4 picks, and the hunters it banned.
  players: DraftPlayer[];
  bans: DraftBan[];
  banSlots: number;
};

export default function LeftDraftPanel({ players, bans, banSlots }: Props) {
  const slots = Array.from({ length: 4 }, (_, i) => players[i]);

  return (
    <div className="relative h-full w-full">
      <div className="absolute left-2 bottom-[calc(100%+16px)] flex gap-5">
        {Array.from({ length: banSlots }, (_, i) => (
          <div
            key={i}
            className="relative h-12 w-12 overflow-hidden border-2 bg-blue-600"
          >
            {bans[i]?.spriteUrl ? (
              <Image
                src={bans[i].spriteUrl}
                alt={bans[i].characterName}
                fill
                sizes="48px"
                className="object-cover"
              />
            ) : (
              i + 1
            )}
          </div>
        ))}
      </div>

      <div className="absolute inset-0 grid grid-cols-4">
        {slots.map((player, i) => (
          <div key={i} className="relative overflow-hidden bg-orange-500">
            {player?.spriteUrl && (
              <Image
                src={player.spriteUrl}
                alt={player.characterName ?? ""}
                fill
                sizes="25vw"
                className="object-cover object-top"
              />
            )}
          </div>
        ))}
      </div>

      <div className="absolute left-0 bottom-0 grid grid-cols-4 h-[15%] w-full">
        {slots.map((player, i) => (
          <div key={i} className="truncate bg-pink-400 px-1">
            {player?.playerName ?? ""}
          </div>
        ))}
      </div>
    </div>
  );
}
