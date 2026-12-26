"use client";

import { Bot } from "lucide-react";
import { useEffect, useState } from "react";
import { AskMatchPanel } from "../../components/AskMatchPanel";
import { ScoreboardHeader } from "../../components/ScoreboardHeader";
import { useMatchSocket } from "../../hooks/useMatchSocket";
import { fetchMatches } from "../../lib/api";
import { MatchData } from "../../lib/types";

export default function AskAiPage() {
  const [selectedMatchId, setSelectedMatchId] = useState("demo");
  const [matches, setMatches] = useState<MatchData[]>([]);

  useEffect(() => {
    void fetchMatches()
      .then((list) => setMatches(list))
      .catch(() => undefined);
  }, []);

  const { match, balls, connectionState, loading } = useMatchSocket(selectedMatchId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Bot className="h-6 w-6 text-sky-400" />
            Ask the Match AI
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Ask anything about live scores, player stats, strike rates, overs, and bowlers.
          </p>
        </div>

        {matches.length > 0 && (
          <select
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="rounded-xl bg-[#0a1224] border border-sky-400/30 px-3.5 py-2 text-xs font-semibold text-white outline-none"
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

      {!loading && match && (
        <ScoreboardHeader match={match} balls={balls} connectionState={connectionState} />
      )}

      <div className="max-w-3xl">
        <AskMatchPanel matchId={selectedMatchId} title={match?.shortTitle} />
      </div>
    </div>
  );
}
