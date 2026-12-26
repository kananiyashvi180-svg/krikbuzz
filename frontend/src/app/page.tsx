"use client";

import {
  Activity,
  ArrowRight,
  Bot,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BallPill } from "../components/BallPill";
import { MatchCard } from "../components/MatchCard";
import { useMatchSocket } from "../hooks/useMatchSocket";
import { fetchMatches, getBackendConfigError } from "../lib/api";
import { MatchData } from "../lib/types";

export default function HomePage() {
  const { match: liveDemo, balls: demoBalls, connectionState } = useMatchSocket("demo");
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  const configError = getBackendConfigError();

  useEffect(() => {
    if (configError) return;
    let active = true;

    const load = async () => {
      try {
        const list = await fetchMatches();
        if (active) {
          setMatches(list);
          setMatchesError(null);
        }
      } catch (err) {
        if (active) {
          setMatchesError(err instanceof Error ? err.message : "Unable to load matches");
        }
      } finally {
        if (active) setLoadingMatches(false);
      }
    };
    void load();
    const poll = setInterval(() => void load(), 12000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [configError]);

  const effectiveLoading = configError ? false : loadingMatches;
  const effectiveError = configError || matchesError;

  const featured = liveDemo || matches.find((m) => m.matchId === "demo") || matches[0] || null;
  const activeInn = featured?.activeInnings;
  const recentBalls = demoBalls.length > 0 ? demoBalls.slice(-8) : (featured?.recentBalls || []).slice(-8);

  return (
    <div className="space-y-8">
      {/* Hero Live Match Banner */}
      <section className="glass-card-highlight rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute -top-28 -right-24 h-72 w-72 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-600/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/45 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-300">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
                Live Broadcast
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 border border-sky-400/30 px-3 py-1 text-xs font-medium text-sky-300">
                <Radio className="h-3.5 w-3.5" />
                {connectionState === "live" ? "WebSocket Stream Active" : "Syncing Stream..."}
              </span>
            </div>

            {featured && activeInn ? (
              <>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {featured.series} &bull; {featured.venue}
                  </p>
                  <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                    {featured.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <div className="flex items-baseline gap-3">
                    <span className="px-3 py-1 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-300 font-bold text-sm">
                      {activeInn.battingShortName}
                    </span>
                    <span className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-white">
                      {activeInn.runs}/{activeInn.wickets}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-sm font-mono tabular-nums text-slate-300">
                    <span className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1">
                      {activeInn.overs} ov
                    </span>
                    <span>
                      CRR <strong className="text-sky-300">{activeInn.runRate.toFixed(2)}</strong>
                    </span>
                    <span className="text-slate-400">
                      vs <strong className="text-white">{activeInn.bowlingTeam}</strong>
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-sky-200/90">
                  {featured.resultText
                    ? featured.resultText
                    : activeInn.target !== null && activeInn.runsNeeded !== null
                      ? `Target ${activeInn.target} • Need ${activeInn.runsNeeded} runs in ${activeInn.ballsRemaining} balls`
                      : featured.tossText}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mr-1">
                    Recent Balls:
                  </span>
                  {recentBalls.length > 0 ? (
                    recentBalls.map((b) => <BallPill key={b.seq} ball={b} size="sm" />)
                  ) : (
                    <span className="text-xs text-slate-500">Initializing deliveries...</span>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-2 py-4">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                  Krikbuzz Live Match Centre
                </h1>
                <p className="text-sm text-slate-300">
                  {effectiveError
                    ? `Backend connection pending: ${effectiveError}`
                    : "Connecting to live match telemetry..."}
                </p>
              </div>
            )}
          </div>

          {/* Right CTA Card */}
          <div className="lg:w-80 shrink-0 rounded-2xl bg-[#050b18]/80 border border-sky-400/25 p-5 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider font-bold text-sky-300">
                Featured Match
              </span>
              <span className="font-mono text-emerald-300">
                {featured?.status?.toUpperCase() || "LIVE"}
              </span>
            </div>

            {featured && activeInn && (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Batting</span>
                  <strong className="text-white">{activeInn.battingTeam}</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Bowling</span>
                  <strong className="text-white">{activeInn.bowlingTeam}</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Next Prediction Over</span>
                  <strong className="text-sky-300 font-mono">
                    {featured.nextPredictableOver ? `Over ${featured.nextPredictableOver}` : "Locked"}
                  </strong>
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <Link
                href="/matches/demo"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 text-slate-950 font-bold text-sm px-4 py-3 shadow-[0_0_24px_rgba(0,180,255,0.35)] transition-all"
              >
                Open Match Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/predictions"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold text-xs px-4 py-2.5 transition-colors"
              >
                <Target className="h-3.5 w-3.5 text-sky-400" />
                Predict Next Over
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Quick Links */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/matches/demo"
          className="glass-card hover:border-sky-400/40 rounded-2xl p-4 space-y-2 transition-all"
        >
          <div className="h-9 w-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
            <Activity className="h-4 w-4" />
          </div>
          <h3 className="font-bold text-white text-sm">Real-Time Scoreboard</h3>
          <p className="text-xs text-slate-400">
            Sub-second WebSocket updates with missed-ball replay and Gemini commentary.
          </p>
        </Link>

        <Link
          href="/predictions"
          className="glass-card hover:border-sky-400/40 rounded-2xl p-4 space-y-2 transition-all"
        >
          <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
            <Trophy className="h-4 w-4" />
          </div>
          <h3 className="font-bold text-white text-sm">Over Predictions</h3>
          <p className="text-xs text-slate-400">
            Pick 0-5, 6-10, or 11+ before each over starts and win up to 10 points.
          </p>
        </Link>

        <Link
          href="/fan-zone"
          className="glass-card hover:border-sky-400/40 rounded-2xl p-4 space-y-2 transition-all"
        >
          <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <MessageSquare className="h-4 w-4" />
          </div>
          <h3 className="font-bold text-white text-sm">AI-Moderated Fan Chat</h3>
          <p className="text-xs text-slate-400">
            Live stadium banter protected by Gemini moderation and rate limiting.
          </p>
        </Link>

        <Link
          href="/ask-ai"
          className="glass-card hover:border-sky-400/40 rounded-2xl p-4 space-y-2 transition-all"
        >
          <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <Bot className="h-4 w-4" />
          </div>
          <h3 className="font-bold text-white text-sm">Ask the Match AI</h3>
          <p className="text-xs text-slate-400">
            Query live match totals, top scorers, and bowling spells grounded in MongoDB.
          </p>
        </Link>
      </section>

      {/* Live & Upcoming Matches List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-400" />
            <h2 className="text-lg sm:text-xl font-bold text-white">Live &amp; Featured Matches</h2>
          </div>
          <Link
            href="/matches"
            className="text-xs font-semibold text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {effectiveLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="h-52 rounded-2xl glass-card animate-pulse" />
            <div className="h-52 rounded-2xl glass-card animate-pulse" />
          </div>
        ) : matches.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-sm text-slate-400">
            {effectiveError || "No matches found. Make sure the backend API is running."}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {matches.map((m) => (
              <MatchCard
                key={m.matchId}
                match={
                  m.matchId === "demo" && liveDemo
                    ? { ...liveDemo, recentBalls: demoBalls.slice(-6) }
                    : m
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
