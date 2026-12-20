import {
  R1Sequence,
  R2Sequence,
  R3PlusSequence,
} from "../constants/constants.js";
import type { DraftStep, PhaseAction } from "../types/types.js";

export type Side = DraftStep["team"];

export type DraftAction = {
  index: number;
  step: number;
  side: Side;
  action: PhaseAction;
};

/** Round = the game's number in the match: Game 1 → R1, Game 2 → R2, Game 3+ → R3+. */
export function getSequence(round: number): DraftStep[] {
  if (round <= 1) return R1Sequence;
  if (round === 2) return R2Sequence;
  return R3PlusSequence;
}

/** [{ team: "hunter", action: "ban", count: 2 }] → two single "hunter ban" actions. */
export function flattenSequence(sequence: DraftStep[]): DraftAction[] {
  return [...sequence]
    .sort((a, b) => a.step - b.step)
    .flatMap((s) =>
      Array.from({ length: s.count }, () => ({
        step: s.step,
        side: s.team,
        action: s.action,
      })),
    )
    .map((action, index) => ({ index, ...action }));
}

/** Total number of bans + picks in a half of the given round. */
export function draftLength(round: number) {
  return flattenSequence(getSequence(round)).length;
}
