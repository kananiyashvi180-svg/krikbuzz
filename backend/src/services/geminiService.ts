import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env";
import { Ball, IBall } from "../models/Ball";
import { Commentary } from "../models/Commentary";
import { IInningsState, Match } from "../models/Match";
import { computeMatchStatsFromDB, GroundedMatchStats } from "./matchStatsService";
import { wsHub } from "./wsHub";

const GEMINI_MODEL = "gemini-2.5-flash";

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!env.geminiApiKey || env.geminiApiKey === "your-google-gemini-api-key") {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return cachedClient;
}

async function callGeminiWithTimeout(
  prompt: string,
  systemInstruction: string,
  timeoutMs = 4500,
  temperature = 0.2
): Promise<string | null> {
  const client = getGeminiClient();
  if (!client) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await Promise.race([
      client.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          temperature,
        },
      }),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => {
          reject(new Error("Gemini request timed out"));
        });
      }),
    ]);

    const text = response?.text?.trim();
    return text || null;
  } catch (err) {
    if (env.nodeEnv !== "test") {
      console.warn("Gemini fallback triggered:", (err as Error)?.message || err);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* -------------------------------------------------------------------------- */
/* 1. AI Ball Commentary                                                      */
/* -------------------------------------------------------------------------- */

export function buildFactualBallFallbackCommentary(ball: {
  oversDisplay: string;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: string;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string;
  dismissedBatter: string;
  battingTeam: string;
  scoreAfter: { runs: number; wickets: number };
}): string {
  const scoreStr = `${ball.battingTeam} ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`;
  if (ball.isWicket) {
    const reason = ball.wicketType ? ` (${ball.wicketType})` : "";
    return `${ball.oversDisplay}: WICKET! ${ball.bowler} dismisses ${ball.dismissedBatter || ball.batsman}${reason}. ${scoreStr}.`;
  }
  if (ball.extraType === "wide") {
    return `${ball.oversDisplay}: Wide ball from ${ball.bowler}, adding ${ball.totalRuns} extra run${ball.totalRuns === 1 ? "" : "s"}. ${scoreStr}.`;
  }
  if (ball.extraType === "noball") {
    return `${ball.oversDisplay}: No-ball by ${ball.bowler} to ${ball.batsman}, ${ball.totalRuns} total run${ball.totalRuns === 1 ? "" : "s"} added. ${scoreStr}.`;
  }
  if (ball.runs === 6) {
    return `${ball.oversDisplay}: SIX! ${ball.batsman} launches ${ball.bowler} over the rope for 6 runs! ${scoreStr}.`;
  }
  if (ball.runs === 4) {
    return `${ball.oversDisplay}: FOUR! ${ball.batsman} sends ${ball.bowler}'s delivery racing to the boundary. ${scoreStr}.`;
  }
  if (ball.runs === 0) {
    return `${ball.oversDisplay}: Dot ball — ${ball.bowler} keeps ${ball.batsman} quiet for 0 runs. ${scoreStr}.`;
  }
  return `${ball.oversDisplay}: ${ball.batsman} takes ${ball.runs} run${ball.runs === 1 ? "" : "s"} off ${ball.bowler}. ${scoreStr}.`;
}

export async function generateAndStoreBallCommentary(
  matchId: string,
  cycleNumber: number,
  ball: IBall
): Promise<void> {
  const fallbackText = buildFactualBallFallbackCommentary(ball);
  const ballFactPayload = {
    overAndBall: ball.oversDisplay,
    battingTeam: ball.battingTeam,
    bowlingTeam: ball.bowlingTeam,
    batsman: ball.batsman,
    bowler: ball.bowler,
    runsOffBat: ball.runs,
    extras: ball.extras,
    extraType: ball.extraType,
    totalRunsOnBall: ball.totalRuns,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType || null,
    dismissedBatter: ball.dismissedBatter || null,
    scoreAfter: `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`,
  };

  let finalCommentary = fallbackText;
  let source: "gemini" | "fallback" = "fallback";

  const aiText = await callGeminiWithTimeout(
    `Ball event JSON:\n${JSON.stringify(ballFactPayload)}`,
    "You are a live cricket broadcaster. Write ONE concise, vivid commentary sentence (max 22 words) describing ONLY this exact ball delivery. Use ONLY the names, numbers, and outcome in the JSON. Do NOT invent fielders, shot zones, ball speeds, or events not present in the JSON.",
    4000,
    0.4
  );

  if (aiText && aiText.length <= 240) {
    finalCommentary = aiText.replace(/^["']|["']$/g, "").trim();
    source = "gemini";
  }

  try {
    await Ball.updateOne(
      { matchId, seq: ball.seq },
      { $set: { aiCommentary: finalCommentary } }
    );

    await Commentary.findOneAndUpdate(
      { matchId, seq: ball.seq },
      {
        $set: {
          matchId,
          cycleNumber,
          seq: ball.seq,
          innings: ball.innings,
          over: ball.over,
          oversDisplay: ball.oversDisplay,
          text: finalCommentary,
          source,
          ballSummary: `${ball.oversDisplay} ${ball.bowler} to ${ball.batsman}: ${ball.isWicket ? "W" : ball.totalRuns}`,
        },
      },
      { upsert: true, new: true }
    );

    wsHub.broadcastEvent(matchId, {
      type: "commentary",
      matchId,
      seq: ball.seq,
      aiCommentary: finalCommentary,
      source,
    });
  } catch (err) {
    console.error("Failed to store AI commentary:", err);
  }
}

/* -------------------------------------------------------------------------- */
/* 2. AI Chat Moderation with Safe Fallback                                   */
/* -------------------------------------------------------------------------- */

const SEVERE_ABUSE_PATTERNS: RegExp[] = [
  /\b(f+u+c+k+|f+u+k+|fck|motherf|mf|b+i+t+c+h+|a+s+s+h+o+l+e+|b+a+s+t+a+r+d+|c+u+n+t+|d+i+c+k+h*e*a*d*|w+h+o+r+e+|s+l+u+t+|p+u+s+s+y+)\b/i,
  /\b(n+i+g+g+[ae]+r*|f+a+g+g*o*t*|r+e+t+a+r+d+(?:ed)?|k+i+k+e+|s+p+i+c+|c+h+i+n+k+)\b/i,
  /\b(c+h+u+t+i+y+a+|m+a+d+a+r+c+h+o+d+|b+h+e+n+c+h+o+d+|b+h+o+s+d+i+k+e+|g+a+n+d+u+|r+a+n+d+i+|h+a+r+a+m+i+)\b/i,
  /\b(kill\s+your\s*self|kys|go\s+die|hope\s+you\s+die|i\s+will\s+kill|shoot\s+you|bomb\s+the|rape\s+you)\b/i,
  /\b(stfu|gtfo|shut\s+the\s+f|eat\s+shit|piece\s+of\s+shit|bullshit)\b/i,
];

const SECONDARY_FALLBACK_PATTERNS: RegExp[] = [
  /\b(idiot|moron|stupid|dumbass|loser|scumbag|trash\s+human|pathetic\s+fool|shut\s+up\s+fool|hate\s+you)\b/i,
  /(https?:\/\/|www\.|bit\.ly\/|t\.me\/|tinyurl\.com\/)/i,
  /\b(free\s+crypto|whatsapp\s+me|dm\s+for\s+betting|fixed\s+match|betting\s+tips)\b/i,
  /(.)\1{11,}/i,
];

function normalizeForModeration(input: string): string {
  return input
    .toLowerCase()
    .replace(/@/g, "a")
    .replace(/0/g, "o")
    .replace(/[1!|]/g, "i")
    .replace(/3/g, "e")
    .replace(/[$5]/g, "s")
    .replace(/4/g, "a")
    .replace(/7/g, "t")
    .replace(/[*_.\-~]+/g, "");
}

export interface ModerationDecision {
  allowed: boolean;
  reason: string;
  source: "gemini" | "fallback";
}

export function runLocalFallbackModeration(text: string, strictMode = false): ModerationDecision {
  const trimmed = text.trim();
  const normalized = normalizeForModeration(trimmed);
  const collapsedSpaces = normalized.replace(/\s+/g, "");

  for (const pattern of SEVERE_ABUSE_PATTERNS) {
    if (pattern.test(trimmed) || pattern.test(normalized) || pattern.test(collapsedSpaces)) {
      return {
        allowed: false,
        reason: "Message contains abusive, hateful, or profane language",
        source: "fallback",
      };
    }
  }

  for (const pattern of SECONDARY_FALLBACK_PATTERNS) {
    if (pattern.test(trimmed) || pattern.test(normalized)) {
      return {
        allowed: false,
        reason: "Message violates fan chat community guidelines (harassment or spam)",
        source: "fallback",
      };
    }
  }

  // Strict fallback check when Gemini is unavailable: reject shouting hostility or suspicious symbols
  if (strictMode) {
    const lettersOnly = trimmed.replace(/[^a-zA-Z]/g, "");
    const upperOnly = trimmed.replace(/[^A-Z]/g, "");
    if (lettersOnly.length >= 12 && upperOnly.length / lettersOnly.length > 0.85 && /[!?]{2,}/.test(trimmed)) {
      return {
        allowed: false,
        reason: "Message flagged by fallback safety filter",
        source: "fallback",
      };
    }
  }

  return {
    allowed: true,
    reason: "Approved",
    source: "fallback",
  };
}

export async function moderateChatMessage(text: string): Promise<ModerationDecision> {
  // Always run deterministic safety pre-filter first
  const preCheck = runLocalFallbackModeration(text, false);
  if (!preCheck.allowed) {
    return preCheck;
  }

  const aiRaw = await callGeminiWithTimeout(
    `Evaluate this live cricket fan chat message for abuse, hate speech, harassment, profanity, threats, spam, or betting scams:\n"${text.replace(/"/g, '\\"')}"`,
    'Respond ONLY with raw valid JSON: {"allowed": true|false, "reason": "short reason"}. Allow normal excited cricket banter (e.g. "What a six!", "Great wicket!", "Smash it!"). Reject abusive, hateful, harassing, profane, threatening, or scam messages.',
    3500,
    0.0
  );

  if (aiRaw) {
    try {
      const jsonMatch = aiRaw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as { allowed?: unknown; reason?: unknown };
        if (typeof parsed.allowed === "boolean") {
          return {
            allowed: parsed.allowed,
            reason:
              typeof parsed.reason === "string" && parsed.reason.trim()
                ? parsed.reason.trim()
                : parsed.allowed
                  ? "Approved"
                  : "Flagged by AI moderation",
            source: "gemini",
          };
        }
      }
    } catch {
      // Fall through to strict local fallback
    }
  }

  // Gemini unavailable or unparseable -> safe strict fallback (never blindly allow-all)
  return runLocalFallbackModeration(text, true);
}

/* -------------------------------------------------------------------------- */
/* 3. Ask the Match (Strictly Grounded in MongoDB Stats)                      */
/* -------------------------------------------------------------------------- */

function buildGroundedFallbackAnswer(stats: GroundedMatchStats, question: string): string {
  const q = question.toLowerCase().trim();

  // Check if user asks about a specific player by name across innings
  const allBatters = stats.inningsBreakdown.flatMap((inn) =>
    inn.batsmen.map((b) => ({ ...b, team: inn.battingTeam, inningsNumber: inn.inningsNumber }))
  );
  const allBowlers = stats.inningsBreakdown.flatMap((inn) =>
    inn.bowlers.map((bw) => ({ ...bw, team: inn.bowlingTeam, inningsNumber: inn.inningsNumber }))
  );

  for (const batter of allBatters) {
    const parts = batter.name.toLowerCase().split(/\s+/);
    if (
      q.includes(batter.name.toLowerCase()) ||
      parts.some((p) => p.length >= 4 && new RegExp(`\\b${p}\\b`, "i").test(q))
    ) {
      const status = batter.isOut ? `out (${batter.dismissal || "dismissed"})` : "not out";
      return `${batter.name} (${batter.team}, Innings ${batter.inningsNumber}) has scored ${batter.runs} runs off ${batter.balls} balls (${batter.fours} fours, ${batter.sixes} sixes, SR ${batter.strikeRate}) and is ${status}.`;
    }
  }

  for (const bowler of allBowlers) {
    const parts = bowler.name.toLowerCase().split(/\s+/);
    if (
      q.includes(bowler.name.toLowerCase()) ||
      parts.some((p) => p.length >= 4 && new RegExp(`\\b${p}\\b`, "i").test(q))
    ) {
      return `${bowler.name} (${bowler.team}, Innings ${bowler.inningsNumber}) has figures of ${bowler.wickets}/${bowler.runsConceded} in ${bowler.overs} overs (Economy ${bowler.economy}).`;
    }
  }

  if (/(top\s*scorer|highest\s*run|most\s*runs|leading\s*scorer|best\s*batsman|best\s*batter)/.test(q)) {
    const top = stats.topScorerOverall || stats.topScorerCurrentInnings;
    if (!top) {
      return "No batter has scored runs in this match yet, so a top scorer is not available.";
    }
    const teamPart = "team" in top ? ` (${top.team})` : "";
    return `The top scorer is ${top.name}${teamPart} with ${top.runs} runs off ${top.balls} balls${top.isOut ? "" : " (not out)"}.`;
  }

  if (/(most\s*wickets|top\s*bowler|leading\s*wicket|best\s*bowler)/.test(q)) {
    if (!stats.topWicketTakerOverall) {
      return "No bowling figures have been recorded yet in this match.";
    }
    const bw = stats.topWicketTakerOverall;
    return `The leading bowler is ${bw.name} (${bw.team}) with ${bw.wickets} wicket${bw.wickets === 1 ? "" : "s"} for ${bw.runsConceded} runs in ${bw.overs} overs.`;
  }

  if (/(who\s+is\s+bowling|current\s+bowler|bowling\s+now|bowler)/.test(q)) {
    if (!stats.currentBowler) {
      return "Current bowler data is not available yet because no deliveries have been bowled.";
    }
    const cb = stats.currentBowler;
    return `${cb.name} is currently bowling (${cb.overs} overs, ${cb.runsConceded} runs conceded, ${cb.wickets} wicket${cb.wickets === 1 ? "" : "s"}, economy ${cb.economy}).`;
  }

  if (/(who\s+is\s+batting|current\s+batsm|on\s+strike|striker|non-?striker|crease)/.test(q)) {
    if (stats.currentBatsmen.length === 0) {
      return "Current batter data is not available right now.";
    }
    const list = stats.currentBatsmen
      .map((b) => `${b.name}${b.isStriker ? "*" : ""} (${b.runs} off ${b.balls} balls)`)
      .join(" and ");
    return `Currently at the crease for ${stats.currentBattingTeam}: ${list}.`;
  }

  if (/(run\s*rate|crr|rrr|required\s*rate)/.test(q)) {
    const reqPart =
      stats.requiredRunRate !== null && stats.target !== null
        ? ` The required run rate for the target of ${stats.target} is ${stats.requiredRunRate}.`
        : "";
    return `The current run rate is ${stats.runRate} runs per over (${stats.runs}/${stats.wickets} in ${stats.overs} overs).${reqPart}`;
  }

  if (/(how\s+many\s+overs|overs\s+completed|overs\s+bowled|what\s+over|current\s+over)/.test(q)) {
    return `${stats.completedOvers} full over${stats.completedOvers === 1 ? "" : "s"} have been completed in Innings ${stats.currentInnings} (current overs: ${stats.overs} of ${stats.oversPerInnings}).`;
  }

  if (/(how\s+many\s+wickets|wickets\s+have\s+fallen|wickets\s+lost|wickets\s+down)/.test(q)) {
    return `${stats.wickets} wicket${stats.wickets === 1 ? "" : "s"} ${stats.wickets === 1 ? "has" : "have"} fallen in the current innings (${stats.currentBattingTeam} are ${stats.runs}/${stats.wickets} in ${stats.overs} overs).`;
  }

  if (/(how\s+many\s+runs|total\s+runs|current\s+score|what\s+is\s+the\s+score|score)/.test(q)) {
    return `${stats.currentBattingTeam} have scored ${stats.runs} runs for ${stats.wickets} wicket${stats.wickets === 1 ? "" : "s"} in ${stats.overs} overs (run rate ${stats.runRate}).`;
  }

  if (/(target|need\s+to\s+win|chase)/.test(q)) {
    if (stats.target === null) {
      return `No target has been set yet because Innings 1 is still underway (${stats.currentBattingTeam} ${stats.runs}/${stats.wickets}).`;
    }
    const needed = Math.max(0, stats.target - stats.runs);
    return `The target is ${stats.target}. ${stats.currentBattingTeam} need ${needed} more run${needed === 1 ? "" : "s"} with ${10 - stats.wickets} wickets in hand.`;
  }

  if (/(last\s+ball|recent\s+ball|latest\s+ball)/.test(q)) {
    const last = stats.recentBalls[stats.recentBalls.length - 1];
    if (!last) {
      return "No balls have been recorded yet in this match.";
    }
    return `Latest delivery (${last.oversDisplay}): ${last.commentary}`;
  }

  if (/(status|result|who\s+won|winner|teams|venue|toss)/.test(q)) {
    const extra = stats.resultText ? ` Result: ${stats.resultText}.` : "";
    const toss = stats.tossText ? ` ${stats.tossText}.` : "";
    return `${stats.title} (${stats.series}) at ${stats.venue} is currently ${stats.status}. ${stats.scoreSummary}.${toss}${extra}`;
  }

  return "That information is not available in the stored match data. Try asking about the score, wickets, overs, run rate, top scorer, current batters, current bowler, or target.";
}

export async function answerMatchQuestion(matchId: string, question: string): Promise<string> {
  const stats = await computeMatchStatsFromDB(matchId);
  if (!stats) {
    throw new Error(`Match '${matchId}' not found`);
  }

  const aiAnswer = await callGeminiWithTimeout(
    `Verified Stored Match Data (from MongoDB):\n${JSON.stringify(stats, null, 2)}\n\nUser Question: ${question}`,
    "You are PITCHPULSE Ask the Match AI. Answer the user's question concisely using ONLY the verified JSON match statistics provided. NEVER invent player names, scores, wickets, overs, weather, umpires, or match outcomes. If the requested fact is absent or cannot be computed from the JSON, explicitly state that the data is not available in the stored match records.",
    5500,
    0.1
  );

  if (aiAnswer) {
    return aiAnswer;
  }

  return buildGroundedFallbackAnswer(stats, question);
}

/* -------------------------------------------------------------------------- */
/* 4. AI Innings Summary (3 Highlights)                                       */
/* -------------------------------------------------------------------------- */

export async function generateInningsHighlights(
  matchId: string,
  innings: IInningsState
): Promise<string[]> {
  const topBatter = [...innings.batsmen].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...innings.bowlers].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0];
  const oversStr = `${Math.floor(innings.balls / 6)}.${innings.balls % 6}`;

  const fallbackHighlights: string[] = [
    `${innings.battingTeam} posted ${innings.runs}/${innings.wickets} in ${oversStr} overs.`,
    topBatter && topBatter.runs > 0
      ? `${topBatter.name} led the batting with ${topBatter.runs} runs off ${topBatter.balls} balls.`
      : `${innings.bowlingTeam} kept the scoring disciplined throughout the innings.`,
    topBowler && (topBowler.wickets > 0 || topBowler.balls > 0)
      ? `${topBowler.name} anchored the attack with ${topBowler.wickets}/${topBowler.runsConceded}.`
      : `Extras contributed ${innings.wides + innings.noBalls} runs to the innings total.`,
  ];

  const payload = {
    battingTeam: innings.battingTeam,
    bowlingTeam: innings.bowlingTeam,
    runs: innings.runs,
    wickets: innings.wickets,
    overs: oversStr,
    topBatter: topBatter ? { name: topBatter.name, runs: topBatter.runs, balls: topBatter.balls } : null,
    topBowler: topBowler
      ? { name: topBowler.name, wickets: topBowler.wickets, runsConceded: topBowler.runsConceded }
      : null,
  };

  const aiRaw = await callGeminiWithTimeout(
    `Completed innings data:\n${JSON.stringify(payload)}`,
    'Return ONLY a JSON array of exactly 3 short highlight strings based strictly on the innings data provided: ["...", "...", "..."]. Do not invent any facts.',
    4000,
    0.2
  );

  let highlights = fallbackHighlights;
  if (aiRaw) {
    try {
      const match = aiRaw.match(/\[[\s\S]*\]/);
      if (match) {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr) && arr.length === 3 && arr.every((s) => typeof s === "string" && s.trim())) {
          highlights = arr.map((s) => s.trim());
        }
      }
    } catch {
      highlights = fallbackHighlights;
    }
  }

  await Match.updateOne(
    { matchId, "innings.inningsNumber": innings.inningsNumber },
    { $set: { "innings.$.highlights": highlights } }
  );

  wsHub.broadcastEvent(matchId, {
    type: "innings_summary",
    matchId,
    innings: innings.inningsNumber,
    highlights,
  });

  return highlights;
}
