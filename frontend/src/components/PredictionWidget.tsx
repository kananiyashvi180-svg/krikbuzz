"use client";

import { CheckCircle2, Clock, Lock, Sparkles, Target } from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { ApiError, fetchMatchPredictions, submitMatchPrediction } from "../lib/api";
import { MatchData, PredictionBucket, PredictionRecord } from "../lib/types";

const BUCKETS: Array<{ value: PredictionBucket; label: string; hint: string }> = [
  { value: "0-5", label: "0 – 5", hint: "Quiet over" },
  { value: "6-10", label: "6 – 10", hint: "Balanced over" },
  { value: "11+", label: "11+", hint: "Big hitting over" },
];

export function PredictionWidget({
  match,
  onPredicted,
}: {
  match: MatchData;
  onPredicted?: () => void;
}) {
  const { user, token } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket>("6-10");
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadPredictions = useCallback(async () => {
    try {
      const res = await fetchMatchPredictions(match.matchId, token);
      setPredictions(res.predictions || []);
    } catch {
      // Ignore silent fetch error
    }
  }, [match.matchId, token]);

  useEffect(() => {
    let active = true;
    void fetchMatchPredictions(match.matchId, token)
      .then((res) => {
        if (active) setPredictions(res.predictions || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [match.matchId, token, match.lastStartedOver, match.currentInnings, match.cycleNumber]);

  const targetOver = match.nextPredictableOver;
  const targetInnings = match.currentInnings;

  const alreadyPredictedForTarget =
    targetOver !== null &&
    predictions.some((p) => p.innings === targetInnings && p.over === targetOver);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || targetOver === null) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      await submitMatchPrediction(
        match.matchId,
        {
          innings: targetInnings,
          over: targetOver,
          bucket: selectedBucket,
        },
        token
      );
      setFeedback({
        type: "success",
        text: `Locked in "${selectedBucket}" runs for Innings ${targetInnings}, Over ${targetOver}!`,
      });
      await loadPredictions();
      onPredicted?.();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to submit prediction";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Target className="h-4 w-4 text-sky-400" />
            Over Run Predictions
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Exact bucket: <strong className="text-sky-300">10 pts</strong> &bull; Adjacent:{" "}
            <strong className="text-emerald-300">3 pts</strong>
          </p>
        </div>

        {targetOver !== null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
            <Clock className="h-3 w-3" />
            Inn {targetInnings} &bull; Ov {targetOver} Open
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
            <Lock className="h-3 w-3" />
            Locked
          </span>
        )}
      </div>

      {match.lastStartedOver > 0 && (
        <div className="rounded-xl bg-[#060c1b]/80 border border-white/10 px-3 py-2 text-xs text-slate-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-amber-400" />
            Over {match.lastStartedOver} in progress (locked)
          </span>
          {targetOver && (
            <span className="font-mono text-sky-300 font-semibold">Next: Over {targetOver}</span>
          )}
        </div>
      )}

      {!user ? (
        <div className="rounded-xl bg-sky-500/5 border border-sky-400/20 p-4 text-center space-y-2.5">
          <p className="text-xs text-slate-300">
            Sign in to predict upcoming overs and climb the live fan leaderboard.
          </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[42px] rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 hover:from-sky-300 hover:to-blue-400 text-slate-950 font-bold text-xs px-4 py-2 transition-colors"
            >
              Sign In to Predict
            </Link>
        </div>
      ) : targetOver === null ? (
        <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-xs text-slate-400">
          Predictions are closed for this innings. Waiting for next phase...
        </div>
      ) : alreadyPredictedForTarget ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-3.5 flex items-center gap-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>
            You have predicted Over {targetOver} (Innings {targetInnings}). Scoring updates automatically when the over ends!
          </span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {BUCKETS.map((b) => {
              const active = selectedBucket === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  onClick={() => setSelectedBucket(b.value)}
                  className={`rounded-xl border p-2.5 text-center transition-all ${
                    active
                      ? "bg-sky-500/20 border-sky-400 text-white shadow-[0_0_18px_rgba(0,180,255,0.25)]"
                      : "bg-[#060c1b]/80 border-white/10 text-slate-300 hover:border-sky-400/40"
                  }`}
                >
                  <div className="font-mono font-bold text-sm">{b.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{b.hint}</div>
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm py-2.5 transition-all cursor-pointer"
          >
            {submitting
              ? "Submitting..."
              : `Predict "${selectedBucket}" for Over ${targetOver}`}
          </button>
        </form>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-3 py-2 text-xs border ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {user && predictions.length > 0 && (
        <div className="pt-2 border-t border-white/10 space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-sky-400" />
            Your Predictions
          </div>
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {predictions.map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between text-xs rounded-lg bg-[#060c1b]/70 border border-white/5 px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-300">
                    Inn {p.innings} Ov {p.over}
                  </span>
                  <span className="font-mono font-bold text-sky-300 bg-sky-500/10 px-1.5 py-0.5 rounded">
                    {p.bucket}
                  </span>
                </div>
                {p.status === "scored" ? (
                  <span
                    className={`font-mono font-bold ${
                      p.pointsAwarded === 10
                        ? "text-emerald-300"
                        : p.pointsAwarded === 3
                          ? "text-amber-300"
                          : "text-slate-400"
                    }`}
                  >
                    +{p.pointsAwarded} pts ({p.actualRuns}r)
                  </span>
                ) : (
                  <span className="text-slate-400 italic">Pending</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
