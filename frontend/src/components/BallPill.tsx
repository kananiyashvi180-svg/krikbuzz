"use client";

import { BallEvent } from "../lib/types";

export function getBallLabel(ball: BallEvent): string {
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : "Wd";
  if (ball.extraType === "noball") return ball.runs > 0 ? `${ball.runs}+NB` : "NB";
  return String(ball.runs);
}

export function BallPill({ ball, size = "md" }: { ball: BallEvent; size?: "sm" | "md" }) {
  const label = getBallLabel(ball);

  let style =
    "bg-slate-800/80 text-slate-200 border-slate-700/80";
  if (ball.isWicket) {
    style =
      "bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-[0_0_12px_rgba(244,63,94,0.28)]";
  } else if (ball.isSix || ball.runs === 6) {
    style =
      "bg-indigo-500/25 text-indigo-200 border-indigo-400/60 shadow-[0_0_14px_rgba(99,102,241,0.35)]";
  } else if (ball.isBoundary || ball.runs === 4) {
    style =
      "bg-sky-500/25 text-sky-200 border-sky-400/60 shadow-[0_0_14px_rgba(0,180,255,0.35)]";
  } else if (ball.extraType !== "none") {
    style = "bg-amber-500/20 text-amber-300 border-amber-400/45";
  } else if (ball.runs === 0) {
    style = "bg-slate-900/90 text-slate-400 border-slate-700/60";
  }

  const sizeClass =
    size === "sm"
      ? "h-7 min-w-7 px-1.5 text-[11px]"
      : "h-8 min-w-8 px-2 text-xs";

  return (
    <span
      title={`${ball.oversDisplay} • ${ball.bowler} to ${ball.batsman}`}
      className={`inline-flex items-center justify-center rounded-full border font-mono font-bold tabular-nums transition-transform ${sizeClass} ${style}`}
    >
      {label}
    </span>
  );
}
