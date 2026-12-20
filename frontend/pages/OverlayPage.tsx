"use client";

import { useState } from "react";
import GameRows from "@/components/[overlay]/GameRows";
import BottomDraftBar from "@/components/[overlay]/BottomDraftBar";
import { useDraftSocket } from "@/lib/useDraftSocket";
import type { DraftState } from "@/types/draft";

type Props = {
  halfId?: number | null;
};

/**
 * Stream overlay. Open as /overlay?halfId=<id> (the draft control screen has
 * an "Open overlay" link). Updates live over the websocket; no login needed.
 */
export default function OverlayPage({ halfId = null }: Props) {
  const [state, setState] = useState<DraftState | null>(null);
  const { status, error } = useDraftSocket(halfId, setState);

  if (halfId === null) {
    return (
      <div className="flex h-screen items-center justify-center bg-amber-50 p-8 text-center">
        <p>
          No half selected. Open the overlay from a game&apos;s Ban / Pick
          screen, or add <code>?halfId=</code> to the URL.
        </p>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="flex h-screen items-center justify-center bg-amber-50">
        <p>{error ?? (status === "offline" ? "Reconnecting..." : "Connecting...")}</p>
      </div>
    );
  }

  const survivorHistory = state.history.filter(
    (h) => h.teamId === state.teams.survivor.id,
  );
  const hunterHistory = state.history.filter(
    (h) => h.teamId === state.teams.hunter.id,
  );

  return (
    <div className="relative h-screen w-full overflow-hidden bg-amber-50">
      <GameRows bestOf={state.bestOf} side="left" history={survivorHistory} />
      <GameRows bestOf={state.bestOf} side="right" history={hunterHistory} />
      <BottomDraftBar state={state} />
    </div>
  );
}
