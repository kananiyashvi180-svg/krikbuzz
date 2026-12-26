import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler";
import { getGlobalLeaderboard } from "../services/predictionService";

export const leaderboardRouter = Router();

leaderboardRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const leaderboard = await getGlobalLeaderboard(50);
    res.status(200).json({ leaderboard });
  })
);
