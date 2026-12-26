"use client";

import { AlertTriangle, Bot } from "lucide-react";
import { useEffect, useState } from "react";
import { AskMatchPanel } from "../../components/AskMatchPanel";
import { ScoreboardHeader } from "../../components/ScoreboardHeader";
import { useMatchSocket } from "../../hooks/useMatchSocket";
import { fetchMatches, getBackendConfigError } from "../../lib/api";
import { MatchData } from "../../lib/types";

export default function AskAiPage() {
  const [selectedMatchId, setSelectedMatchId] = useState("demo");
  const [matches, setMatches] = useState<MatchData[]>([]);
  const configError = getBackendConfigError();

  useEffect(() => {
    if (configError) return;
    void fetchMatches()
      .then((list) => setMatches(list))
      .catch(() => undefined);
  }, [configError]);

  const { match, balls, connectionState, loading, error } = useMatchSocket(selectedMatchId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Bot className="h-5 w-5 sm:h-6 sm:w-6 text-sky-400" />
            Ask the Match AI
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            PITCHPULSE Telemetry Analyst &bull; Grounded strictly in MongoDB match records
          </p>
        </div>

        {matches.length > 0 && (
          <select
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="min-h-[42px] rounded-xl bg-[#091224] border border-cyan-400/30 px-3.5 py-2 text-xs font-semibold text-white outline-none"
            aria-label="Select match for AI queries"
          >
            {matches.map((m) => (
              <option key={m.matchId} value={m.matchId}>
                {m.shortTitle} ({m.status.toUpperCase()})
              </option>
            ))}
          </select>
        )}
      </div>

      {configError || error ? (
        <div className="pp-card rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{configError || error}</span>
        </div>
      ) : loading ? (
        <div className="h-52 rounded-3xl pp-card animate-pulse" />
      ) : match ? (
        <ScoreboardHeader match={match} balls={balls} connectionState={connectionState} />
      ) : null}

      <div className="max-w-3xl">
        <AskMatchPanel matchId={selectedMatchId} title={match?.shortTitle} />
      </div>
    </div>
  );
}
