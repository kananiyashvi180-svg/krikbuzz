"use client";

import { AlertTriangle, RefreshCw, Trophy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { LeaderboardTable } from "../../components/LeaderboardTable";
import { fetchGlobalLeaderboard, fetchMatchLeaderboard, getBackendConfigError } from "../../lib/api";
import { LeaderboardEntry } from "../../lib/types";

export default function LeaderboardPage() {
  const [globalEntries, setGlobalEntries] = useState<LeaderboardEntry[]>([]);
  const [demoEntries, setDemoEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const configError = getBackendConfigError();

  const loadData = useCallback(async () => {
    if (configError) return;
    try {
      const [g, d] = await Promise.all([
        fetchGlobalLeaderboard(),
        fetchMatchLeaderboard("demo"),
      ]);
      setGlobalEntries(g);
      setDemoEntries(d);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leaderboard");
    } finally {
      setLoading(false);
    }
  }, [configError]);

  useEffect(() => {
    if (configError) return;
    let active = true;
    const sync = async () => {
      try {
        const [g, d] = await Promise.all([
          fetchGlobalLeaderboard(),
          fetchMatchLeaderboard("demo"),
        ]);
        if (!active) return;
        setGlobalEntries(g);
        setDemoEntries(d);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load leaderboard");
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Trophy className="h-5 w-5 sm:h-6 sm:w-6 text-amber-400" />
            Fan Leaderboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            PITCHPULSE live rankings updated automatically as overs complete
          </p>
        </div>
        {!configError && (
          <button
            type="button"
            onClick={() => void loadData()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        )}
      </div>

      {effectiveLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-2xl pp-card animate-pulse" />
          <div className="h-80 rounded-2xl pp-card animate-pulse" />
        </div>
      ) : effectiveError ? (
        <div className="pp-card rounded-2xl p-5 sm:p-6 text-xs sm:text-sm text-amber-200 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <span>{effectiveError}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LeaderboardTable entries={demoEntries} title="Demo Match Leaderboard" />
          <LeaderboardTable entries={globalEntries} title="All-Time Global Standings" />
        </div>
      )}
    </div>
  );
}
