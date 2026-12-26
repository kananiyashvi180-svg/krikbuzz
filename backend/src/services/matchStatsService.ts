import { Ball } from "../models/Ball";
import { IInningsState, IMatch, Match } from "../models/Match";

export function formatOvers(balls: number): string {
  const completed = Math.floor(balls / 6);
  const rem = balls % 6;
  return `${completed}.${rem}`;
}

export function calcRunRate(runs: number, balls: number): number {
  if (balls <= 0) return 0;
  return Number(((runs * 6) / balls).toFixed(2));
}

export function serializeInnings(inn: IInningsState, oversPerInnings: number) {
  const oversDisplay = formatOvers(inn.balls);
  const runRate = calcRunRate(inn.runs, inn.balls);
  const ballsRemaining = Math.max(0, oversPerInnings * 6 - inn.balls);
  const runsNeeded = inn.target ? Math.max(0, inn.target - inn.runs) : null;
  const requiredRunRate =
    inn.target && ballsRemaining > 0 && runsNeeded !== null && runsNeeded > 0
      ? Number(((runsNeeded * 6) / ballsRemaining).toFixed(2))
      : null;

  return {
    ...inn,
    overs: oversDisplay,
    completedOvers: Math.floor(inn.balls / 6),
    runRate,
    ballsRemaining,
    runsNeeded,
    requiredRunRate,
    batsmen: inn.batsmen.map((b) => ({
      ...b,
      strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
    })),
    bowlers: inn.bowlers.map((bw) => ({
      ...bw,
      overs: formatOvers(bw.balls),
      economy: bw.balls > 0 ? Number(((bw.runsConceded * 6) / bw.balls).toFixed(2)) : 0,
    })),
  };
}

export function serializeMatch(match: IMatch | Record<string, any>) {
  const plain = typeof match.toObject === "function" ? match.toObject() : { ...match };
  const oversPerInnings = Number(plain.oversPerInnings || 20);
  const inningsList: IInningsState[] = Array.isArray(plain.innings) ? plain.innings : [];
  const serializedInnings = inningsList.map((inn) => serializeInnings(inn, oversPerInnings));

  const currentInningsObj =
    serializedInnings.find((inn) => inn.inningsNumber === plain.currentInnings) ||
    serializedInnings[0] ||
    null;

  const lastStartedOver = Number(plain.lastStartedOver || 0);
  const nextPredictableOver =
    plain.status === "completed" || lastStartedOver >= oversPerInnings
      ? null
      : lastStartedOver + 1;

  return {
    id: plain.matchId,
    matchId: plain.matchId,
    title: plain.title,
    shortTitle: plain.shortTitle,
    series: plain.series,
    venue: plain.venue,
    format: plain.format,
    oversPerInnings,
    status: plain.status,
    isDemo: Boolean(plain.isDemo),
    isSimulationActive: Boolean(plain.isSimulationActive),
    cycleNumber: Number(plain.cycleNumber || 1),
    lastSeq: Number(plain.lastSeq || 0),
    currentInnings: Number(plain.currentInnings || 1),
    lastStartedOver,
    nextPredictableOver,
    tossText: plain.tossText || "",
    resultText: plain.resultText || "",
    teamA: plain.teamA,
    teamB: plain.teamB,
    innings: serializedInnings,
    activeInnings: currentInningsObj,
    updatedAt: plain.updatedAt,
  };
}

export interface GroundedMatchStats {
  matchId: string;
  title: string;
  series: string;
  venue: string;
  status: string;
  format: string;
  oversPerInnings: number;
  tossText: string;
  resultText: string;
  currentInnings: number;
  scoreSummary: string;
  currentBattingTeam: string | null;
  currentBowlingTeam: string | null;
  runs: number;
  wickets: number;
  overs: string;
  completedOvers: number;
  runRate: number;
  target: number | null;
  requiredRunRate: number | null;
  currentBatsmen: Array<{
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    isStriker: boolean;
  }>;
  currentBowler: {
    name: string;
    overs: string;
    runsConceded: number;
    wickets: number;
    economy: number;
  } | null;
  topScorerCurrentInnings: {
    name: string;
    runs: number;
    balls: number;
    isOut: boolean;
  } | null;
  topScorerOverall: {
    name: string;
    team: string;
    innings: number;
    runs: number;
    balls: number;
    isOut: boolean;
  } | null;
  topWicketTakerOverall: {
    name: string;
    team: string;
    innings: number;
    wickets: number;
    runsConceded: number;
    overs: string;
  } | null;
  inningsBreakdown: Array<{
    inningsNumber: number;
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    completedOvers: number;
    runRate: number;
    target: number | null;
    extras: { wides: number; noBalls: number; total: number };
    batsmen: Array<{
      name: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOut: boolean;
      dismissal: string;
    }>;
    bowlers: Array<{
      name: string;
      overs: string;
      runsConceded: number;
      wickets: number;
      economy: number;
      wides: number;
      noBalls: number;
    }>;
    highlights: string[];
  }>;
  recentBalls: Array<{
    seq: number;
    oversDisplay: string;
    batsman: string;
    bowler: string;
    totalRuns: number;
    isWicket: boolean;
    extraType: string;
    commentary: string;
  }>;
  totalBallsRecordedInCycle: number;
}

export async function computeMatchStatsFromDB(matchId: string): Promise<GroundedMatchStats | null> {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) return null;

  const balls = await Ball.find({
    matchId,
    cycleNumber: match.cycleNumber,
  })
    .sort({ seq: 1 })
    .lean();

  // Re-aggregate directly from Ball records for strict verification, joined with Match roster metadata
  const serialized = serializeMatch(match);
  const active = serialized.activeInnings;

  const totalBallsByInnings = new Map<number, typeof balls>();
  for (const ball of balls) {
    const arr = totalBallsByInnings.get(ball.innings) || [];
    arr.push(ball);
    totalBallsByInnings.set(ball.innings, arr);
  }

  let topScorerOverall: GroundedMatchStats["topScorerOverall"] = null;
  let topWicketTakerOverall: GroundedMatchStats["topWicketTakerOverall"] = null;

  const inningsBreakdown: GroundedMatchStats["inningsBreakdown"] = serialized.innings.map((inn) => {
    const innBalls = totalBallsByInnings.get(inn.inningsNumber) || [];
    // Verify runs/wickets/legal balls directly from stored Ball documents if balls exist
    const computedRuns = innBalls.length > 0 ? innBalls.reduce((s, b) => s + b.totalRuns, 0) : inn.runs;
    const computedWickets = innBalls.length > 0 ? innBalls.filter((b) => b.isWicket).length : inn.wickets;
    const computedLegalBalls =
      innBalls.length > 0 ? innBalls.filter((b) => b.isLegal).length : inn.balls;

    for (const batter of inn.batsmen) {
      if (
        !topScorerOverall ||
        batter.runs > topScorerOverall.runs ||
        (batter.runs === topScorerOverall.runs && batter.balls < topScorerOverall.balls)
      ) {
        if (batter.balls > 0 || batter.runs > 0) {
          topScorerOverall = {
            name: batter.name,
            team: inn.battingTeam,
            innings: inn.inningsNumber,
            runs: batter.runs,
            balls: batter.balls,
            isOut: batter.isOut,
          };
        }
      }
    }

    for (const bowler of inn.bowlers) {
      if (
        !topWicketTakerOverall ||
        bowler.wickets > topWicketTakerOverall.wickets ||
        (bowler.wickets === topWicketTakerOverall.wickets &&
          bowler.runsConceded < topWicketTakerOverall.runsConceded)
      ) {
        if (bowler.balls > 0 || bowler.wickets > 0) {
          topWicketTakerOverall = {
            name: bowler.name,
            team: inn.bowlingTeam,
            innings: inn.inningsNumber,
            wickets: bowler.wickets,
            runsConceded: bowler.runsConceded,
            overs: bowler.overs,
          };
        }
      }
    }

    return {
      inningsNumber: inn.inningsNumber,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.bowlingTeam,
      runs: computedRuns,
      wickets: computedWickets,
      overs: formatOvers(computedLegalBalls),
      completedOvers: Math.floor(computedLegalBalls / 6),
      runRate: calcRunRate(computedRuns, computedLegalBalls),
      target: inn.target,
      extras: {
        wides: inn.wides,
        noBalls: inn.noBalls,
        total: inn.wides + inn.noBalls,
      },
      batsmen: inn.batsmen
        .filter((b) => b.balls > 0 || b.isStriker || b.isNonStriker || b.isOut)
        .map((b) => ({
          name: b.name,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          strikeRate: b.strikeRate,
          isOut: b.isOut,
          dismissal: b.dismissal,
        })),
      bowlers: inn.bowlers
        .filter((bw) => bw.balls > 0 || bw.wides > 0 || bw.noBalls > 0 || bw.isCurrent)
        .map((bw) => ({
          name: bw.name,
          overs: bw.overs,
          runsConceded: bw.runsConceded,
          wickets: bw.wickets,
          economy: bw.economy,
          wides: bw.wides,
          noBalls: bw.noBalls,
        })),
      highlights: inn.highlights || [],
    };
  });

  const activeBreakdown =
    inningsBreakdown.find((i) => i.inningsNumber === serialized.currentInnings) || inningsBreakdown[0];

  const activeTopScorer = active
    ? [...active.batsmen]
        .filter((b) => b.balls > 0 || b.runs > 0)
        .sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null
    : null;

  const currentBatsmen = active
    ? active.batsmen
        .filter((b) => (b.isStriker || b.isNonStriker) && !b.isOut)
        .map((b) => ({
          name: b.name,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          strikeRate: b.strikeRate,
          isStriker: b.isStriker,
        }))
    : [];

  const currentBowlerObj = active?.bowlers.find((bw) => bw.isCurrent) || null;
  const lastBall = balls[balls.length - 1];

  const currentBowler = currentBowlerObj
    ? {
        name: currentBowlerObj.name,
        overs: currentBowlerObj.overs,
        runsConceded: currentBowlerObj.runsConceded,
        wickets: currentBowlerObj.wickets,
        economy: currentBowlerObj.economy,
      }
    : lastBall
      ? {
          name: lastBall.bowler,
          overs: "0.0",
          runsConceded: 0,
          wickets: 0,
          economy: 0,
        }
      : null;

  const recentBalls = balls.slice(-8).map((b) => ({
    seq: b.seq,
    oversDisplay: b.oversDisplay,
    batsman: b.batsman,
    bowler: b.bowler,
    totalRuns: b.totalRuns,
    isWicket: b.isWicket,
    extraType: b.extraType,
    commentary: b.commentary,
  }));

  const runs = activeBreakdown ? activeBreakdown.runs : 0;
  const wickets = activeBreakdown ? activeBreakdown.wickets : 0;
  const overs = activeBreakdown ? activeBreakdown.overs : "0.0";
  const runRate = activeBreakdown ? activeBreakdown.runRate : 0;

  return {
    matchId: serialized.matchId,
    title: serialized.title,
    series: serialized.series,
    venue: serialized.venue,
    status: serialized.status,
    format: serialized.format,
    oversPerInnings: serialized.oversPerInnings,
    tossText: serialized.tossText,
    resultText: serialized.resultText,
    currentInnings: serialized.currentInnings,
    scoreSummary: activeBreakdown
      ? `${activeBreakdown.battingTeam} ${runs}/${wickets} (${overs} ov, RR ${runRate})`
      : "Match has not started",
    currentBattingTeam: activeBreakdown?.battingTeam || null,
    currentBowlingTeam: activeBreakdown?.bowlingTeam || null,
    runs,
    wickets,
    overs,
    completedOvers: activeBreakdown?.completedOvers || 0,
    runRate,
    target: active?.target || null,
    requiredRunRate: active?.requiredRunRate || null,
    currentBatsmen,
    currentBowler,
    topScorerCurrentInnings: activeTopScorer
      ? {
          name: activeTopScorer.name,
          runs: activeTopScorer.runs,
          balls: activeTopScorer.balls,
          isOut: activeTopScorer.isOut,
        }
      : null,
    topScorerOverall,
    topWicketTakerOverall,
    inningsBreakdown,
    recentBalls,
    totalBallsRecordedInCycle: balls.length,
  };
}
