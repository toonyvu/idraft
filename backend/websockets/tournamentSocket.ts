import { WebSocket, type WebSocketServer } from "ws";
import { getDraftState, type DraftState } from "../services/draft.service.js";

/**
 * Live draft updates.
 *
 * Client → server:
 *   { "type": "subscribe", "halfId": 12 }
 *   { "type": "unsubscribe", "halfId": 12 }
 *
 * Server → client:
 *   { "type": "draft:state", "halfId": 12, "state": DraftState }   (on subscribe and after every change)
 *   { "type": "error", "message": "..." }
 *
 * Subscribing is read-only and does not require a login, so the stream overlay
 * (e.g. an OBS browser source) can connect without signing in. Changing the
 * draft still goes through the authenticated REST endpoints.
 */

const subscribers = new Map<number, Set<WebSocket>>();
// Which match each watched half belongs to, so a change anywhere in a match
// (a result, or a pick that becomes a global ban) refreshes all its halves.
const halfMatch = new Map<number, number>();

function send(ws: WebSocket, message: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

function unsubscribe(ws: WebSocket, halfId: number) {
  const set = subscribers.get(halfId);
  if (!set) return;

  set.delete(ws);
  if (set.size === 0) {
    subscribers.delete(halfId);
    halfMatch.delete(halfId);
  }
}

/** Sends the latest draft state to everyone watching that half. */
export function broadcastDraftState(state: DraftState) {
  const set = subscribers.get(state.halfId);
  if (!set) return;

  const message = { type: "draft:state", halfId: state.halfId, state };
  for (const ws of set) {
    send(ws, message);
  }
}

/** Reloads and sends the state of every watched half in a match. */
export async function broadcastMatch(matchId: number, known?: DraftState) {
  if (known) broadcastDraftState(known);

  const halfIds = [...halfMatch]
    .filter(([halfId, m]) => m === matchId && halfId !== known?.halfId)
    .map(([halfId]) => halfId);

  await Promise.all(
    halfIds.map(async (halfId) => {
      try {
        broadcastDraftState(await getDraftState(halfId));
      } catch (err) {
        console.error(`Could not refresh half ${halfId}:`, err);
      }
    }),
  );
}

export function setupTournamentSocket(wss: WebSocketServer) {
  wss.on("connection", (ws) => {
    const watching = new Set<number>();

    ws.on("message", async (data) => {
      let message: { type?: unknown; halfId?: unknown };

      try {
        message = JSON.parse(data.toString());
      } catch {
        return send(ws, { type: "error", message: "Invalid JSON." });
      }

      const halfId = Number(message.halfId);
      if (!Number.isInteger(halfId) || halfId <= 0) {
        return send(ws, { type: "error", message: "A valid halfId is required." });
      }

      if (message.type === "unsubscribe") {
        watching.delete(halfId);
        return unsubscribe(ws, halfId);
      }

      if (message.type !== "subscribe") {
        return send(ws, { type: "error", message: "Unknown message type." });
      }

      try {
        const state = await getDraftState(halfId);

        if (!subscribers.has(halfId)) {
          subscribers.set(halfId, new Set());
        }
        subscribers.get(halfId)!.add(ws);
        halfMatch.set(halfId, state.matchId);
        watching.add(halfId);

        send(ws, { type: "draft:state", halfId, state });
      } catch (err) {
        const notFound =
          err instanceof Error && err.message === "Half not found.";
        if (!notFound) console.error(err);
        send(ws, {
          type: "error",
          message: notFound ? "Half not found." : "Could not load the draft.",
        });
      }
    });

    ws.on("close", () => {
      for (const halfId of watching) {
        unsubscribe(ws, halfId);
      }
    });

    ws.on("error", (err) => {
      console.error("WebSocket error:", err);
    });
  });
}
