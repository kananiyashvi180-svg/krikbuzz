"use client";

import {
  Activity,
  AlertTriangle,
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
  const {
    match: liveDemo,
    balls: demoBalls,
    connectionState,
    loading: demoLoading,
    error: demoError,
  } = useMatchSocket("demo");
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
    return () => {
      active = false;
    };
  }, [configError]);

  const effectiveLoading = configError ? false : loadingMatches && demoLoading;
  const effectiveError = configError || matchesError || demoError;
  const featured = liveDemo || matches.find((m) => m.matchId === "demo") || matches[0] || null;
  const activeInn = featured?.activeInnings;
  const recentBalls =
    demoBalls.length > 0 ? demoBalls.slice(-8) : (featured?.recentBalls || []).slice(-8);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero Broadcast Banner */}
      <section className="pp-card-hero rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 relative overflow-hidden">
        <div className="absolute -top-28 -right-24 h-72 w-72 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-600/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/45 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
                Live Broadcast
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 border border-cyan-400/30 px-3 py-1 text-[11px] font-medium text-cyan-200">
                <Radio className="h-3.5 w-3.5" />
                {connectionState === "live"
                  ? "WSS Stream Connected"
                  : connectionState === "offline"
                    ? "Backend Offline"
                    : "Syncing Stream..."}
              </span>
            </div>

            {effectiveLoading ? (
              <div className="space-y-3 py-2 animate-pulse">
                <div className="h-4 w-48 rounded bg-white/10" />
                <div className="h-9 w-72 max-w-full rounded bg-white/10" />
                <div className="h-12 w-56 rounded bg-white/10" />
              </div>
            ) : featured && activeInn ? (
              <>
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 truncate">
                    {featured.series} &bull; {featured.venue}
                  </p>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white break-words">
                    {featured.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
                  <div className="flex items-baseline gap-2.5 sm:gap-3">
                    <span className="px-2.5 sm:px-3 py-1 rounded-xl bg-sky-500/20 border border-cyan-400/40 text-cyan-200 font-bold text-xs sm:text-sm">
                      {activeInn.battingShortName}
                    </span>
                    <span className="text-3xl sm:text-5xl font-extrabold font-mono tabular-nums text-white">
                      {activeInn.runs}/{activeInn.wickets}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm font-mono tabular-nums text-slate-300">
                    <span className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1">
                      {activeInn.overs} ov
                    </span>
                    <span>
                      CRR <strong className="text-cyan-300">{activeInn.runRate.toFixed(2)}</strong>
                    </span>
                    <span className="text-slate-400">
                      vs <strong className="text-white">{activeInn.bowlingTeam}</strong>
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-sky-200/90 leading-relaxed">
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
              <div className="space-y-3 py-2">
                <div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
                    PITCH<span className="text-sky-400">PULSE</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-cyan-200 font-medium mt-1">
                    Every Ball. Every Moment. Every Emotion.
                  </p>
                </div>
                {effectiveError && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3.5 text-xs sm:text-sm text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{effectiveError}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Featured Match Action Card */}
          <div className="w-full lg:w-80 shrink-0 rounded-2xl bg-[#040915]/85 border border-cyan-400/25 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider font-bold text-cyan-300">
                PITCHPULSE Live
              </span>
              <span className="font-mono text-emerald-300">
                {featured?.status?.toUpperCase() || "MATCH CENTRE"}
              </span>
            </div>

            {featured && activeInn ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between gap-2 text-slate-300">
                  <span>Batting</span>
                  <strong className="text-white text-right truncate">{activeInn.battingTeam}</strong>
                </div>
                <div className="flex justify-between gap-2 text-slate-300">
                  <span>Bowling</span>
                  <strong className="text-white text-right truncate">{activeInn.bowlingTeam}</strong>
                </div>
                <div className="flex justify-between gap-2 text-slate-300">
                  <span>Next Prediction Over</span>
                  <strong className="text-cyan-300 font-mono">
                    {featured.nextPredictableOver ? `Over ${featured.nextPredictableOver}` : "Locked"}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">
                Every Ball. Every Moment. Every Emotion. Enter the Match Centre for live scores, AI commentary, and predictions.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 pt-1">
              <Link
                href="/matches/demo"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 text-slate-950 font-bold text-sm px-4 py-2.5 shadow-[0_0_24px_rgba(14,165,233,0.3)] transition-all"
              >
                Open Match Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/predictions"
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold text-xs px-4 py-2 transition-colors"
              >
                <Target className="h-3.5 w-3.5 text-cyan-400" />
                Predict Next Over
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Quick Links */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <Link
          href="/matches/demo"
          className="pp-card hover:border-cyan-400/45 rounded-2xl p-4 sm:p-5 space-y-2 transition-all hover:-translate-y-0.5"
        >
          <div className="h-9 w-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
            <Activity className="h-4 w-4" />
          </div>
          <h2 className="font-bold text-white text-sm">Real-Time Scoreboard</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sub-second WebSocket updates with missed-ball replay and Gemini commentary.
          </p>
        </Link>

        <Link
          href="/predictions"
          className="pp-card hover:border-cyan-400/45 rounded-2xl p-4 sm:p-5 space-y-2 transition-all hover:-translate-y-0.5"
        >
          <div className="h-9 w-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            <Trophy className="h-4 w-4" />
          </div>
          <h2 className="font-bold text-white text-sm">Over Predictions</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Pick 0-5, 6-10, or 11+ before each over starts and win up to 10 points.
          </p>
        </Link>

        <Link
          href="/fan-zone"
          className="pp-card hover:border-cyan-400/45 rounded-2xl p-4 sm:p-5 space-y-2 transition-all hover:-translate-y-0.5"
        >
          <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <MessageSquare className="h-4 w-4" />
          </div>
          <h2 className="font-bold text-white text-sm">AI-Moderated Fan Chat</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Live stadium banter protected by Gemini moderation and rate limiting.
          </p>
        </Link>

        <Link
          href="/ask-ai"
          className="pp-card hover:border-cyan-400/45 rounded-2xl p-4 sm:p-5 space-y-2 transition-all hover:-translate-y-0.5"
        >
          <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <Bot className="h-4 w-4" />
          </div>
          <h2 className="font-bold text-white text-sm">Ask the Match AI</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Query live match totals, top scorers, and bowling spells grounded in MongoDB.
          </p>
        </Link>
      </section>

      {/* Live & Featured Matches */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <h2 className="text-lg sm:text-xl font-bold text-white">Live &amp; Featured Matches</h2>
          </div>
          <Link
            href="/matches"
            className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!configError && loadingMatches ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div className="h-52 rounded-2xl pp-card animate-pulse" />
            <div className="h-52 rounded-2xl pp-card animate-pulse" />
          </div>
        ) : matches.length === 0 ? (
          <div className="pp-card rounded-2xl p-5 sm:p-6 text-xs sm:text-sm text-slate-300">
            {effectiveError || "No matches found. Make sure the backend API is running."}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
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
