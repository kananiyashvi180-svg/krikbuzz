import mongoose, { Document, Schema } from "mongoose";

export interface ICommentary extends Document {
  matchId: string;
  cycleNumber: number;
  seq: number;
  innings: 1 | 2;
  over: number;
  oversDisplay: string;
  text: string;
  source: "gemini" | "fallback";
  ballSummary: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentarySchema = new Schema<ICommentary>(
  {
    matchId: { type: String, required: true },
    cycleNumber: { type: Number, required: true, default: 1 },
    seq: { type: Number, required: true, min: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true, min: 1 },
    oversDisplay: { type: String, required: true },
    text: { type: String, required: true },
    source: {
      type: String,
      enum: ["gemini", "fallback"],
      default: "fallback",
      required: true,
    },
    ballSummary: { type: String, required: true },
  },
  {
    timestamps: true,
  }
);

commentarySchema.index({ matchId: 1, seq: 1 }, { unique: true });
commentarySchema.index({ matchId: 1, createdAt: -1 });

export const Commentary = mongoose.model<ICommentary>("Commentary", commentarySchema);
