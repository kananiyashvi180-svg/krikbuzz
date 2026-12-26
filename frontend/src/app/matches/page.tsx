"use client";

import { Activity, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MatchCard } from "../../components/MatchCard";
import { fetchMatches } from "../../lib/api";
import { MatchData } from "../../lib/types";

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [filter, setFilter] = useState<"all" | "live" | "upcoming" | "completed">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    try {
      const list = await fetchMatches();
      setMatches(list);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch matches");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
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
    const timer = setInterval(() => void sync(), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const filtered = matches.filter((m) => {
    if (filter === "all") return true;
    if (filter === "live") return m.status === "live" || m.status === "innings_break";
    return m.status === filter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Activity className="h-6 w-6 text-sky-400" />
            Live Matches
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Select any match to enter the real-time WebSocket Match Centre
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(["all", "live", "upcoming", "completed"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                filter === tab
                  ? "bg-sky-500 text-slate-950"
                  : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10"
              }`}
            >
              {tab}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadMatches()}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
            title="Refresh matches"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="h-52 rounded-2xl glass-card animate-pulse" />
          <div className="h-52 rounded-2xl glass-card animate-pulse" />
        </div>
      ) : error ? (
        <div className="glass-card rounded-2xl p-6 text-sm text-rose-300">{error}</div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
          No {filter === "all" ? "" : filter} matches available right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((m) => (
            <MatchCard key={m.matchId} match={m} />
          ))}
        </div>
      )}
    </div>
  );
}
