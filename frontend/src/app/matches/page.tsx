"use client";

import { Activity, AlertTriangle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MatchCard } from "../../components/MatchCard";
import { fetchMatches, getBackendConfigError } from "../../lib/api";
import { MatchData } from "../../lib/types";

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [filter, setFilter] = useState<"all" | "live" | "upcoming" | "completed">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const configError = getBackendConfigError();

  const loadMatches = useCallback(async () => {
    if (configError) return;
    try {
      const list = await fetchMatches();
      setMatches(list);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch matches");
    } finally {
      setLoading(false);
    }
  }, [configError]);

  useEffect(() => {
    if (configError) return;
    let active = true;
    const sync = async () => {
      try {
        const list = await fetchMatches();
        if (!active) return;
        setMatches(list);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to fetch matches");
      } finally {
        if (active) setLoading(false);
      }
    };
    void sync();
    const timer = setInterval(() => void sync(), 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [configError]);

  const effectiveLoading = configError ? false : loading;
  const effectiveError = configError || error;

  const filtered = matches.filter((m) => {
    if (filter === "all") return true;
    if (filter === "live") return m.status === "live" || m.status === "innings_break";
    return m.status === filter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Activity className="h-5 w-5 sm:h-6 sm:w-6 text-sky-400" />
            Live Matches
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            PITCHPULSE Match Centre &bull; Select any fixture for live WSS ball-by-ball coverage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {(["all", "live", "upcoming", "completed"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                filter === tab
                  ? "bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950 font-bold"
                  : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10"
              }`}
            >
              {tab}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadMatches()}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
            aria-label="Refresh matches"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {effectiveLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <div className="h-52 rounded-2xl pp-card animate-pulse" />
          <div className="h-52 rounded-2xl pp-card animate-pulse" />
        </div>
      ) : effectiveError ? (
        <div className="pp-card rounded-2xl p-5 sm:p-6 text-xs sm:text-sm text-amber-200 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-3">
            <p>{effectiveError}</p>
            {!configError && (
              <button
                type="button"
                onClick={() => void loadMatches()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs px-3.5 py-2 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            )}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="pp-card rounded-2xl p-8 text-center text-sm text-slate-400">
          No {filter === "all" ? "" : filter} matches available right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {filtered.map((m) => (
            <MatchCard key={m.matchId} match={m} />
          ))}
        </div>
      )}
    </div>
  );
}
