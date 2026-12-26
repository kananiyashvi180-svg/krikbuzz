import {
  BallEvent,
  ChatMessageItem,
  LeaderboardEntry,
  MatchData,
  PredictionBucket,
  PredictionRecord,
  User,
} from "./types";

const IS_PRODUCTION = process.env.NODE_ENV === "production";

function isLocalhostUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url) ||
    /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
}

function normalizeUrl(raw?: string): string {
  return (raw || "").trim().replace(/\/+$/, "");
}

function resolveApiBaseUrl(): string {
  const configured = normalizeUrl(process.env.NEXT_PUBLIC_API_URL);
  if (!IS_PRODUCTION) {
    return configured || "http://localhost:5000";
  }
  if (!configured || isLocalhostUrl(configured)) {
    return "";
  }
  return configured;
}

function resolveWsBaseUrl(apiBase: string): string {
  const configuredWs = normalizeUrl(process.env.NEXT_PUBLIC_WS_URL);
  if (!IS_PRODUCTION) {
    return configuredWs || apiBase.replace(/^http/i, "ws");
  }
  if (configuredWs && !isLocalhostUrl(configuredWs)) {
    if (apiBase.startsWith("https://") && configuredWs.startsWith("ws://")) {
      return configuredWs.replace(/^ws:\/\//i, "wss://");
    }
    return configuredWs;
  }
  if (!apiBase) return "";
  return apiBase.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://");
}

export const API_BASE_URL = resolveApiBaseUrl();
export const WS_BASE_URL = resolveWsBaseUrl(API_BASE_URL);

export function getBackendConfigError(): string | null {
  if (!IS_PRODUCTION) return null;

  const rawApi = normalizeUrl(process.env.NEXT_PUBLIC_API_URL);
  const rawWs = normalizeUrl(process.env.NEXT_PUBLIC_WS_URL);

  if (!rawApi) {
    return "Production backend API URL is not configured. Set NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL in Vercel and trigger a fresh production deployment.";
  }
  if (isLocalhostUrl(rawApi) || (rawWs && isLocalhostUrl(rawWs))) {
    return "Production backend URL cannot point to localhost. Update NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL in Vercel and redeploy.";
  }
  return null;
}

export function getWsUrl(matchId: string, since: number): string {
  const configError = getBackendConfigError();
  if (configError || !WS_BASE_URL) {
    throw new ApiError(503, configError || "WebSocket backend URL is not configured", "WS_NOT_CONFIGURED");
  }

  let base = WS_BASE_URL;
  if (typeof window !== "undefined" && window.location.protocol === "https:" && base.startsWith("ws://")) {
    base = base.replace(/^ws:\/\//i, "wss://");
  }

  return `${base}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(String(since))}`;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const TOKEN_STORAGE_KEY = "krikbuzz_jwt_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const configError = getBackendConfigError();
  if (configError || !API_BASE_URL) {
    throw new ApiError(
      503,
      configError || "Backend API URL is not configured",
      "BACKEND_NOT_CONFIGURED"
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const authToken = options.token ?? getStoredToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const text = await res.text();
  let parsed: { error?: string; code?: string } | null = null;
  try {
    parsed = text ? (JSON.parse(text) as { error?: string; code?: string }) : null;
  } catch {
    parsed = { error: text };
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      parsed?.error || `Request failed with status ${res.status}`,
      parsed?.code
    );
  }

  return parsed as T;
}

export async function fetchMatches(): Promise<MatchData[]> {
  const data = await apiFetch<{ matches: MatchData[] }>("/api/matches");
  return data.matches;
}

export async function fetchMatchDetail(matchId: string): Promise<{
  match: MatchData;
  balls: BallEvent[];
}> {
  return apiFetch<{ match: MatchData; balls: BallEvent[] }>(
    `/api/matches/${encodeURIComponent(matchId)}`
  );
}

export async function fetchBallsSince(matchId: string, since: number): Promise<BallEvent[]> {
  const data = await apiFetch<{ balls: BallEvent[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`
  );
  return data.balls;
}

export async function signupUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  return apiFetch<{ token: string; user: User }>("/api/auth/signup", {
    method: "POST",
    body: payload,
  });
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  return apiFetch<{ token: string; user: User }>("/api/auth/login", {
    method: "POST",
    body: payload,
  });
}

export async function fetchCurrentUser(token: string): Promise<User> {
  const data = await apiFetch<{ user: User }>("/api/auth/me", { token });
  return data.user;
}

export async function fetchMatchPredictions(
  matchId: string,
  token?: string | null
): Promise<{
  matchId: string;
  cycleNumber: number;
  currentInnings: 1 | 2;
  lastStartedOver: number;
  nextPredictableOver: number | null;
  predictions: PredictionRecord[];
}> {
  return apiFetch(`/api/matches/${encodeURIComponent(matchId)}/predictions`, { token });
}

export async function submitMatchPrediction(
  matchId: string,
  payload: { innings: number; over: number; bucket: PredictionBucket },
  token: string
): Promise<PredictionRecord> {
  const data = await apiFetch<{ prediction: PredictionRecord }>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`,
    {
      method: "POST",
      token,
      body: payload,
    }
  );
  return data.prediction;
}

export async function fetchMatchLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const data = await apiFetch<{ leaderboard: LeaderboardEntry[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/leaderboard`
  );
  return data.leaderboard;
}

export async function fetchGlobalLeaderboard(): Promise<LeaderboardEntry[]> {
  const data = await apiFetch<{ leaderboard: LeaderboardEntry[] }>("/api/leaderboard");
  return data.leaderboard;
}

export async function fetchChatMessages(matchId: string): Promise<ChatMessageItem[]> {
  const data = await apiFetch<{ messages: ChatMessageItem[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`
  );
  return data.messages;
}

export async function postChatMessage(
  matchId: string,
  text: string,
  token: string
): Promise<ChatMessageItem> {
  const data = await apiFetch<{ message: ChatMessageItem }>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`,
    {
      method: "POST",
      token,
      body: { text },
    }
  );
  return data.message;
}

export async function askMatchAI(matchId: string, question: string): Promise<string> {
  const data = await apiFetch<{ answer: string }>(
    `/api/matches/${encodeURIComponent(matchId)}/ask`,
    {
      method: "POST",
      body: { question },
    }
  );
  return data.answer;
}

export async function simulateMatchAction(
  matchId: string,
  body: { action?: "step" | "start" | "pause" | "reset"; count?: number },
  token: string
): Promise<{ action: string; match: MatchData; balls: BallEvent[] }> {
  return apiFetch(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
    method: "POST",
    token,
    body,
  });
}
