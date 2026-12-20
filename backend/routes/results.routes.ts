import { Router } from "express";
import {
  getMatchSummaryController,
  setHalfResultController,
  setTiebreakerWinnerController,
} from "../controllers/results.controller.js";
import { authenticateToken } from "../middleware/authenticateToken.js";

const router = Router();
router.use(authenticateToken);

router.get("/match", getMatchSummaryController);
router.post("/half", setHalfResultController);
router.post("/tiebreaker", setTiebreakerWinnerController);

export default router;
