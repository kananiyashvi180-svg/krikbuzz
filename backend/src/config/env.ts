import dotenv from "dotenv";

dotenv.config();

const parseAdminEmails = (raw?: string): string[] => {
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
};

export const env = {
  get nodeEnv(): string {
    return process.env.NODE_ENV || "development";
  },
  get port(): number {
    return Number(process.env.PORT || 5000);
  },
  get mongodbUri(): string {
    return process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/krikbuzz";
  },
  get jwtSecret(): string {
    return process.env.JWT_SECRET || "krikbuzz-dev-jwt-secret-change-in-prod";
  },
  get geminiApiKey(): string {
    return (process.env.GEMINI_API_KEY || "").trim();
  },
  get clientUrl(): string {
    return process.env.CLIENT_URL || "http://localhost:3000";
  },
  get adminEmails(): string[] {
    return parseAdminEmails(process.env.ADMIN_EMAIL);
  },
  get disableAutoSim(): boolean {
    return process.env.DISABLE_AUTO_SIM === "true";
  },
};
