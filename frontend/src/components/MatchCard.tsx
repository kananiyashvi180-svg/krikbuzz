"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";
import { MatchData } from "../lib/types";
import { BallPill } from "./BallPill";

export function MatchCard({ match }: { match: MatchData }) {
  const active = match.activeInnings;
  const inn1 = match.innings[0];
  const inn2 = match.innings[1];
  const recentBalls = (match.recentBalls || []).slice(-6);

  return (
    <Link
      href={`/matches/${match.matchId}`}
      className="group glass-card hover:border-sky-400/45 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            {match.series} &bull; {match.format}
          </span>
          {match.status === "live" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/40 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
              Live
            </span>
          ) : (
            <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-300">
              {match.status.replace("_", " ")}
            </span>
          )}
        </div>

        <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-sky-300 transition-colors">
          {match.title}
        </h3>

        <div className="space-y-2 pt-1">
          {[inn1, inn2].map((inn) => {
            if (!inn) return null;
            const isActive = active?.inningsNumber === inn.inningsNumber && match.status !== "upcoming";
            const hasScore = inn.balls > 0 || inn.runs > 0 || isActive;
            return (
              <div
                key={inn.inningsNumber}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-9 text-center py-0.5 rounded font-bold text-xs ${
                      isActive
                        ? "bg-sky-500/20 text-sky-300 border border-sky-400/35"
                        : "bg-white/5 text-slate-300"
                    }`}
                  >
                    {inn.battingShortName}
                  </span>
                  <span className={isActive ? "font-semibold text-white" : "text-slate-300"}>
                    {inn.battingTeam}
                  </span>
                </div>
                <span className="font-mono font-bold tabular-nums text-white">
                  {hasScore ? (
                    <>
                      {inn.runs}/{inn.wickets}{" "}
                      <span className="text-xs font-normal text-slate-400">({inn.overs})</span>
                    </>
                  ) : (
                    <span className="text-xs font-normal text-slate-500">Yet to bat</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 pt-3 border-t border-white/10">
        {recentBalls.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {recentBalls.map((b) => (
              <BallPill key={b.seq} ball={b} size="sm" />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1 truncate pr-2">
            <MapPin className="h-3 w-3 shrink-0 text-sky-400" />
            <span className="truncate">{match.venue}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-sky-300 group-hover:translate-x-0.5 transition-transform shrink-0">
            Match Centre
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
