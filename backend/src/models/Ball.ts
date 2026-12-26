import mongoose, { Document, Schema } from "mongoose";

export type ExtraType = "none" | "wide" | "noball";

export interface IBallScoreAfter {
  runs: number;
  wickets: number;
  overs: string;
  balls: number;
  runRate: number;
}

export interface IBall extends Document {
  matchId: string;
  cycleNumber: number;
  seq: number;
  innings: 1 | 2;
  over: number;
  ballInOver: number;
  oversDisplay: string;
  battingTeam: string;
  bowlingTeam: string;
  batsman: string;
  nonStriker: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: ExtraType;
  totalRuns: number;
  isLegal: boolean;
  isBoundary: boolean;
  isSix: boolean;
  isWicket: boolean;
  wicketType: string;
  dismissedBatter: string;
  scoreAfter: IBallScoreAfter;
  commentary: string;
  aiCommentary: string;
  createdAt: Date;
  updatedAt: Date;
}

const ballSchema = new Schema<IBall>(
  {
    matchId: { type: String, required: true },
    cycleNumber: { type: Number, required: true, default: 1 },
    seq: { type: Number, required: true, min: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true, min: 1 },
    ballInOver: { type: Number, required: true, min: 1 },
    oversDisplay: { type: String, required: true },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    batsman: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    runs: { type: Number, required: true, min: 0 },
    extras: { type: Number, required: true, min: 0, default: 0 },
    extraType: {
      type: String,
      enum: ["none", "wide", "noball"],
      default: "none",
      required: true,
    },
    totalRuns: { type: Number, required: true, min: 0 },
    isLegal: { type: Boolean, required: true },
    isBoundary: { type: Boolean, default: false },
    isSix: { type: Boolean, default: false },
    isWicket: { type: Boolean, default: false },
    wicketType: { type: String, default: "" },
    dismissedBatter: { type: String, default: "" },
    scoreAfter: {
      runs: { type: Number, required: true },
      wickets: { type: Number, required: true },
      overs: { type: String, required: true },
      balls: { type: Number, required: true },
      runRate: { type: Number, required: true },
    },
    commentary: { type: String, required: true },
    aiCommentary: { type: String, default: "" },
  },
  {
    timestamps: true,
  }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycleNumber: 1, innings: 1, over: 1 });

export const Ball = mongoose.model<IBall>("Ball", ballSchema);
