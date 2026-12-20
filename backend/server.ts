import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import { setupTournamentSocket } from "./websockets/tournamentSocket.js";
import type { NextFunction, Request, Response } from "express";

import characterRoutes from "./routes/character.routes.js";
import authRoutes from "./routes/auth.routes.js";
import tournamentRoutes from "./routes/tournaments.routes.js";
import playerRoutes from "./routes/players.routes.js";
import teamsRoutes from "./routes/teams.routes.js";
import matchesRoutes from "./routes/matches.routes.js";
import gamesRoutes from "./routes/games.routes.js";
import mapRoutes from "./routes/maps.routes.js";
import draftRoutes from "./routes/draft.routes.js";
import resultsRoutes from "./routes/results.routes.js";
import { HttpError } from "./errors.js";

const PORT = process.env.PORT || 8080;
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

setupTournamentSocket(wss);

app.use(express.json());
app.use(cookieParser());

app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  }),
);

app.use("/characters", characterRoutes);
app.use("/tournaments", tournamentRoutes);
app.use("/teams", teamsRoutes);
app.use("/players", playerRoutes);
app.use("/auth", authRoutes);
app.use("/matches", matchesRoutes);
app.use("/games", gamesRoutes);
app.use("/maps", mapRoutes);
app.use("/draft", draftRoutes);
app.use("/results", resultsRoutes);

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message });
  }

  console.error(err);

  // Do not send the raw error: database errors include internal details.
  res.status(500).json({
    message: "Internal server error",
  });
});

server.listen(PORT, () => console.log(`Listening on port ${PORT}`));
