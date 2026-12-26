import { HttpError } from "../middleware/errorHandler";
import { Ball, ExtraType } from "../models/Ball";
import { IInningsState, IMatch, ITeamInfo, Match } from "../models/Match";
import {
  buildFactualBallFallbackCommentary,
  generateAndStoreBallCommentary,
  generateInningsHighlights,
} from "./geminiService";
import { calcRunRate, formatOvers, serializeMatch } from "./matchStatsService";
import { scorePredictionsForOver } from "./predictionService";
import { wsHub } from "./wsHub";

const TEAM_MUMBAI: ITeamInfo = {
  name: "Mumbai Titans",
  shortName: "MT",
  color: "#00b4ff",
  players: [
    { name: "Rohit Verma", role: "batter" },
    { name: "Shubman Gillan", role: "batter" },
    { name: "Suryakumar Rao", role: "batter" },
    { name: "Tilak Nair", role: "batter" },
    { name: "Ishan Deshmukh", role: "keeper" },
    { name: "Hardik Joshi", role: "allrounder" },
    { name: "Ravindra Iyer", role: "allrounder" },
    { name: "Axar Patelkar", role: "allrounder" },
    { name: "Jasprit Kulkarni", role: "bowler" },
    { name: "Kuldeep Chahal", role: "bowler" },
    { name: "Arshdeep Singhania", role: "bowler" },
  ],
};

const TEAM_BENGALURU: ITeamInfo = {
  name: "Bengaluru Strikers",
  shortName: "BS",
  color: "#38bdf8",
  players: [
    { name: "Virat Menon", role: "batter" },
    { name: "Yashasvi Khanna", role: "batter" },
    { name: "Rajat Kapoor", role: "batter" },
    { name: "Sanju Krishnan", role: "keeper" },
    { name: "Rinku Sharma", role: "batter" },
    { name: "Shivam Malhotra", role: "allrounder" },
    { name: "Washington Hegde", role: "allrounder" },
    { name: "Bhuvneshwar Shetty", role: "bowler" },
    { name: "Mohammed Sirajuddin", role: "bowler" },
    { name: "Yuzvendra Bhat", role: "bowler" },
    { name: "Mayank Sen", role: "bowler" },
  ],
};

const TEAM_CHENNAI: ITeamInfo = {
  name: "Chennai Royals",
  shortName: "CR",
  color: "#60a5fa",
  players: [
    { name: "Ruturaj Sundar", role: "batter" },
    { name: "Devon Fernandes", role: "batter" },
    { name: "Ajinkya Sawant", role: "batter" },
    { name: "Dhruv Vaidya", role: "keeper" },
    { name: "Sameer Rizvi", role: "batter" },
    { name: "Ravichandran Mani", role: "allrounder" },
    { name: "Deepak Thakur", role: "bowler" },
    { name: "Tushar Gokhale", role: "bowler" },
    { name: "Matheesha Perera", role: "bowler" },
    { name: "Varun Chakravarthy", role: "bowler" },
    { name: "Mukesh Chaudhary", role: "bowler" },
  ],
};

const TEAM_KOLKATA: ITeamInfo = {
  name: "Kolkata Knights",
  shortName: "KK",
  color: "#818cf8",
  players: [
    { name: "Shreyas Dutta", role: "batter" },
    { name: "Phil Clarkson", role: "keeper" },
    { name: "Nitish Banerjee", role: "batter" },
    { name: "Venkatesh Bose", role: "allrounder" },
    { name: "Andre Brooks", role: "allrounder" },
    { name: "Ramandeep Bedi", role: "allrounder" },
    { name: "Sunil Narayanan", role: "bowler" },
    { name: "Harshit Tyagi", role: "bowler" },
    { name: "Vaibhav Mishra", role: "bowler" },
    { name: "Suyash Gupta", role: "bowler" },
    { name: "Umran Malikar", role: "bowler" },
  ],
};

function createInitialInnings(
  inningsNumber: 1 | 2,
  battingTeam: ITeamInfo,
  bowlingTeam: ITeamInfo,
  target: number | null
): IInningsState {
  const bowlingUnit = bowlingTeam.players.filter(
    (p) => p.role === "bowler" || p.role === "allrounder"
  );
  const bowlersList = bowlingUnit.length >= 5 ? bowlingUnit : bowlingTeam.players.slice(-5);

  return {
    inningsNumber,
    battingTeam: battingTeam.name,
    battingShortName: battingTeam.shortName,
    bowlingTeam: bowlingTeam.name,
    bowlingShortName: bowlingTeam.shortName,
    runs: 0,
    wickets: 0,
    balls: 0,
    wides: 0,
    noBalls: 0,
    target,
    batsmen: battingTeam.players.map((player, index) => ({
      name: player.name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: "",
      isStriker: index === 0,
      isNonStriker: index === 1,
    })),
    bowlers: bowlersList.map((player, index) => ({
      name: player.name,
      balls: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      maidens: 0,
      currentOverRuns: 0,
      isCurrent: index === 0,
    })),
    fallOfWickets: [],
    highlights: [],
    completed: false,
  };
}

interface DeliveryOutcome {
  runs: number;
  extras: number;
  extraType: ExtraType;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string;
}

function generateDeliveryOutcome(innings: IInningsState, oversPerInnings: number): DeliveryOutcome {
  const completedOvers = Math.floor(innings.balls / 6);
  const isDeathOvers = completedOvers >= Math.max(1, oversPerInnings - 4);
  const r = Math.random();

  // Slightly higher boundary & wicket rates in death overs
  if (r < 0.025) {
    return { runs: 0, extras: 1, extraType: "wide", isLegal: false, isWicket: false, wicketType: "" };
  }
  if (r < 0.04) {
    const nbRuns = Math.random() < 0.25 ? 4 : Math.random() < 0.5 ? 1 : 0;
    return {
      runs: nbRuns,
      extras: 1,
      extraType: "noball",
      isLegal: false,
      isWicket: false,
      wicketType: "",
    };
  }
  if (r < (isDeathOvers ? 0.095 : 0.082)) {
    const wicketTypes = ["caught", "bowled", "lbw", "caught behind", "run out"];
    const wicketType = wicketTypes[Math.floor(Math.random() * wicketTypes.length)];
    return { runs: 0, extras: 0, extraType: "none", isLegal: true, isWicket: true, wicketType };
  }
  if (r < (isDeathOvers ? 0.31 : 0.37)) {
    return { runs: 0, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: "" };
  }
  if (r < 0.70) {
    return { runs: 1, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: "" };
  }
  if (r < 0.81) {
    return { runs: 2, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: "" };
  }
  if (r < 0.83) {
    return { runs: 3, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: "" };
  }
  if (r < (isDeathOvers ? 0.93 : 0.945)) {
    return { runs: 4, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: "" };
  }
  return { runs: 6, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: "" };
}

class MatchSimulatorService {
  private timer: NodeJS.Timeout | null = null;
  private started = false;
  private tickInProgress = false;
  private matchQueues = new Map<string, Promise<unknown>>();

  private enqueueMatchAction<T>(matchId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.matchQueues.get(matchId) || Promise.resolve();
    const next = prev.then(fn, fn);
    this.matchQueues.set(
      matchId,
      next.catch(() => undefined)
    );
    return next;
  }

  async ensureMatchesSeeded(): Promise<void> {
    const existingDemo = await Match.findOne({ matchId: "demo" });
    if (!existingDemo) {
      const createdDemo = await Match.create({
        matchId: "demo",
        title: `${TEAM_MUMBAI.name} vs ${TEAM_BENGALURU.name}`,
        shortTitle: `${TEAM_MUMBAI.shortName} vs ${TEAM_BENGALURU.shortName}`,
        series: "PitchPulse Premier T20",
        venue: "Wankhede Electric Arena, Mumbai",
        format: "T20",
        oversPerInnings: 20,
        status: "live",
        isDemo: true,
        isSimulationActive: true,
        cycleNumber: 1,
        lastSeq: 0,
        currentInnings: 1,
        lastStartedOver: 0,
        tossText: `${TEAM_MUMBAI.name} won the toss and elected to bat first`,
        resultText: "",
        teamA: TEAM_MUMBAI,
        teamB: TEAM_BENGALURU,
        innings: [
          createInitialInnings(1, TEAM_MUMBAI, TEAM_BENGALURU, null),
          createInitialInnings(2, TEAM_BENGALURU, TEAM_MUMBAI, null),
        ],
      });

      // Seed 8 initial balls (1.2 overs) so first visit immediately shows rich scoreboard & stats
      for (let i = 0; i < 8; i++) {
        await this.simulateSingleDelivery(createdDemo.matchId, { skipAsyncAi: true });
      }
    } else if (!existingDemo.isSimulationActive) {
      await Match.updateOne({ matchId: "demo" }, { $set: { isSimulationActive: true } });
    }

    const existingSecond = await Match.findOne({ matchId: "cr-kk-t20" });
    if (!existingSecond) {
      await Match.create({
        matchId: "cr-kk-t20",
        title: `${TEAM_CHENNAI.name} vs ${TEAM_KOLKATA.name}`,
        shortTitle: `${TEAM_CHENNAI.shortName} vs ${TEAM_KOLKATA.shortName}`,
        series: "PitchPulse Premier T20",
        venue: "Chepauk Floodlight Stadium, Chennai",
        format: "T20",
        oversPerInnings: 20,
        status: "upcoming",
        isDemo: false,
        isSimulationActive: false,
        cycleNumber: 1,
        lastSeq: 0,
        currentInnings: 1,
        lastStartedOver: 0,
        tossText: "Toss scheduled 15 minutes before first ball",
        resultText: "",
        teamA: TEAM_CHENNAI,
        teamB: TEAM_KOLKATA,
        innings: [
          createInitialInnings(1, TEAM_CHENNAI, TEAM_KOLKATA, null),
          createInitialInnings(2, TEAM_KOLKATA, TEAM_CHENNAI, null),
        ],
      });
    }
  }

  start(): void {
    if (this.started) return;
    this.started = true;

    this.timer = setInterval(() => {
      if (this.tickInProgress) return;
      this.tickInProgress = true;
      void this.tickActiveMatches().finally(() => {
        this.tickInProgress = false;
      });
    }, 3000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.started = false;
  }

  private async tickActiveMatches(): Promise<void> {
    try {
      const activeMatches = await Match.find({
        $or: [
          { matchId: "demo", isSimulationActive: true },
          { isSimulationActive: true, status: { $in: ["live", "innings_break"] } },
        ],
      })
        .select("matchId")
        .lean();

      for (const m of activeMatches) {
        await this.simulateSingleDelivery(m.matchId);
      }
    } catch (err) {
      console.error("Simulator tick error:", err);
    }
  }

  async simulateStep(
    matchId: string,
    options: { action?: "step" | "start" | "pause" | "reset"; count?: number } = {}
  ) {
    const action = options.action || "step";

    if (action === "pause") {
      const match = await Match.findOneAndUpdate(
        { matchId },
        { $set: { isSimulationActive: false } },
        { new: true }
      );
      if (!match) throw new HttpError(404, `Match '${matchId}' not found`);
      const serialized = serializeMatch(match);
      wsHub.broadcastEvent(matchId, { type: "snapshot", matchId, match: serialized });
      return { action, match: serialized, balls: [] };
    }

    if (action === "start") {
      const match = await Match.findOneAndUpdate(
        { matchId },
        { $set: { isSimulationActive: true, status: "live" } },
        { new: true }
      );
      if (!match) throw new HttpError(404, `Match '${matchId}' not found`);
      const serialized = serializeMatch(match);
      wsHub.broadcastEvent(matchId, { type: "snapshot", matchId, match: serialized });
      return { action, match: serialized, balls: [] };
    }

    if (action === "reset") {
      return this.enqueueMatchAction(matchId, async () => {
        const match = await Match.findOne({ matchId });
        if (!match) throw new HttpError(404, `Match '${matchId}' not found`);
        this.resetMatchCycle(match);
        await match.save();
        const serialized = serializeMatch(match);
        wsHub.broadcastEvent(matchId, { type: "snapshot", matchId, match: serialized });
        return { action, match: serialized, balls: [] };
      });
    }

    const count = Math.min(30, Math.max(1, Number(options.count || 1)));
    const simulatedBalls = [];
    for (let i = 0; i < count; i++) {
      const res = await this.simulateSingleDelivery(matchId);
      if (res.ball) {
        simulatedBalls.push(res.ball);
      }
    }

    const latestMatch = await Match.findOne({ matchId }).lean();
    if (!latestMatch) throw new HttpError(404, `Match '${matchId}' not found`);
    return {
      action: "step",
      match: serializeMatch(latestMatch),
      balls: simulatedBalls,
    };
  }

  private resetMatchCycle(match: IMatch): void {
    const nextCycle = (match.cycleNumber || 1) + 1;
    const swapOrder = nextCycle % 2 === 0;
    const firstBat = swapOrder ? match.teamB : match.teamA;
    const secondBat = swapOrder ? match.teamA : match.teamB;

    match.cycleNumber = nextCycle;
    match.status = "live";
    match.currentInnings = 1;
    match.lastStartedOver = 0;
    match.resultText = "";
    match.tossText = `${firstBat.name} won the toss and elected to bat first`;
    match.innings = [
      createInitialInnings(1, firstBat, secondBat, null),
      createInitialInnings(2, secondBat, firstBat, null),
    ];
  }

  async simulateSingleDelivery(
    matchId: string,
    opts: { skipAsyncAi?: boolean } = {}
  ): Promise<{ ball: Record<string, unknown> | null; match: Record<string, unknown> }> {
    return this.enqueueMatchAction(matchId, async () => {
      const match = await Match.findOne({ matchId });
      if (!match) {
        throw new HttpError(404, `Match '${matchId}' not found`);
      }

      if (match.status === "upcoming") {
        match.status = "live";
      }

      if (match.status === "completed") {
        if (match.isDemo) {
          this.resetMatchCycle(match);
        } else {
          return { ball: null, match: serializeMatch(match) };
        }
      }

      if (match.status === "innings_break") {
        match.status = "live";
        match.currentInnings = 2;
        match.lastStartedOver = 0;
      }

      let activeInnings = match.innings.find((i) => i.inningsNumber === match.currentInnings);
      if (!activeInnings) {
        throw new HttpError(500, "Match innings state is missing");
      }

      if (activeInnings.completed && match.currentInnings === 1) {
        match.currentInnings = 2;
        match.lastStartedOver = 0;
        activeInnings = match.innings.find((i) => i.inningsNumber === 2)!;
        activeInnings.target = match.innings[0].runs + 1;
      }

      // Ensure striker, non-striker, and bowler exist
      let striker = activeInnings.batsmen.find((b) => b.isStriker && !b.isOut);
      let nonStriker = activeInnings.batsmen.find((b) => b.isNonStriker && !b.isOut);
      if (!striker) {
        const nextBat = activeInnings.batsmen.find((b) => !b.isOut && !b.isNonStriker);
        if (nextBat) {
          nextBat.isStriker = true;
          striker = nextBat;
        }
      }
      if (!nonStriker) {
        const nextBat = activeInnings.batsmen.find((b) => !b.isOut && !b.isStriker);
        if (nextBat) {
          nextBat.isNonStriker = true;
          nonStriker = nextBat;
        }
      }
      let currentBowler = activeInnings.bowlers.find((bw) => bw.isCurrent);
      if (!currentBowler && activeInnings.bowlers.length > 0) {
        activeInnings.bowlers[0].isCurrent = true;
        currentBowler = activeInnings.bowlers[0];
      }

      if (!striker || !nonStriker || !currentBowler) {
        throw new HttpError(500, "Unable to locate active batters or bowler");
      }

      const outcome = generateDeliveryOutcome(activeInnings, match.oversPerInnings);
      const totalRuns = outcome.runs + outcome.extras;
      const seq = (match.lastSeq || 0) + 1;

      const ballsBefore = activeInnings.balls;
      const overNumber = Math.floor(ballsBefore / 6) + 1;
      const ballInOver = (ballsBefore % 6) + 1;

      if (outcome.isLegal) {
        activeInnings.balls += 1;
        currentBowler.balls += 1;
        striker.balls += 1;
      } else if (outcome.extraType === "noball") {
        striker.balls += 1;
        activeInnings.noBalls += 1;
        currentBowler.noBalls += 1;
      } else if (outcome.extraType === "wide") {
        activeInnings.wides += 1;
        currentBowler.wides += 1;
      }

      activeInnings.runs += totalRuns;
      currentBowler.runsConceded += totalRuns;
      currentBowler.currentOverRuns += totalRuns;

      if (outcome.runs > 0) {
        striker.runs += outcome.runs;
        if (outcome.runs === 4) striker.fours += 1;
        if (outcome.runs === 6) striker.sixes += 1;
      }

      let dismissedBatterName = "";
      if (outcome.isWicket) {
        activeInnings.wickets += 1;
        if (outcome.wicketType !== "run out") {
          currentBowler.wickets += 1;
        }
        striker.isOut = true;
        striker.isStriker = false;
        dismissedBatterName = striker.name;

        const fielders = (
          activeInnings.inningsNumber === 1 ? match.teamB.players : match.teamA.players
        ).map((p) => p.name);
        const fielder = fielders[Math.floor(Math.random() * fielders.length)] || "Sub";

        if (outcome.wicketType === "bowled") {
          striker.dismissal = `b ${currentBowler.name}`;
        } else if (outcome.wicketType === "lbw") {
          striker.dismissal = `lbw b ${currentBowler.name}`;
        } else if (outcome.wicketType === "run out") {
          striker.dismissal = `run out (${fielder})`;
        } else {
          striker.dismissal = `c ${fielder} b ${currentBowler.name}`;
        }

        activeInnings.fallOfWickets.push({
          wicketNumber: activeInnings.wickets,
          score: activeInnings.runs,
          over: formatOvers(activeInnings.balls),
          batter: striker.name,
        });

        // Bring in next batter if wickets < 10
        if (activeInnings.wickets < 10) {
          const incoming = activeInnings.batsmen.find(
            (b) => !b.isOut && !b.isStriker && !b.isNonStriker
          );
          if (incoming) {
            incoming.isStriker = true;
          }
        }
      } else if (outcome.runs % 2 === 1) {
        // Odd runs rotate strike
        striker.isStriker = false;
        striker.isNonStriker = true;
        nonStriker.isNonStriker = false;
        nonStriker.isStriker = true;
      }

      const oversDisplay = formatOvers(activeInnings.balls);
      const runRate = calcRunRate(activeInnings.runs, activeInnings.balls);
      const scoreAfter = {
        runs: activeInnings.runs,
        wickets: activeInnings.wickets,
        overs: oversDisplay,
        balls: activeInnings.balls,
        runRate,
      };

      const factualCommentary = buildFactualBallFallbackCommentary({
        oversDisplay,
        batsman: striker.name,
        bowler: currentBowler.name,
        runs: outcome.runs,
        extras: outcome.extras,
        extraType: outcome.extraType,
        totalRuns,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType,
        dismissedBatter: dismissedBatterName,
        battingTeam: activeInnings.battingShortName,
        scoreAfter,
      });

      const overFinished = outcome.isLegal && activeInnings.balls % 6 === 0;
      const maxBalls = match.oversPerInnings * 6;
      const targetChased =
        activeInnings.inningsNumber === 2 &&
        activeInnings.target !== null &&
        activeInnings.runs >= activeInnings.target;
      const inningsEnded =
        activeInnings.wickets >= 10 || activeInnings.balls >= maxBalls || targetChased;

      if (overFinished) {
        if (currentBowler.currentOverRuns === 0) {
          currentBowler.maidens += 1;
        }
        currentBowler.currentOverRuns = 0;

        if (!inningsEnded) {
          // Rotate strike at end of over
          const activeS = activeInnings.batsmen.find((b) => b.isStriker && !b.isOut);
          const activeNS = activeInnings.batsmen.find((b) => b.isNonStriker && !b.isOut);
          if (activeS && activeNS) {
            activeS.isStriker = false;
            activeS.isNonStriker = true;
            activeNS.isNonStriker = false;
            activeNS.isStriker = true;
          }

          // Select next bowler (not the same bowler for consecutive overs)
          currentBowler.isCurrent = false;
          const candidates = activeInnings.bowlers.filter((bw) => bw.name !== currentBowler!.name);
          const nextBowler =
            candidates.sort((a, b) => a.balls - b.balls)[0] || activeInnings.bowlers[0];
          if (nextBowler) {
            nextBowler.isCurrent = true;
          }
        }
      }

      match.lastSeq = seq;
      match.lastStartedOver = Math.max(match.lastStartedOver || 0, overNumber);

      if (inningsEnded) {
        activeInnings.completed = true;
        if (activeInnings.inningsNumber === 1) {
          const secondInnings = match.innings.find((i) => i.inningsNumber === 2);
          if (secondInnings) {
            secondInnings.target = activeInnings.runs + 1;
          }
          match.status = "innings_break";
        } else {
          const inn1 = match.innings[0];
          const inn2 = activeInnings;
          if (inn2.runs >= (inn2.target || inn1.runs + 1)) {
            match.resultText = `${inn2.battingTeam} won by ${10 - inn2.wickets} wickets`;
          } else if (inn2.runs === inn1.runs) {
            match.resultText = "Match Tied";
          } else {
            match.resultText = `${inn1.battingTeam} won by ${inn1.runs - inn2.runs} runs`;
          }
          match.status = "completed";
        }
      }

      // 1. Persist Ball and Match BEFORE broadcasting over WebSocket
      const ballDoc = await Ball.create({
        matchId,
        cycleNumber: match.cycleNumber,
        seq,
        innings: activeInnings.inningsNumber,
        over: overNumber,
        ballInOver,
        oversDisplay,
        battingTeam: activeInnings.battingTeam,
        bowlingTeam: activeInnings.bowlingTeam,
        batsman: striker.name,
        nonStriker: nonStriker.name,
        bowler: currentBowler.name,
        runs: outcome.runs,
        extras: outcome.extras,
        extraType: outcome.extraType,
        totalRuns,
        isLegal: outcome.isLegal,
        isBoundary: outcome.runs === 4,
        isSix: outcome.runs === 6,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType,
        dismissedBatter: dismissedBatterName,
        scoreAfter,
        commentary: factualCommentary,
        aiCommentary: opts.skipAsyncAi ? factualCommentary : "",
      });

      await match.save();

      const serializedMatch = serializeMatch(match);
      const ballObj = ballDoc.toObject() as unknown as Record<string, unknown>;

      // 2. Broadcast ball immediately after persistence
      wsHub.broadcastBall(matchId, {
        type: "ball",
        seq,
        matchId,
        ball: ballObj,
        match: serializedMatch,
      });

      // 3. Score predictions if over finished or innings ended
      if (overFinished || inningsEnded) {
        await scorePredictionsForOver(
          matchId,
          match.cycleNumber,
          activeInnings.inningsNumber,
          overNumber
        );
      }

      // 4. Async AI commentary & innings highlights (non-blocking for scoreboard)
      if (!opts.skipAsyncAi) {
        void generateAndStoreBallCommentary(matchId, match.cycleNumber, ballDoc);
      }
      if (inningsEnded && !opts.skipAsyncAi) {
        void generateInningsHighlights(matchId, activeInnings);
      }

      return { ball: ballObj, match: serializedMatch };
    });
  }
}

export const matchSimulator = new MatchSimulatorService();
