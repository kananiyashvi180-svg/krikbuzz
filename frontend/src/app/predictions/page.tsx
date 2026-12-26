"use client";

import { Target } from "lucide-react";
import Link from "next/link";
import { LeaderboardTable } from "../../components/LeaderboardTable";
import { PredictionWidget } from "../../components/PredictionWidget";
import { ScoreboardHeader } from "../../components/ScoreboardHeader";
import { useMatchSocket } from "../../hooks/useMatchSocket";

export default function PredictionsPage() {
  const { match, balls, leaderboard, connectionState, loading, error, refreshLeaderboard } =
    useMatchSocket("demo");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Target className="h-6 w-6 text-sky-400" />
            Over Run Predictions
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Predict the next over&apos;s runs bucket before the first ball is bowled.
          </p>
        </div>
        <Link
          href="/matches/demo"
          className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2 text-xs font-semibold text-sky-300"
        >
          Full Match Centre &rarr;
        </Link>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl glass-card animate-pulse" />
      ) : error || !match ? (
        <div className="glass-card rounded-2xl p-6 text-sm text-rose-300">
          {error || "Unable to load live demo match"}
        </div>
      ) : (
        <>
          <ScoreboardHeader match={match} balls={balls} connectionState={connectionState} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              <PredictionWidget match={match} onPredicted={() => void refreshLeaderboard()} />

              <div className="glass-card rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-white">Scoring Rules</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-3">
                    <div className="font-mono font-bold text-emerald-300 text-base">+10 pts</div>
                    <div className="text-slate-300 mt-1">Exact bucket match when the over ends</div>
                  </div>
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3">
                    <div className="font-mono font-bold text-amber-300 text-base">+3 pts</div>
                    <div className="text-slate-300 mt-1">
                      Adjacent bucket (e.g., 0-5 vs 6-10 or 6-10 vs 11+)
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <div className="font-mono font-bold text-slate-300 text-base">0 pts</div>
                    <div className="text-slate-400 mt-1">Non-adjacent bucket miss</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <LeaderboardTable entries={leaderboard} title="Live Match Standings" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
