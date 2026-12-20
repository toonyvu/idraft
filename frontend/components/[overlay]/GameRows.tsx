import type { DraftHistoryPick } from "@/types/draft";
import GlobalBanSlot from "./GlobalBanSlot";

type GameRowsProps = {
  bestOf: number;
  side: "left" | "right";
  // Earlier-game picks of the team shown on this side (its global bans).
  history: DraftHistoryPick[];
};

/**
 * One row per earlier game of the match. The left side shows the survivor
 * team's 4 survivor picks from that game, the right side the hunter team's
 * hunter pick.
 */
export default function GameRows({ bestOf, side, history }: GameRowsProps) {
  const rowCount = Math.max(bestOf - 1, 0);
  const slotCount = side === "left" ? 4 : 1;
  const faction = side === "left" ? "survivor" : "hunter";

  return (
    <div
      className={`absolute top-2 flex flex-col gap-1 ${side === "left" ? "left-2" : "right-2"}`}
    >
      {Array.from({ length: rowCount }, (_, index) => {
        const gameNumber = index + 1;
        const picks = history.filter(
          (h) => h.gameNumber === gameNumber && h.faction === faction,
        );

        return (
          <div
            key={index}
            className={`mb-1 ${side === "right" ? "flex flex-col items-end" : ""}`}
          >
            <h2 className="text-xl font-bold">Game {gameNumber}</h2>

            <div className="flex gap-5">
              {Array.from({ length: slotCount }, (_, slotIndex) => (
                <div key={slotIndex}>
                  <GlobalBanSlot
                    spriteUrl={picks[slotIndex]?.spriteUrl}
                    name={picks[slotIndex]?.characterName}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
