"use client";

import { LogOut, ShieldCheck, Trophy } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { AdminSimControls } from "../../components/AdminSimControls";
import { AuthForm } from "../../components/AuthForm";
import { useAuth } from "../../context/AuthContext";
import { useMatchSocket } from "../../hooks/useMatchSocket";
import { fetchMatchPredictions, getBackendConfigError } from "../../lib/api";
import { PredictionRecord } from "../../lib/types";

export default function ProfilePage() {
  const { user, token, loading, logout } = useAuth();
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const { match: demoMatch, reload: reloadDemo } = useMatchSocket("demo");
  const configError = getBackendConfigError();

  useEffect(() => {
    if (!token || configError) return;
    let active = true;
    void fetchMatchPredictions("demo", token)
      .then((res) => {
        if (active) setPredictions(res.predictions || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [token, configError, demoMatch?.lastStartedOver]);

  const displayedPredictions = token ? predictions : [];

  if (loading) {
    return <div className="h-64 rounded-2xl pp-card animate-pulse max-w-xl mx-auto mt-4" />;
  }

  if (!user) {
    return (
      <div className="py-4 sm:py-8">
        <AuthForm initialMode="login" redirectOnSuccess={null} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="pp-card-hero rounded-2xl sm:rounded-3xl p-5 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white break-words">{user.name}</h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                user.role === "admin"
                  ? "bg-amber-500/20 border border-amber-400/40 text-amber-300"
                  : "bg-sky-500/20 border border-cyan-400/40 text-cyan-200"
              }`}
            >
              {user.role === "admin" && <ShieldCheck className="h-3.5 w-3.5" />}
              {user.role}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 truncate">{user.email}</p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4">
          <div className="rounded-2xl bg-[#040814]/85 border border-cyan-400/25 px-4 py-2 text-center">
            <div className="text-[11px] text-slate-400 flex items-center gap-1 justify-center">
              <Trophy className="h-3 w-3 text-amber-400" />
              Points
            </div>
            <div className="text-lg sm:text-xl font-extrabold font-mono text-cyan-300 tabular-nums">
              {user.totalPoints}
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      {user.role === "admin" && demoMatch && (
        <AdminSimControls match={demoMatch} onActionDone={() => void reloadDemo()} />
      )}

      <div className="pp-card rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">Recent Demo Match Predictions</h2>
          <Link href="/predictions" className="text-xs font-semibold text-cyan-300 hover:underline">
            Make a Prediction &rarr;
          </Link>
        </div>

        {displayedPredictions.length === 0 ? (
          <p className="text-xs text-slate-400">
            You haven&apos;t made any predictions in the current demo match cycle yet.
          </p>
        ) : (
          <div className="space-y-2">
            {displayedPredictions.map((p) => (
              <div
                key={p._id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-xl bg-[#040814]/80 border border-white/10 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-slate-300">
                    Inn {p.innings} &bull; Ov {p.over}
                  </span>
                  <span className="font-mono font-bold text-cyan-300 bg-sky-500/15 px-2 py-0.5 rounded">
                    {p.bucket}
                  </span>
                </div>
                {p.status === "scored" ? (
                  <span className="font-mono font-bold text-emerald-300">
                    +{p.pointsAwarded} pts ({p.actualRuns}r / {p.actualBucket})
                  </span>
                ) : (
                  <span className="text-slate-400 italic">Pending completion</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
