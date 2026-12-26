"use client";

import { BallEvent } from "../lib/types";
import { BallPill } from "./BallPill";

export function RecentOversStrip({ balls }: { balls: BallEvent[] }) {
  // Group balls by (innings, over)
  const overGroups = new Map<string, { innings: number; over: number; balls: BallEvent[]; runs: number }>();

  for (const ball of balls) {
    const key = `${ball.innings}-${ball.over}`;
    const existing = overGroups.get(key) || {
      innings: ball.innings,
      over: ball.over,
      balls: [],
      runs: 0,
    };
    existing.balls.push(ball);
    existing.runs += ball.totalRuns;
    overGroups.set(key, existing);
  }

  const recentOvers = Array.from(overGroups.values()).slice(-6).reverse();

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-white">Recent Overs</h2>
        <span className="text-xs text-slate-400">Over-by-over breakdown</span>
      </div>

      {recentOvers.length === 0 ? (
        <p className="text-xs text-slate-500">No overs recorded yet.</p>
      ) : (
        <div className="space-y-2.5">
          {recentOvers.map((grp) => (
            <div
              key={`${grp.innings}-${grp.over}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#060c1b]/70 border border-white/5 px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-mono font-bold text-sky-300 bg-sky-500/10 border border-sky-400/25 rounded-md px-2 py-0.5">
                  Inn {grp.innings} &bull; Ov {grp.over}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {grp.balls.map((b) => (
                    <BallPill key={b.seq} ball={b} size="sm" />
                  ))}
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-white">
                {grp.runs} {grp.runs === 1 ? "run" : "runs"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
