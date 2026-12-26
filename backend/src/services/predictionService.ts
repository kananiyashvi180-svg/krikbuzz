import mongoose from "mongoose";
import { HttpError } from "../middleware/errorHandler";
import { Ball } from "../models/Ball";
import { Match } from "../models/Match";
import { Prediction, PredictionBucket } from "../models/Prediction";
import { User } from "../models/User";
import { wsHub } from "./wsHub";

export const VALID_BUCKETS: PredictionBucket[] = ["0-5", "6-10", "11+"];

const BUCKET_INDEX: Record<PredictionBucket, number> = {
  "0-5": 0,
  "6-10": 1,
  "11+": 2,
};

export function getBucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function calculatePredictionPoints(
  predicted: PredictionBucket,
  actual: PredictionBucket
): number {
  const diff = Math.abs(BUCKET_INDEX[predicted] - BUCKET_INDEX[actual]);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}

export interface SubmitPredictionInput {
  matchId: string;
  userId: string;
  userName: string;
  innings: number;
  over: number;
  bucket: string;
}

export async function submitPrediction(input: SubmitPredictionInput) {
  const { matchId, userId, userName, innings, over, bucket } = input;

  if (!VALID_BUCKETS.includes(bucket as PredictionBucket)) {
    throw new HttpError(400, "Invalid bucket. Must be one of: 0-5, 6-10, 11+", "INVALID_BUCKET");
  }
  if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
    throw new HttpError(400, "Innings must be 1 or 2", "INVALID_INNINGS");
  }

  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new HttpError(404, `Match '${matchId}' not found`, "MATCH_NOT_FOUND");
  }

  if (!Number.isInteger(over) || over < 1 || over > match.oversPerInnings) {
    throw new HttpError(
      400,
      `Over must be an integer between 1 and ${match.oversPerInnings}`,
      "INVALID_OVER"
    );
  }

  if (match.status === "completed") {
    throw new HttpError(409, "Match is already completed; predictions are closed", "PREDICTION_LOCKED");
  }

  if (innings < match.currentInnings) {
    throw new HttpError(409, `Innings ${innings} has already ended; predictions are locked`, "PREDICTION_LOCKED");
  }

  const targetInnings = match.innings?.find((i) => i.inningsNumber === innings);
  if (targetInnings?.completed) {
    throw new HttpError(409, `Innings ${innings} has already completed; predictions are locked`, "PREDICTION_LOCKED");
  }

  if (innings === match.currentInnings && over <= match.lastStartedOver) {
    throw new HttpError(
      409,
      `Predictions for over ${over} are locked because over ${over} has already started`,
      "PREDICTION_LOCKED"
    );
  }

  const existingDelivery = await Ball.exists({
    matchId,
    cycleNumber: match.cycleNumber,
    innings,
    over,
  });
  if (existingDelivery) {
    throw new HttpError(
      409,
      `Predictions for over ${over} are locked because deliveries have already started`,
      "PREDICTION_LOCKED"
    );
  }

  try {
    const created = await Prediction.create({
      matchId,
      cycleNumber: match.cycleNumber,
      userId: new mongoose.Types.ObjectId(userId),
      userName,
      innings,
      over,
      bucket: bucket as PredictionBucket,
      status: "pending",
    });

    return created.toObject();
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new HttpError(
        409,
        `You already submitted a prediction for innings ${innings}, over ${over}`,
        "DUPLICATE_PREDICTION"
      );
    }
    throw err;
  }
}

export async function scorePredictionsForOver(
  matchId: string,
  cycleNumber: number,
  innings: 1 | 2,
  over: number
): Promise<{ scoredCount: number; actualRuns: number; actualBucket: PredictionBucket }> {
  const overBalls = await Ball.find({
    matchId,
    cycleNumber,
    innings,
    over,
  })
    .select("totalRuns")
    .lean();

  const actualRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0);
  const actualBucket = getBucketForRuns(actualRuns);

  const pendingList = await Prediction.find({
    matchId,
    cycleNumber,
    innings,
    over,
    status: "pending",
  })
    .select("_id userId bucket")
    .lean();

  if (pendingList.length === 0) {
    return { scoredCount: 0, actualRuns, actualBucket };
  }

  let scoredCount = 0;
  const now = new Date();

  for (const pred of pendingList) {
    const points = calculatePredictionPoints(pred.bucket, actualBucket);
    const updated = await Prediction.findOneAndUpdate(
      { _id: pred._id, status: "pending" },
      {
        $set: {
          status: "scored",
          actualRuns,
          actualBucket,
          pointsAwarded: points,
          scoredAt: now,
        },
      },
      { new: true }
    );

    if (updated) {
      scoredCount += 1;
      if (points > 0) {
        await User.updateOne({ _id: pred.userId }, { $inc: { totalPoints: points } });
      }
    }
  }

  if (scoredCount > 0) {
    const leaderboard = await getMatchLeaderboard(matchId, 20);
    wsHub.broadcastEvent(matchId, {
      type: "leaderboard",
      matchId,
      innings,
      over,
      actualRuns,
      actualBucket,
      scoredCount,
      leaderboard,
    });
  }

  return { scoredCount, actualRuns, actualBucket };
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  totalPredictions: number;
  scoredPredictions: number;
}

export async function getMatchLeaderboard(
  matchId: string,
  limit = 50
): Promise<LeaderboardEntry[]> {
  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: "$userId",
        userName: { $last: "$userName" },
        points: {
          $sum: {
            $cond: [{ $eq: ["$status", "scored"] }, "$pointsAwarded", 0],
          },
        },
        exactHits: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$status", "scored"] }, { $eq: ["$pointsAwarded", 10] }] },
              1,
              0,
            ],
          },
        },
        adjacentHits: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$status", "scored"] }, { $eq: ["$pointsAwarded", 3] }] },
              1,
              0,
            ],
          },
        },
        totalPredictions: { $sum: 1 },
        scoredPredictions: {
          $sum: { $cond: [{ $eq: ["$status", "scored"] }, 1, 0] },
        },
        firstAt: { $min: "$createdAt" },
      },
    },
    {
      $sort: {
        points: -1,
        exactHits: -1,
        adjacentHits: -1,
        scoredPredictions: -1,
        firstAt: 1,
      },
    },
    { $limit: limit },
  ]);

  return rows.map((row, idx) => ({
    rank: idx + 1,
    userId: String(row._id),
    userName: String(row.userName || "Cricket Fan"),
    points: Number(row.points || 0),
    exactHits: Number(row.exactHits || 0),
    adjacentHits: Number(row.adjacentHits || 0),
    totalPredictions: Number(row.totalPredictions || 0),
    scoredPredictions: Number(row.scoredPredictions || 0),
  }));
}

export async function getGlobalLeaderboard(limit = 50): Promise<LeaderboardEntry[]> {
  const rows = await Prediction.aggregate([
    {
      $group: {
        _id: "$userId",
        userName: { $last: "$userName" },
        points: {
          $sum: {
            $cond: [{ $eq: ["$status", "scored"] }, "$pointsAwarded", 0],
          },
        },
        exactHits: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$status", "scored"] }, { $eq: ["$pointsAwarded", 10] }] },
              1,
              0,
            ],
          },
        },
        adjacentHits: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$status", "scored"] }, { $eq: ["$pointsAwarded", 3] }] },
              1,
              0,
            ],
          },
        },
        totalPredictions: { $sum: 1 },
        scoredPredictions: {
          $sum: { $cond: [{ $eq: ["$status", "scored"] }, 1, 0] },
        },
        firstAt: { $min: "$createdAt" },
      },
    },
    {
      $sort: {
        points: -1,
        exactHits: -1,
        adjacentHits: -1,
        scoredPredictions: -1,
        firstAt: 1,
      },
    },
    { $limit: limit },
  ]);

  return rows.map((row, idx) => ({
    rank: idx + 1,
    userId: String(row._id),
    userName: String(row.userName || "Cricket Fan"),
    points: Number(row.points || 0),
    exactHits: Number(row.exactHits || 0),
    adjacentHits: Number(row.adjacentHits || 0),
    totalPredictions: Number(row.totalPredictions || 0),
    scoredPredictions: Number(row.scoredPredictions || 0),
  }));
}
