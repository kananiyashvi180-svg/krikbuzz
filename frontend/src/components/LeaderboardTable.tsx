"use client";

import { Award, Trophy } from "lucide-react";
import { LeaderboardEntry } from "../lib/types";

export function LeaderboardTable({
  entries,
  title = "Fan Leaderboard",
}: {
  entries: LeaderboardEntry[];
  title?: string;
}) {
  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          {title}
        </h2>
        <span className="text-xs text-slate-400">Auto-scored per over</span>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl bg-[#060c1b]/65 border border-white/5 p-6 text-center text-xs text-slate-400">
          No predictions scored yet. Submit an over prediction to claim #1!
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => {
            const medalClass =
              entry.rank === 1
                ? "bg-amber-400/20 text-amber-300 border-amber-400/40"
                : entry.rank === 2
                  ? "bg-slate-300/20 text-slate-200 border-slate-300/40"
                  : entry.rank === 3
                    ? "bg-orange-400/20 text-orange-300 border-orange-400/40"
                    : "bg-white/5 text-slate-400 border-white/10";

            return (
              <div
                key={entry.userId}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#060c1b]/75 border border-white/10 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`h-7 w-7 rounded-lg border font-mono text-xs font-bold flex items-center justify-center shrink-0 ${medalClass}`}
                  >
                    {entry.rank <= 3 ? <Award className="h-3.5 w-3.5" /> : `#${entry.rank}`}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {entry.userName}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {entry.exactHits} exact &bull; {entry.adjacentHits} close &bull;{" "}
                      {entry.totalPredictions} picks
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-extrabold font-mono text-sky-300 tabular-nums">
                    {entry.points}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">pts</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
