"use client";

import { FastForward, Pause, Play, RotateCcw, ShieldCheck, StepForward } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { ApiError, simulateMatchAction } from "../lib/api";
import { MatchData } from "../lib/types";

export function AdminSimControls({
  match,
  onActionDone,
}: {
  match: MatchData;
  onActionDone?: () => void;
}) {
  const { user, token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (!user || user.role !== "admin" || !token) {
    return null;
  }

  const runAction = async (
    payload: { action: "step" | "start" | "pause" | "reset"; count?: number },
    label: string
  ) => {
    setBusy(true);
    setNotice(null);
    try {
      await simulateMatchAction(match.matchId, payload, token);
      setNotice(`Admin action "${label}" applied`);
      onActionDone?.();
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-4 border border-amber-400/30 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
          <ShieldCheck className="h-4 w-4" />
          Admin Match Controls
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          Auto-Sim: {match.isSimulationActive ? "ACTIVE (3s)" : "PAUSED"}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction({ action: "step", count: 1 }, "+1 Ball")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 px-3 py-1.5 text-xs font-semibold text-sky-200 disabled:opacity-50 cursor-pointer"
        >
          <StepForward className="h-3.5 w-3.5" />
          +1 Ball
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction({ action: "step", count: 6 }, "+6 Balls")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 px-3 py-1.5 text-xs font-semibold text-sky-200 disabled:opacity-50 cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          +1 Over
        </button>

        {match.isSimulationActive ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction({ action: "pause" }, "Pause")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 px-3 py-1.5 text-xs font-semibold text-amber-200 disabled:opacity-50 cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" />
            Pause Auto
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction({ action: "start" }, "Resume")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            Start Auto
          </button>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction({ action: "reset" }, "New Cycle")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 disabled:opacity-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Match Cycle
        </button>
      </div>

      {notice && <p className="text-[11px] text-amber-200">{notice}</p>}
    </div>
  );
}
