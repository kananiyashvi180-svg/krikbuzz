"use client";

import { AnimatePresence, motion } from "framer-motion";
import { MapPin, Radio, Sparkles, Wifi, WifiOff } from "lucide-react";
import { WsConnectionState } from "../hooks/useMatchSocket";
import { BallEvent, MatchData } from "../lib/types";
import { BallPill } from "./BallPill";

interface ScoreboardHeaderProps {
  match: MatchData;
  balls: BallEvent[];
  connectionState: WsConnectionState;
}

export function ScoreboardHeader({ match, balls, connectionState }: ScoreboardHeaderProps) {
  const active = match.activeInnings;
  const inn1 = match.innings[0];
  const inn2 = match.innings[1];
  const recentBalls = balls.slice(-8);

  const striker = active?.batsmen.find((b) => b.isStriker && !b.isOut);
  const nonStriker = active?.batsmen.find((b) => b.isNonStriker && !b.isOut);
  const currentBowler = active?.bowlers.find((bw) => bw.isCurrent);

  const statusBadge = () => {
    if (match.status === "live") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/45 px-2.5 sm:px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-300">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
          </span>
          LIVE
        </span>
      );
    }
    if (match.status === "innings_break") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
          Innings Break
        </span>
      );
    }
    if (match.status === "completed") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
          Final
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 border border-sky-400/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">
        Upcoming
      </span>
    );
  };

  return (
    <section className="pp-card-hero rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-7 relative overflow-hidden">
      <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-blue-600/10 blur-3xl pointer-events-none" />

      {/* Top Meta Row */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 sm:gap-3 mb-4 sm:mb-5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {statusBadge()}
          <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-200 bg-sky-500/10 border border-cyan-400/25 rounded-full px-2.5 sm:px-3 py-1 truncate max-w-full">
            {match.series} &bull; {match.format}
          </span>
          {match.isDemo && (
            <span className="hidden sm:inline-flex text-[11px] font-mono text-slate-300 bg-white/5 border border-white/10 rounded-full px-2.5 py-1">
              ID: demo &bull; Cycle #{match.cycleNumber}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] shrink-0">
          {connectionState === "live" ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-full px-2.5 py-1 font-medium">
              <Wifi className="h-3.5 w-3.5" />
              WSS Stream
            </span>
          ) : connectionState === "offline" ? (
            <span className="inline-flex items-center gap-1.5 text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-full px-2.5 py-1 font-medium">
              <WifiOff className="h-3.5 w-3.5" />
              Offline
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-full px-2.5 py-1 font-medium">
              <WifiOff className="h-3.5 w-3.5 animate-pulse" />
              {connectionState === "reconnecting" ? "Reconnecting..." : "Connecting..."}
            </span>
          )}
        </div>
      </div>

      {/* Main Broadcast Score Grid */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-center">
        <div className="lg:col-span-7 space-y-3 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium min-w-0">
            <MapPin className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <span className="truncate">{match.venue}</span>
          </div>
          <h1 className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight break-words">
            {match.title}
          </h1>

          {active && (
            <div className="flex flex-wrap items-baseline gap-3 sm:gap-4 pt-1">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-cyan-400/40 text-cyan-200 font-bold text-xs sm:text-sm">
                  {active.battingShortName}
                </span>
                <AnimatePresence mode="popLayout">
                  <motion.span
                    key={`${active.runs}-${active.wickets}`}
                    initial={{ scale: 1.06, color: "#22d3ee" }}
                    animate={{ scale: 1, color: "#ffffff" }}
                    transition={{ duration: 0.22 }}
                    className="text-3xl sm:text-5xl font-extrabold font-mono tabular-nums tracking-tight text-white"
                  >
                    {active.runs}/{active.wickets}
                  </motion.span>
                </AnimatePresence>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-slate-300 font-mono tabular-nums">
                <span className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1">
                  {active.overs}/{match.oversPerInnings} ov
                </span>
                <span>
                  CRR <strong className="text-cyan-300">{active.runRate.toFixed(2)}</strong>
                </span>
                {active.target !== null && (
                  <>
                    <span>
                      Target <strong className="text-white">{active.target}</strong>
                    </span>
                    {active.requiredRunRate !== null && (
                      <span>
                        RRR <strong className="text-amber-300">{active.requiredRunRate.toFixed(2)}</strong>
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          <p className="text-xs sm:text-sm text-sky-200/90 font-medium leading-relaxed">
            {match.resultText
              ? match.resultText
              : active && active.target !== null && active.runsNeeded !== null
                ? `${active.battingTeam} need ${active.runsNeeded} runs from ${active.ballsRemaining} balls`
                : match.tossText}
          </p>

          {match.currentInnings === 2 && inn1 && (
            <div className="inline-flex items-center gap-2 text-xs text-slate-300 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 font-mono">
              <span>1st Inn:</span>
              <strong className="text-white">
                {inn1.battingShortName} {inn1.runs}/{inn1.wickets} ({inn1.overs} ov)
              </strong>
            </div>
          )}
        </div>

        {/* Crease & Recent Balls Telemetry Card */}
        <div className="lg:col-span-5 space-y-3 bg-[#050a17]/80 border border-sky-500/15 rounded-2xl p-3.5 sm:p-4 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5 min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                At The Crease
              </span>
              {striker ? (
                <div className="flex items-center justify-between text-white font-medium gap-2">
                  <span className="truncate">
                    {striker.name} <span className="text-cyan-400">*</span>
                  </span>
                  <span className="font-mono tabular-nums text-cyan-300 shrink-0">
                    {striker.runs} ({striker.balls})
                  </span>
                </div>
              ) : (
                <div className="text-slate-500">Waiting for batter</div>
              )}
              {nonStriker && (
                <div className="flex items-center justify-between text-slate-300 gap-2">
                  <span className="truncate">{nonStriker.name}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {nonStriker.runs} ({nonStriker.balls})
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5 sm:border-l sm:border-white/10 sm:pl-3 min-w-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                Current Bowler
              </span>
              {currentBowler ? (
                <>
                  <div className="flex items-center justify-between text-white font-medium gap-2">
                    <span className="truncate">{currentBowler.name}</span>
                    <span className="font-mono tabular-nums text-cyan-300 shrink-0">
                      {currentBowler.wickets}-{currentBowler.runsConceded}
                    </span>
                  </div>
                  <div className="text-slate-400 font-mono tabular-nums">
                    {currentBowler.overs} ov &bull; Econ {currentBowler.economy.toFixed(2)}
                  </div>
                </>
              ) : (
                <div className="text-slate-500">Waiting for bowler</div>
              )}
            </div>
          </div>

          <div className="pt-2.5 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                <Radio className="h-3 w-3 text-cyan-400" />
                Recent Deliveries
              </span>
              <span className="text-[10px] font-mono text-slate-500">Seq #{match.lastSeq}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {recentBalls.length > 0 ? (
                recentBalls.map((b) => <BallPill key={b.seq} ball={b} size="sm" />)
              ) : (
                <span className="text-xs text-slate-500">No deliveries bowled yet</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Innings Highlights */}
      {((inn1?.highlights?.length ?? 0) > 0 || (inn2?.highlights?.length ?? 0) > 0) && (
        <div className="relative mt-5 pt-4 border-t border-sky-500/15 grid grid-cols-1 md:grid-cols-2 gap-3">
          {[inn1, inn2]
            .filter((inn) => inn && inn.highlights && inn.highlights.length > 0)
            .map((inn) => (
              <div
                key={inn!.inningsNumber}
                className="rounded-xl bg-sky-500/5 border border-cyan-400/20 p-3.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 mb-2">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Innings {inn!.inningsNumber} Highlights ({inn!.battingShortName})
                </div>
                <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
                  {inn!.highlights.map((h, idx) => (
                    <li key={idx}>{h}</li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}
    </section>
  );
}
