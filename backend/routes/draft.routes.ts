import { Router } from "express";
import {
  banCharacterController,
  getDraftStateController,
  getGameHalvesController,
  pickCharacterController,
  undoLastActionController,
} from "../controllers/draft.controller.js";
import { authenticateToken } from "../middleware/authenticateToken.js";

const router = Router();
router.use(authenticateToken);

router.get("/", getDraftStateController);
router.get("/halves", getGameHalvesController);
router.post("/ban", banCharacterController);
router.post("/pick", pickCharacterController);
router.post("/undo", undoLastActionController);

export default router;
