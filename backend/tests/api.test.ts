import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";
import WebSocket from "ws";

// Configure isolated test environment BEFORE importing app modules
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/krikbuzz_test_suite";
process.env.JWT_SECRET = "test-jwt-secret-krikbuzz-2026";
process.env.ADMIN_EMAIL = "admin-test@krikbuzz.live";
process.env.GEMINI_API_KEY = ""; // Test deterministic AI fallbacks reliably offline
process.env.DISABLE_AUTO_SIM = "true";

import { createApp } from "../src/app";
import { connectDatabase, disconnectDatabase } from "../src/db/connect";
import { chatRateLimiter } from "../src/middleware/rateLimit";
import { Ball } from "../src/models/Ball";
import { ChatMessage } from "../src/models/ChatMessage";
import { Commentary } from "../src/models/Commentary";
import { Match } from "../src/models/Match";
import { Prediction } from "../src/models/Prediction";
import { User } from "../src/models/User";
import { calculatePredictionPoints, getBucketForRuns } from "../src/services/predictionService";
import { matchSimulator } from "../src/services/simulatorService";
import { wsHub } from "../src/services/wsHub";

let server: http.Server;
let baseUrl = "";
let wsBaseUrl = "";

let fanToken = "";
let fan2Token = "";
let adminToken = "";
let fanUserId = "";

async function apiJson(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: any }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

before(async () => {
  await connectDatabase(process.env.MONGODB_URI);
  await Promise.all([
    User.deleteMany({}),
    Match.deleteMany({}),
    Ball.deleteMany({}),
    Prediction.deleteMany({}),
    ChatMessage.deleteMany({}),
    Commentary.deleteMany({}),
  ]);

  await matchSimulator.ensureMatchesSeeded();

  const app = createApp();
  server = http.createServer(app);
  wsHub.attach(server);

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        baseUrl = `http://127.0.0.1:${addr.port}`;
        wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  matchSimulator.stop();
  wsHub.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([
    User.deleteMany({}),
    Match.deleteMany({}),
    Ball.deleteMany({}),
    Prediction.deleteMany({}),
    ChatMessage.deleteMany({}),
    Commentary.deleteMany({}),
  ]);
  await disconnectDatabase();
});

describe("Krikbuzz Live Backend Verification Suite", () => {
  it("1. Health check responds with { status: 'ok' }", async () => {
    const res = await apiJson("/api/health");
    assert.equal(res.status, 200);
    assert.deepEqual(res.data, { status: "ok" });
  });

  it("2. Auth signup, bcrypt hashing, role tampering prevention, and login", async () => {
    // Fan signup attempting role escalation -> server MUST force role: "fan"
    const signupRes = await apiJson("/api/auth/signup", {
      method: "POST",
      body: {
        email: "fan1@krikbuzz.live",
        password: "Password123!",
        name: "Virat Fan",
        role: "admin",
      },
    });
    assert.equal(signupRes.status, 201);
    assert.ok(signupRes.data.token);
    assert.equal(signupRes.data.user.role, "fan");
    assert.equal(signupRes.data.user.passwordHash, undefined);
    fanToken = signupRes.data.token;
    fanUserId = signupRes.data.user.id;

    // Verify password in DB is hashed with bcrypt
    const dbFan = await User.findById(fanUserId).lean();
    assert.ok(dbFan);
    assert.notEqual(dbFan.passwordHash, "Password123!");
    assert.ok(dbFan.passwordHash.startsWith("$2"));

    // Duplicate email rejected
    const dupRes = await apiJson("/api/auth/signup", {
      method: "POST",
      body: { email: "fan1@krikbuzz.live", password: "Password123!", name: "Dup" },
    });
    assert.equal(dupRes.status, 409);

    // Second fan for leaderboard tests
    const fan2Res = await apiJson("/api/auth/signup", {
      method: "POST",
      body: { email: "fan2@krikbuzz.live", password: "Password123!", name: "Rohit Fan" },
    });
    assert.equal(fan2Res.status, 201);
    fan2Token = fan2Res.data.token;

    // Admin signup via ADMIN_EMAIL
    const adminSignup = await apiJson("/api/auth/signup", {
      method: "POST",
      body: {
        email: "admin-test@krikbuzz.live",
        password: "AdminPass123!",
        name: "Chief Umpire",
      },
    });
    assert.equal(adminSignup.status, 201);
    assert.equal(adminSignup.data.user.role, "admin");

    // Login test
    const badLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: "admin-test@krikbuzz.live", password: "WrongPassword" },
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: "admin-test@krikbuzz.live", password: "AdminPass123!" },
    });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.data.user.role, "admin");
    adminToken = goodLogin.data.token;
  });

  it("3. JWT auth & Admin-only authorization on /simulate", async () => {
    const noAuth = await apiJson("/api/matches/demo/simulate", { method: "POST", body: {} });
    assert.equal(noAuth.status, 401);

    const fanSim = await apiJson("/api/matches/demo/simulate", {
      method: "POST",
      token: fanToken,
      body: {},
    });
    assert.equal(fanSim.status, 403);

    const adminSim = await apiJson("/api/matches/demo/simulate", {
      method: "POST",
      token: adminToken,
      body: { action: "step", count: 1 },
    });
    assert.equal(adminSim.status, 200);
    assert.equal(adminSim.data.balls.length, 1);
  });

  it("4. Match retrieval and strictly increasing ball sequences via ?since=<seq>", async () => {
    const matchesRes = await apiJson("/api/matches");
    assert.equal(matchesRes.status, 200);
    const demo = matchesRes.data.matches.find((m: any) => m.matchId === "demo");
    assert.ok(demo);
    assert.equal(demo.status, "live");
    assert.ok(demo.lastSeq >= 9);

    const allBallsRes = await apiJson("/api/matches/demo/balls?since=0");
    assert.equal(allBallsRes.status, 200);
    const allBalls = allBallsRes.data.balls;
    assert.ok(allBalls.length >= 9);
    for (let i = 1; i < allBalls.length; i++) {
      assert.ok(allBalls[i].seq > allBalls[i - 1].seq, "seq must strictly increase");
    }

    const midSeq = allBalls[4].seq;
    const partialRes = await apiJson(`/api/matches/demo/balls?since=${midSeq}`);
    assert.equal(partialRes.status, 200);
    assert.equal(partialRes.data.balls.length, allBalls.length - 5);
    assert.equal(partialRes.data.balls[0].seq, midSeq + 1);
  });

  it("5. WebSocket live broadcast, missed-ball recovery, ordering, and zero duplicates", async () => {
    const beforeRes = await apiJson("/api/matches/demo/balls?since=0");
    const ballsBefore = beforeRes.data.balls;
    const latestSeq = ballsBefore[ballsBefore.length - 1].seq;
    const reconnectSince = latestSeq - 3;

    const receivedBalls: any[] = [];
    let snapshotReceived = false;

    const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=${reconnectSince}`);

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("WS catch-up timeout")), 5000);
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "ball") {
          receivedBalls.push(msg);
        } else if (msg.type === "snapshot") {
          snapshotReceived = true;
          clearTimeout(timeout);
          resolve();
        }
      });
      ws.on("error", reject);
    });

    assert.equal(snapshotReceived, true);
    assert.equal(receivedBalls.length, 3);
    assert.deepEqual(
      receivedBalls.map((m) => m.seq),
      [reconnectSince + 1, reconnectSince + 2, reconnectSince + 3]
    );

    // Trigger live delivery while connected and verify arrival within 1s
    const livePromise = new Promise<any>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Live WS ball timeout")), 1500);
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "ball") {
          clearTimeout(timeout);
          resolve(msg);
        }
      });
    });

    await apiJson("/api/matches/demo/simulate", {
      method: "POST",
      token: adminToken,
      body: { action: "step", count: 1 },
    });

    const liveMsg = await livePromise;
    assert.equal(liveMsg.type, "ball");
    assert.equal(liveMsg.seq, latestSeq + 1);
    ws.close();
  });

  it("6. Prediction submission, duplicate/race lock, over lock, scoring, and leaderboard", async () => {
    // Check prediction scoring helper math
    assert.equal(getBucketForRuns(0), "0-5");
    assert.equal(getBucketForRuns(5), "0-5");
    assert.equal(getBucketForRuns(6), "6-10");
    assert.equal(getBucketForRuns(10), "6-10");
    assert.equal(getBucketForRuns(11), "11+");
    assert.equal(calculatePredictionPoints("6-10", "6-10"), 10);
    assert.equal(calculatePredictionPoints("0-5", "6-10"), 3);
    assert.equal(calculatePredictionPoints("11+", "6-10"), 3);
    assert.equal(calculatePredictionPoints("0-5", "11+"), 0);

    const matchRes = await apiJson("/api/matches/demo");
    const match = matchRes.data.match;
    const lockedOver = match.lastStartedOver;
    const targetOver = match.nextPredictableOver;

    // Locked over (already started) MUST reject with 409
    const lockedRes = await apiJson("/api/matches/demo/predictions", {
      method: "POST",
      token: fanToken,
      body: { innings: match.currentInnings, over: lockedOver, bucket: "6-10" },
    });
    assert.equal(lockedRes.status, 409);

    // Concurrent race condition test for same user + same over -> only 1 succeeds
    const [raceA, raceB] = await Promise.all([
      apiJson("/api/matches/demo/predictions", {
        method: "POST",
        token: fanToken,
        body: { innings: match.currentInnings, over: targetOver, bucket: "6-10" },
      }),
      apiJson("/api/matches/demo/predictions", {
        method: "POST",
        token: fanToken,
        body: { innings: match.currentInnings, over: targetOver, bucket: "6-10" },
      }),
    ]);
    const statuses = [raceA.status, raceB.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    // Second fan predicts "0-5" for the same upcoming over
    const fan2Pred = await apiJson("/api/matches/demo/predictions", {
      method: "POST",
      token: fan2Token,
      body: { innings: match.currentInnings, over: targetOver, bucket: "0-5" },
    });
    assert.equal(fan2Pred.status, 201);

    // Advance simulator until targetOver completes
    let guard = 0;
    while (guard < 30) {
      guard++;
      const stepRes = await apiJson("/api/matches/demo/simulate", {
        method: "POST",
        token: adminToken,
        body: { action: "step", count: 1 },
      });
      const activeInn = stepRes.data.match.activeInnings;
      if (
        stepRes.data.match.currentInnings > match.currentInnings ||
        activeInn.completedOvers >= targetOver
      ) {
        break;
      }
    }

    // Verify predictions were scored and leaderboard reflects exact scoring math
    const overBalls = await Ball.find({
      matchId: "demo",
      cycleNumber: match.cycleNumber,
      innings: match.currentInnings,
      over: targetOver,
    }).lean();
    const overRuns = overBalls.reduce((s, b) => s + b.totalRuns, 0);
    const actualBucket = getBucketForRuns(overRuns);

    const lbRes = await apiJson("/api/matches/demo/leaderboard");
    assert.equal(lbRes.status, 200);
    assert.equal(lbRes.data.leaderboard.length, 2);

    const fan1Entry = lbRes.data.leaderboard.find((e: any) => e.userId === fanUserId);
    assert.ok(fan1Entry);
    assert.equal(fan1Entry.points, calculatePredictionPoints("6-10", actualBucket));
  });

  it("7. Fan chat auth, AI moderation (422), persistence, and rate limiting (5/10s -> 429)", async () => {
    chatRateLimiter.reset();

    const unauthChat = await apiJson("/api/matches/demo/chat", {
      method: "POST",
      body: { text: "Hello fans" },
    });
    assert.equal(unauthChat.status, 401);

    // Abusive message MUST return 422
    const abusiveRes = await apiJson("/api/matches/demo/chat", {
      method: "POST",
      token: fanToken,
      body: { text: "You are a fucking idiot, stfu!" },
    });
    assert.equal(abusiveRes.status, 422);

    // Wait: reset rate limiter so we test exact 5-message allowance cleanly
    chatRateLimiter.reset();

    for (let i = 1; i <= 5; i++) {
      const okRes = await apiJson("/api/matches/demo/chat", {
        method: "POST",
        token: fanToken,
        body: { text: `What a thrilling match delivery #${i}!` },
      });
      assert.equal(okRes.status, 201);
    }

    // 6th message within 10 seconds MUST return 429
    const limitedRes = await apiJson("/api/matches/demo/chat", {
      method: "POST",
      token: fanToken,
      body: { text: "Sixth message too fast!" },
    });
    assert.equal(limitedRes.status, 429);

    const chatHistory = await apiJson("/api/matches/demo/chat");
    assert.equal(chatHistory.status, 200);
    assert.equal(chatHistory.data.messages.length, 5);
  });

  it("8. Ask the Match grounds answers strictly in stored MongoDB stats", async () => {
    const matchRes = await apiJson("/api/matches/demo");
    const m = matchRes.data.match;
    const active = m.activeInnings;

    const scoreAsk = await apiJson("/api/matches/demo/ask", {
      method: "POST",
      body: { question: "How many runs have been scored and what is the current run rate?" },
    });
    assert.equal(scoreAsk.status, 200);
    assert.ok(scoreAsk.data.answer.includes(String(active.runs)));

    const wicketsAsk = await apiJson("/api/matches/demo/ask", {
      method: "POST",
      body: { question: "How many wickets have fallen?" },
    });
    assert.equal(wicketsAsk.status, 200);
    assert.ok(wicketsAsk.data.answer.includes(String(active.wickets)));

    const topAsk = await apiJson("/api/matches/demo/ask", {
      method: "POST",
      body: { question: "Who is the top scorer?" },
    });
    assert.equal(topAsk.status, 200);
    assert.ok(topAsk.data.answer.length > 10);

    const unknownAsk = await apiJson("/api/matches/demo/ask", {
      method: "POST",
      body: { question: "What is the weather humidity and who is the third umpire?" },
    });
    assert.equal(unknownAsk.status, 200);
    assert.match(unknownAsk.data.answer.toLowerCase(), /not available/);
  });

  it("9. Simulator runs continuously without duplicate timers when start() is called twice", async () => {
    const before = await apiJson("/api/matches/demo");
    const seqBefore = before.data.match.lastSeq;

    matchSimulator.start();
    matchSimulator.start(); // Calling twice should remain singleton

    await new Promise((resolve) => setTimeout(resolve, 3400));
    matchSimulator.stop();

    const after = await apiJson("/api/matches/demo");
    const seqAfter = after.data.match.lastSeq;
    assert.ok(seqAfter > seqBefore, "Auto-simulator should advance at least 1 delivery in ~3.4s");
    assert.ok(seqAfter <= seqBefore + 2, "Singleton guard prevents duplicate concurrent simulators");
  });

  it("10. CORS and WebSocket origin validation enforce Vercel production origin in production", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevClientUrl = process.env.CLIENT_URL;
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://krikbuzz-live-seven-gamma.vercel.app";

    try {
      const vercelOrigin = "https://krikbuzz-live-seven-gamma.vercel.app";
      const evilOrigin = "https://evil-attacker.example.com";

      const allowedPreflight = await fetch(`${baseUrl}/api/matches/demo/ask`, {
        method: "OPTIONS",
        headers: {
          Origin: vercelOrigin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "Content-Type, Authorization",
        },
      });
      assert.equal(allowedPreflight.status, 204);
      assert.equal(allowedPreflight.headers.get("access-control-allow-origin"), vercelOrigin);

      const blockedRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: evilOrigin },
      });
      assert.equal(blockedRes.headers.get("access-control-allow-origin"), null);

      // WebSocket with disallowed origin MUST fail upgrade with 403
      await assert.rejects(
        () =>
          new Promise<void>((resolve, reject) => {
            const badWs = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=0`, {
              headers: { Origin: evilOrigin },
            });
            badWs.on("open", () => {
              badWs.close();
              resolve();
            });
            badWs.on("unexpected-response", (_req, res) => {
              reject(new Error(`Rejected with status ${res.statusCode}`));
            });
            badWs.on("error", reject);
          }),
        /403/
      );

      // WebSocket with allowed Vercel origin succeeds and completes initial snapshot
      const goodWs = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=0`, {
        headers: { Origin: vercelOrigin },
      });
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("WS snapshot timeout")), 4000);
        goodWs.on("message", (raw) => {
          const msg = JSON.parse(raw.toString());
          if (msg.type === "snapshot") {
            clearTimeout(t);
            resolve();
          }
        });
        goodWs.on("error", reject);
      });
      goodWs.close();
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.CLIENT_URL = prevClientUrl;
    }
  });
});
