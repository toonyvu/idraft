import LeftDraftPanel from "@/components/[overlay]/LeftDraftPanel";
import RightDraftPanel from "@/components/[overlay]/RightDraftPanel";
import MapDisplay from "@/components/[overlay]/MapDisplay";
import type { DraftState } from "@/types/draft";

export default function BottomDraftBar({ state }: { state: DraftState }) {
  const survivorTeamId = state.teams.survivor.id;
  const hunterTeamId = state.teams.hunter.id;

  const banSlots = (side: "hunter" | "survivor") =>
    state.sequence.filter((a) => a.side === side && a.action === "ban").length;

  return (
    <div className="absolute bottom-0 left-0 h-[27%] w-full bg-gray-700">
      <div className="absolute inset-0 bg-gray-700">
        <div className="absolute left-0 top-0 h-full w-[37%] bg-green-950">
          <LeftDraftPanel
            players={state.players.filter((p) => p.teamId === survivorTeamId)}
            bans={state.bans.filter((b) => b.teamId === survivorTeamId)}
            banSlots={banSlots("survivor")}
          />
        </div>
      </div>

      <div className="absolute right-0 top-0 h-full w-[37%] bg-red-950">
        <RightDraftPanel
          player={state.players.find((p) => p.teamId === hunterTeamId)}
          bans={state.bans.filter((b) => b.teamId === hunterTeamId)}
          banSlots={banSlots("hunter")}
        />
      </div>

      <div className="absolute left-1/2 top-0 h-full w-[26%] -translate-x-1/2 bg-purple-950">
        <MapDisplay
          tournamentName={state.tournamentName}
          gameNumber={state.gameNumber}
          halfNumber={state.halfNumber}
          mapImageUrl={state.map?.imageUrl ?? null}
          mapName={state.map?.name ?? null}
          leftTeam={state.teams.survivor}
          rightTeam={state.teams.hunter}
          leftRecord={state.match.record[state.teams.survivor.id]}
          rightRecord={state.match.record[state.teams.hunter.id]}
          isTiebreaker={state.isTiebreaker}
        />
      </div>
    </div>
  );
}
