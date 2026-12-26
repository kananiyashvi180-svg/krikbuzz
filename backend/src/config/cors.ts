import { env } from "../config/env";

const DEFAULT_PRODUCTION_ORIGINS = [
  "https://krikbuzz-live-seven-gamma.vercel.app",
  "https://krikbuzz-live-yashvi-kananis-projects.vercel.app",
  "https://krikbuzz-live-git-main-yashvi-kananis-projects.vercel.app",
];

const VERCEL_PROJECT_PREVIEW_REGEX =
  /^https:\/\/krikbuzz-live-[a-z0-9-]+-yashvi-kananis-projects\.vercel\.app$/i;

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "").toLowerCase();
}

export function getAllowedOrigins(): string[] {
  const configured = env.clientUrl
    .split(",")
    .map(normalizeOrigin)
    .filter((o) => Boolean(o) && o !== "*");

  const merged = new Set<string>(DEFAULT_PRODUCTION_ORIGINS.map(normalizeOrigin));
  for (const origin of configured) {
    if (
      env.nodeEnv === "production" &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ) {
      continue;
    }
    merged.add(origin);
  }
  return Array.from(merged);
}

export function isOriginAllowed(origin?: string): boolean {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);

  if (env.nodeEnv !== "production") {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) {
      return true;
    }
  }

  if (VERCEL_PROJECT_PREVIEW_REGEX.test(normalized)) {
    return true;
  }

  return getAllowedOrigins().includes(normalized);
}
