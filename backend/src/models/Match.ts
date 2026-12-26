import mongoose, { Document, Schema } from "mongoose";

export interface ITeamPlayer {
  name: string;
  role: "batter" | "allrounder" | "keeper" | "bowler";
}

export interface ITeamInfo {
  name: string;
  shortName: string;
  color: string;
  players: ITeamPlayer[];
}

export interface IBatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal: string;
  isStriker: boolean;
  isNonStriker: boolean;
}

export interface IBowlerStats {
  name: string;
  balls: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  maidens: number;
  currentOverRuns: number;
  isCurrent: boolean;
}

export interface IFallOfWicket {
  wicketNumber: number;
  score: number;
  over: string;
  batter: string;
}

export interface IInningsState {
  inningsNumber: 1 | 2;
  battingTeam: string;
  battingShortName: string;
  bowlingTeam: string;
  bowlingShortName: string;
  runs: number;
  wickets: number;
  balls: number;
  wides: number;
  noBalls: number;
  target: number | null;
  batsmen: IBatterStats[];
  bowlers: IBowlerStats[];
  fallOfWickets: IFallOfWicket[];
  highlights: string[];
  completed: boolean;
}

export type MatchStatus = "upcoming" | "live" | "innings_break" | "completed";

export interface IMatch extends Document {
  matchId: string;
  title: string;
  shortTitle: string;
  series: string;
  venue: string;
  format: "T20" | "ODI";
  oversPerInnings: number;
  status: MatchStatus;
  isDemo: boolean;
  isSimulationActive: boolean;
  cycleNumber: number;
  lastSeq: number;
  currentInnings: 1 | 2;
  lastStartedOver: number;
  tossText: string;
  resultText: string;
  teamA: ITeamInfo;
  teamB: ITeamInfo;
  innings: IInningsState[];
  createdAt: Date;
  updatedAt: Date;
}

const teamPlayerSchema = new Schema<ITeamPlayer>(
  {
    name: { type: String, required: true },
    role: {
      type: String,
      enum: ["batter", "allrounder", "keeper", "bowler"],
      default: "batter",
    },
  },
  { _id: false }
);

const teamInfoSchema = new Schema<ITeamInfo>(
  {
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    color: { type: String, required: true, default: "#00b4ff" },
    players: { type: [teamPlayerSchema], default: [] },
  },
  { _id: false }
);

const batterStatsSchema = new Schema<IBatterStats>(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0, min: 0 },
    balls: { type: Number, default: 0, min: 0 },
    fours: { type: Number, default: 0, min: 0 },
    sixes: { type: Number, default: 0, min: 0 },
    isOut: { type: Boolean, default: false },
    dismissal: { type: String, default: "" },
    isStriker: { type: Boolean, default: false },
    isNonStriker: { type: Boolean, default: false },
  },
  { _id: false }
);

const bowlerStatsSchema = new Schema<IBowlerStats>(
  {
    name: { type: String, required: true },
    balls: { type: Number, default: 0, min: 0 },
    runsConceded: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0 },
    wides: { type: Number, default: 0, min: 0 },
    noBalls: { type: Number, default: 0, min: 0 },
    maidens: { type: Number, default: 0, min: 0 },
    currentOverRuns: { type: Number, default: 0, min: 0 },
    isCurrent: { type: Boolean, default: false },
  },
  { _id: false }
);

const fallOfWicketSchema = new Schema<IFallOfWicket>(
  {
    wicketNumber: { type: Number, required: true },
    score: { type: Number, required: true },
    over: { type: String, required: true },
    batter: { type: String, required: true },
  },
  { _id: false }
);

const inningsStateSchema = new Schema<IInningsState>(
  {
    inningsNumber: { type: Number, enum: [1, 2], required: true },
    battingTeam: { type: String, required: true },
    battingShortName: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    bowlingShortName: { type: String, required: true },
    runs: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0, max: 10 },
    balls: { type: Number, default: 0, min: 0 },
    wides: { type: Number, default: 0, min: 0 },
    noBalls: { type: Number, default: 0, min: 0 },
    target: { type: Number, default: null },
    batsmen: { type: [batterStatsSchema], default: [] },
    bowlers: { type: [bowlerStatsSchema], default: [] },
    fallOfWickets: { type: [fallOfWicketSchema], default: [] },
    highlights: { type: [String], default: [] },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new Schema<IMatch>(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: { type: String, required: true, trim: true },
    shortTitle: { type: String, required: true, trim: true },
    series: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    format: { type: String, enum: ["T20", "ODI"], default: "T20" },
    oversPerInnings: { type: Number, default: 20, min: 1, max: 50 },
    status: {
      type: String,
      enum: ["upcoming", "live", "innings_break", "completed"],
      default: "live",
    },
    isDemo: { type: Boolean, default: false },
    isSimulationActive: { type: Boolean, default: false },
    cycleNumber: { type: Number, default: 1, min: 1 },
    lastSeq: { type: Number, default: 0, min: 0 },
    currentInnings: { type: Number, enum: [1, 2], default: 1 },
    lastStartedOver: { type: Number, default: 0, min: 0 },
    tossText: { type: String, default: "" },
    resultText: { type: String, default: "" },
    teamA: { type: teamInfoSchema, required: true },
    teamB: { type: teamInfoSchema, required: true },
    innings: { type: [inningsStateSchema], default: [] },
  },
  {
    timestamps: true,
  }
);

matchSchema.index({ status: 1, isDemo: -1 });

export const Match = mongoose.model<IMatch>("Match", matchSchema);
