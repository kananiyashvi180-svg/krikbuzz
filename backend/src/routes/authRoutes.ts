import bcrypt from "bcryptjs";
import { Router } from "express";
import { env } from "../config/env";
import { requireAuth, signAuthToken } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";
import { toPublicUser, User, UserRole } from "../models/User";

export const authRouter = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

authRouter.post(
  "/signup",
  asyncHandler(async (req, res) => {
    const { email, password, name } = req.body || {};

    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      throw new HttpError(400, "Please provide a valid email address");
    }
    if (typeof password !== "string" || password.length < 6) {
      throw new HttpError(400, "Password must be at least 6 characters long");
    }
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
      throw new HttpError(400, "Name must be between 2 and 80 characters");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new HttpError(409, "An account with this email already exists");
    }

    // Never trust role from request body; enforce server-side admin check via ADMIN_EMAIL
    const assignedRole: UserRole = env.adminEmails.includes(normalizedEmail) ? "admin" : "fan";
    const passwordHash = await bcrypt.hash(password, 10);

    const createdUser = await User.create({
      email: normalizedEmail,
      passwordHash,
      name: name.trim(),
      role: assignedRole,
      totalPoints: 0,
    });

    const publicUser = toPublicUser(createdUser);
    const token = signAuthToken(publicUser.id, publicUser.role);

    res.status(201).json({
      token,
      user: publicUser,
    });
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      throw new HttpError(400, "Email and password are required");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      throw new HttpError(401, "Invalid email or password");
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new HttpError(401, "Invalid email or password");
    }

    const publicUser = toPublicUser(user);
    const token = signAuthToken(publicUser.id, publicUser.role);

    res.status(200).json({
      token,
      user: publicUser,
    });
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id).lean();
    if (!user) {
      throw new HttpError(401, "User account not found");
    }
    res.status(200).json({ user: toPublicUser(user) });
  })
);

authRouter.post("/logout", (_req, res) => {
  res.status(200).json({ status: "ok" });
});
