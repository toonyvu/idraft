import Image from "next/image";
import type { DraftBan, DraftPlayer } from "@/types/draft";

type Props = {
  // Hunter side: its hunter pick, and the survivors it banned.
  player: DraftPlayer | undefined;
  bans: DraftBan[];
  banSlots: number;
};

export default function RightDraftPanel({ player, bans, banSlots }: Props) {
  return (
    <div className="relative w-full h-full">
      <div className="absolute right-2 bottom-[calc(100%+16px)] flex gap-5">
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
      <div className="absolute inset-x-0 top-0 bottom-[15%] overflow-hidden bg-lime-500">
        {player?.spriteUrl && (
          <Image
            src={player.spriteUrl}
            width={250}
            height={250}
            alt={player.characterName ?? ""}
            className="absolute top-0 left-1/2 -translate-x-1/2"
          />
        )}
      </div>

      <div className="absolute left-0 bottom-0 h-[15%] bg-pink-400 w-full truncate px-1">
        {player?.playerName ?? ""}
      </div>
    </div>
  );
}
