import mongoose, { Document, Schema } from "mongoose";

export type UserRole = "fan" | "admin";

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  totalPoints: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: string;
  _id: string;
  email: string;
  name: string;
  role: UserRole;
  totalPoints: number;
  createdAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    role: {
      type: String,
      enum: ["fan", "admin"],
      default: "fan",
      required: true,
    },
    totalPoints: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ totalPoints: -1 });

export function toPublicUser(user: IUser | (Record<string, unknown> & { _id: unknown })): PublicUser {
  const id = String(user._id);
  return {
    id,
    _id: id,
    email: String(user.email),
    name: String(user.name),
    role: (user.role as UserRole) || "fan",
    totalPoints: Number(user.totalPoints || 0),
    createdAt: (user.createdAt as Date) || new Date(),
  };
}

export const User = mongoose.model<IUser>("User", userSchema);
