"use client";

import { LogOut, ShieldCheck, Trophy, UserCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { AdminSimControls } from "../../components/AdminSimControls";
import { useAuth } from "../../context/AuthContext";
import { useMatchSocket } from "../../hooks/useMatchSocket";
import { ApiError, fetchMatchPredictions } from "../../lib/api";
import { PredictionRecord } from "../../lib/types";

export default function ProfilePage() {
  const { user, token, loading, login, signup, logout } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);

  const { match: demoMatch, reload: reloadDemo } = useMatchSocket("demo");

  useEffect(() => {
    if (!token) return;
    let active = true;
    void fetchMatchPredictions("demo", token)
      .then((res) => {
        if (active) setPredictions(res.predictions || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [token, demoMatch?.lastStartedOver]);

  const displayedPredictions = token ? predictions : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (mode === "signup") {
        await signup(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      setPassword("");
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl glass-card animate-pulse max-w-xl mx-auto" />;
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto mt-6">
        <div className="glass-card-highlight rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-extrabold text-white">
              {mode === "login" ? "Welcome Back" : "Join Krikbuzz Live"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              {mode === "login"
                ? "Sign in to submit over predictions and join fan chat."
                : "Create a fan account to compete on the live leaderboard."}
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-[#050a16] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "login" ? "bg-sky-500 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMsg(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "signup" ? "bg-sky-500 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 block">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full rounded-xl bg-[#050a16] border border-white/15 focus:border-sky-400 outline-none px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fan@example.com"
                className="w-full rounded-xl bg-[#050a16] border border-white/15 focus:border-sky-400 outline-none px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl bg-[#050a16] border border-white/15 focus:border-sky-400 outline-none px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-bold text-sm py-3 cursor-pointer"
            >
              {mode === "signup" ? (
                <>
                  <UserPlus className="h-4 w-4" />
                  {submitting ? "Creating account..." : "Create Account"}
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4" />
                  {submitting ? "Signing in..." : "Sign In"}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-card-highlight rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-white">{user.name}</h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                user.role === "admin"
                  ? "bg-amber-500/20 border border-amber-400/40 text-amber-300"
                  : "bg-sky-500/20 border border-sky-400/40 text-sky-300"
              }`}
            >
              {user.role === "admin" && <ShieldCheck className="h-3.5 w-3.5" />}
              {user.role}
            </span>
          </div>
          <p className="text-sm text-slate-400">{user.email}</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-[#050a16]/80 border border-sky-400/25 px-4 py-2.5 text-center">
            <div className="text-xs text-slate-400 flex items-center gap-1 justify-center">
              <Trophy className="h-3 w-3 text-amber-400" />
              Total Points
            </div>
            <div className="text-xl font-extrabold font-mono text-sky-300 tabular-nums">
              {user.totalPoints}
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      {user.role === "admin" && demoMatch && (
        <AdminSimControls match={demoMatch} onActionDone={() => void reloadDemo()} />
      )}

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Recent Demo Match Predictions</h2>
          <Link href="/predictions" className="text-xs font-semibold text-sky-300 hover:underline">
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
                className="flex items-center justify-between text-xs rounded-xl bg-[#050a16]/75 border border-white/10 px-4 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-slate-300">
                    Innings {p.innings} &bull; Over {p.over}
                  </span>
                  <span className="font-mono font-bold text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded">
                    {p.bucket}
                  </span>
                </div>
                {p.status === "scored" ? (
                  <span className="font-mono font-bold text-emerald-300">
                    +{p.pointsAwarded} pts (Actual: {p.actualRuns} runs / {p.actualBucket})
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
