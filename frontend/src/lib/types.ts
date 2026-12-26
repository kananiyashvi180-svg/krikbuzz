export type UserRole = "fan" | "admin";

export interface User {
  id: string;
  _id: string;
  email: string;
  name: string;
  role: UserRole;
  totalPoints: number;
  createdAt?: string;
}

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string;
  isStriker: boolean;
  isNonStriker: boolean;
}

export interface BowlerStats {
  name: string;
  balls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  maidens: number;
  economy: number;
  isCurrent: boolean;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  over: string;
  batter: string;
}

export interface InningsState {
  inningsNumber: 1 | 2;
  battingTeam: string;
  battingShortName: string;
  bowlingTeam: string;
  bowlingShortName: string;
  runs: number;
  wickets: number;
  balls: number;
  overs: string;
  completedOvers: number;
  runRate: number;
  ballsRemaining: number;
  runsNeeded: number | null;
  requiredRunRate: number | null;
  wides: number;
  noBalls: number;
  target: number | null;
  batsmen: BatterStats[];
  bowlers: BowlerStats[];
  fallOfWickets: FallOfWicket[];
  highlights: string[];
  completed: boolean;
}

export interface TeamInfo {
  name: string;
  shortName: string;
  color: string;
  players: Array<{ name: string; role: string }>;
}

export interface MatchData {
  id: string;
  matchId: string;
  title: string;
  shortTitle: string;
  series: string;
  venue: string;
  format: "T20" | "ODI";
  oversPerInnings: number;
  status: "upcoming" | "live" | "innings_break" | "completed";
  isDemo: boolean;
  isSimulationActive: boolean;
  cycleNumber: number;
  lastSeq: number;
  currentInnings: 1 | 2;
  lastStartedOver: number;
  nextPredictableOver: number | null;
  tossText: string;
  resultText: string;
  teamA: TeamInfo;
  teamB: TeamInfo;
  innings: InningsState[];
  activeInnings: InningsState | null;
  recentBalls?: BallEvent[];
  updatedAt?: string;
}

export interface BallEvent {
  _id?: string;
  matchId: string;
  cycleNumber: number;
  seq: number;
  innings: 1 | 2;
  over: number;
  ballInOver: number;
  oversDisplay: string;
  battingTeam: string;
  bowlingTeam: string;
  batsman: string;
  nonStriker: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: "none" | "wide" | "noball";
  totalRuns: number;
  isLegal: boolean;
  isBoundary: boolean;
  isSix: boolean;
  isWicket: boolean;
  wicketType: string;
  dismissedBatter: string;
  scoreAfter: {
    runs: number;
    wickets: number;
    overs: string;
    balls: number;
    runRate: number;
  };
  commentary: string;
  aiCommentary: string;
  createdAt?: string;
}

export type PredictionBucket = "0-5" | "6-10" | "11+";

export interface PredictionRecord {
  _id: string;
  matchId: string;
  cycleNumber: number;
  userId: string;
  userName: string;
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
  status: "pending" | "scored";
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  pointsAwarded: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  totalPredictions: number;
  scoredPredictions: number;
}

export interface ChatMessageItem {
  _id: string;
  matchId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  text: string;
  moderationSource: "gemini" | "fallback";
  createdAt: string;
}
