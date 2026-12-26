import { Router } from "express";
import { optionalAuth, requireAdmin, requireAuth } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";
import { enforceChatRateLimit } from "../middleware/rateLimit";
import { Ball } from "../models/Ball";
import { ChatMessage } from "../models/ChatMessage";
import { Commentary } from "../models/Commentary";
import { Match } from "../models/Match";
import { Prediction } from "../models/Prediction";
import { answerMatchQuestion, moderateChatMessage } from "../services/geminiService";
import { serializeMatch } from "../services/matchStatsService";
import { getMatchLeaderboard, submitPrediction } from "../services/predictionService";
import { matchSimulator } from "../services/simulatorService";
import { wsHub } from "../services/wsHub";

export const matchRouter = Router();

matchRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const matches = await Match.find({})
      .sort({ isDemo: -1, status: 1, updatedAt: -1 })
      .lean();

    const enriched = await Promise.all(
      matches.map(async (m) => {
        const recentBalls = await Ball.find({
          matchId: m.matchId,
          cycleNumber: m.cycleNumber,
        })
          .sort({ seq: -1 })
          .limit(12)
          .lean();

        return {
          ...serializeMatch(m),
          recentBalls: recentBalls.reverse(),
        };
      })
    );

    res.status(200).json({ matches: enriched });
  })
);

matchRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      throw new HttpError(404, `Match '${matchId}' not found`);
    }

    const recentBalls = await Ball.find({
      matchId,
      cycleNumber: match.cycleNumber,
    })
      .sort({ seq: -1 })
      .limit(60)
      .lean();

    const commentary = await Commentary.find({
      matchId,
      cycleNumber: match.cycleNumber,
    })
      .sort({ seq: -1 })
      .limit(30)
      .lean();

    res.status(200).json({
      match: serializeMatch(match),
      balls: recentBalls.reverse(),
      commentary: commentary.reverse(),
    });
  })
);

matchRouter.get(
  "/:id/balls",
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).select("matchId").lean();
    if (!match) {
      throw new HttpError(404, `Match '${matchId}' not found`);
    }

    let since = 0;
    if (req.query.since !== undefined) {
      const parsed = Number(req.query.since);
      if (!Number.isInteger(parsed) || parsed < 0) {
        throw new HttpError(400, "Query parameter 'since' must be a non-negative integer");
      }
      since = parsed;
    }

    const balls = await Ball.find({
      matchId,
      seq: { $gt: since },
    })
      .sort({ seq: 1 })
      .lean();

    res.status(200).json({ balls });
  })
);

matchRouter.get(
  "/:id/predictions",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      throw new HttpError(404, `Match '${matchId}' not found`);
    }

    const serialized = serializeMatch(match);
    let userPredictions: unknown[] = [];

    if (req.user) {
      userPredictions = await Prediction.find({
        matchId,
        cycleNumber: match.cycleNumber,
        userId: req.user.id,
      })
        .sort({ innings: -1, over: -1 })
        .lean();
    }

    res.status(200).json({
      matchId,
      cycleNumber: match.cycleNumber,
      currentInnings: serialized.currentInnings,
      lastStartedOver: serialized.lastStartedOver,
      nextPredictableOver: serialized.nextPredictableOver,
      predictions: userPredictions,
    });
  })
);

matchRouter.post(
  "/:id/predictions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const { innings, over, bucket } = req.body || {};

    if (typeof innings !== "number" || typeof over !== "number" || typeof bucket !== "string") {
      throw new HttpError(400, "Body must contain numeric 'innings', numeric 'over', and string 'bucket'");
    }

    const prediction = await submitPrediction({
      matchId,
      userId: req.user!.id,
      userName: req.user!.name,
      innings,
      over,
      bucket,
    });

    res.status(201).json({ prediction });
  })
);

matchRouter.get(
  "/:id/leaderboard",
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).select("matchId").lean();
    if (!match) {
      throw new HttpError(404, `Match '${matchId}' not found`);
    }

    const leaderboard = await getMatchLeaderboard(matchId);
    res.status(200).json({ leaderboard });
  })
);

matchRouter.get(
  "/:id/chat",
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).select("matchId").lean();
    if (!match) {
      throw new HttpError(404, `Match '${matchId}' not found`);
    }

    const messages = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(80)
      .lean();

    res.status(200).json({ messages: messages.reverse() });
  })
);

matchRouter.post(
  "/:id/chat",
  requireAuth,
  enforceChatRateLimit,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).select("matchId").lean();
    if (!match) {
      throw new HttpError(404, `Match '${matchId}' not found`);
    }

    const rawText = req.body?.text;
    if (typeof rawText !== "string") {
      throw new HttpError(400, "Message 'text' must be a string");
    }

    const text = rawText.trim();
    if (text.length < 1 || text.length > 300) {
      throw new HttpError(400, "Message must be between 1 and 300 characters");
    }

    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      throw new HttpError(422, moderation.reason, "MODERATION_REJECTED");
    }

    const saved = await ChatMessage.create({
      matchId,
      userId: req.user!.id,
      userName: req.user!.name,
      userRole: req.user!.role,
      text,
      moderationSource: moderation.source,
    });

    const payload = saved.toObject();
    wsHub.broadcastEvent(matchId, {
      type: "chat",
      matchId,
      message: payload,
    });

    res.status(201).json({ message: payload });
  })
);

matchRouter.post(
  "/:id/ask",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).select("matchId").lean();
    if (!match) {
      throw new HttpError(404, `Match '${matchId}' not found`);
    }

    const rawQuestion = req.body?.question;
    if (typeof rawQuestion !== "string" || !rawQuestion.trim()) {
      throw new HttpError(400, "A non-empty 'question' string is required");
    }
    const question = rawQuestion.trim();
    if (question.length > 400) {
      throw new HttpError(400, "Question cannot exceed 400 characters");
    }

    const answer = await answerMatchQuestion(matchId, question);
    res.status(200).json({ answer });
  })
);

matchRouter.post(
  "/:id/simulate",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const { action, count } = req.body || {};

    if (action !== undefined && !["step", "start", "pause", "reset"].includes(action)) {
      throw new HttpError(400, "Invalid action. Allowed: step, start, pause, reset");
    }

    if (count !== undefined && (!Number.isInteger(count) || count < 1 || count > 30)) {
      throw new HttpError(400, "Count must be an integer between 1 and 30");
    }

    const result = await matchSimulator.simulateStep(matchId, {
      action: action || "step",
      count: count || 1,
    });

    res.status(200).json(result);
  })
);
