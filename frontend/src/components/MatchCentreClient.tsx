"use client";

import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useMatchSocket } from "../hooks/useMatchSocket";
import { AdminSimControls } from "./AdminSimControls";
import { AskMatchPanel } from "./AskMatchPanel";
import { BallByBallFeed } from "./BallByBallFeed";
import { BattingBowlingTables } from "./BattingBowlingTables";
import { FanChatPanel } from "./FanChatPanel";
import { LeaderboardTable } from "./LeaderboardTable";
import { PredictionWidget } from "./PredictionWidget";
import { RecentOversStrip } from "./RecentOversStrip";
import { ScoreboardHeader } from "./ScoreboardHeader";

export function MatchCentreClient({ matchId }: { matchId: string }) {
  const {
    match,
    balls,
    chatMessages,
    leaderboard,
    connectionState,
    loading,
    error,
    reload,
    appendLocalChat,
    refreshLeaderboard,
  } = useMatchSocket(matchId);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="h-4 w-28 rounded bg-white/10" />
          <div className="h-4 w-32 rounded bg-white/10" />
        </div>
        <div className="h-60 rounded-3xl pp-card" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="h-80 rounded-2xl pp-card" />
            <div className="h-48 rounded-2xl pp-card" />
          </div>
          <div className="lg:col-span-5 space-y-6">
            <div className="h-72 rounded-2xl pp-card" />
            <div className="h-72 rounded-2xl pp-card" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="glass-card rounded-2xl p-8 text-center space-y-4 max-w-lg mx-auto mt-10">
        <AlertCircle className="h-10 w-10 text-rose-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Unable to Load Match</h2>
        <p className="text-sm text-slate-400">{error || `Match '${matchId}' was not found.`}</p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs px-4 py-2 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
          <Link
            href="/matches"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold px-4 py-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Matches
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/matches"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-sky-300 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Matches
        </Link>
        <span className="text-xs text-slate-500 font-mono">
          Match Centre &bull; {match.matchId}
        </span>
      </div>

      {/* 1. Live Scoreboard & 2. Current Innings Summary */}
      <ScoreboardHeader match={match} balls={balls} connectionState={connectionState} />

      {/* Admin Simulation Controls (visible to authenticated Admin only) */}
      <AdminSimControls match={match} onActionDone={() => void reload()} />

      {/* Main Two-Column Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Scorecard, Overs, Commentary */}
        <div className="lg:col-span-7 space-y-6">
          {/* 3 & 4. Batsman and Bowler Statistics */}
          <BattingBowlingTables
            inningsList={match.innings}
            currentInnings={match.currentInnings}
          />

          {/* 5. Recent Overs */}
          <RecentOversStrip balls={balls} />

          {/* 6 & 7. Ball-by-ball + AI Commentary */}
          <BallByBallFeed balls={balls} />
        </div>

        {/* Right Column: Predictions, Ask the Match AI, Fan Chat, Leaderboard */}
        <div className="lg:col-span-5 space-y-6">
          {/* 8. Match Predictions */}
          <PredictionWidget
            match={match}
            onPredicted={() => void refreshLeaderboard()}
          />

          {/* 10. Ask the Match AI */}
          <AskMatchPanel matchId={match.matchId} title={match.shortTitle} />

          {/* 9. Live Fan Chat */}
          <FanChatPanel
            matchId={match.matchId}
            messages={chatMessages}
            onMessageSent={appendLocalChat}
          />

          {/* Match Leaderboard */}
          <LeaderboardTable entries={leaderboard} title="Match Leaderboard" />
        </div>
      </div>
    </div>
  );
}
