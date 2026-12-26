"use client";

import { RefreshCw, Trophy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { LeaderboardTable } from "../../components/LeaderboardTable";
import { fetchGlobalLeaderboard, fetchMatchLeaderboard } from "../../lib/api";
import { LeaderboardEntry } from "../../lib/types";

export default function LeaderboardPage() {
  const [globalEntries, setGlobalEntries] = useState<LeaderboardEntry[]>([]);
  const [demoEntries, setDemoEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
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
  }, []);

  useEffect(() => {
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
    const timer = setInterval(() => void sync(), 6000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-400" />
            Fan Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Real-time rankings updated automatically as overs complete
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-2xl glass-card animate-pulse" />
          <div className="h-80 rounded-2xl glass-card animate-pulse" />
        </div>
      ) : error ? (
        <div className="glass-card rounded-2xl p-6 text-sm text-rose-300">{error}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LeaderboardTable entries={demoEntries} title="Demo Match Leaderboard" />
          <LeaderboardTable entries={globalEntries} title="All-Time Global Standings" />
        </div>
      )}
    </div>
  );
}
