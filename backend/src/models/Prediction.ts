import mongoose, { Document, Schema, Types } from "mongoose";

export type PredictionBucket = "0-5" | "6-10" | "11+";
export type PredictionStatus = "pending" | "scored";

export interface IPrediction extends Document {
  matchId: string;
  cycleNumber: number;
  userId: Types.ObjectId;
  userName: string;
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
  status: PredictionStatus;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  pointsAwarded: number;
  scoredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const predictionSchema = new Schema<IPrediction>(
  {
    matchId: { type: String, required: true },
    cycleNumber: { type: Number, required: true, default: 1 },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, required: true },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true, min: 1 },
    bucket: {
      type: String,
      enum: ["0-5", "6-10", "11+"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "scored"],
      default: "pending",
      required: true,
    },
    actualRuns: { type: Number, default: null },
    actualBucket: {
      type: String,
      enum: ["0-5", "6-10", "11+", null],
      default: null,
    },
    pointsAwarded: { type: Number, default: 0, min: 0 },
    scoredAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

predictionSchema.index(
  { matchId: 1, cycleNumber: 1, userId: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycleNumber: 1, innings: 1, over: 1, status: 1 });
predictionSchema.index({ matchId: 1, status: 1, pointsAwarded: -1 });

export const Prediction = mongoose.model<IPrediction>("Prediction", predictionSchema);
