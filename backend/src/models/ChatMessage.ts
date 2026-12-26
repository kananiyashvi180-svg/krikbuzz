import mongoose, { Document, Schema, Types } from "mongoose";

export interface IChatMessage extends Document {
  matchId: string;
  userId: Types.ObjectId;
  userName: string;
  userRole: "fan" | "admin";
  text: string;
  moderationSource: "gemini" | "fallback";
  createdAt: Date;
  updatedAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    matchId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, required: true, trim: true },
    userRole: { type: String, enum: ["fan", "admin"], default: "fan" },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    moderationSource: {
      type: String,
      enum: ["gemini", "fallback"],
      default: "fallback",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });
chatMessageSchema.index({ userId: 1, createdAt: -1 });

export const ChatMessage = mongoose.model<IChatMessage>("ChatMessage", chatMessageSchema);
