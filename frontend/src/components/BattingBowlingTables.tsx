"use client";

import { useState } from "react";
import { InningsState } from "../lib/types";

export function BattingBowlingTables({
  inningsList,
  currentInnings,
}: {
  inningsList: InningsState[];
  currentInnings: 1 | 2;
}) {
  const [selectedInnings, setSelectedInnings] = useState<number>(currentInnings);

  const displayed =
    inningsList.find((i) => i.inningsNumber === selectedInnings) ||
    inningsList.find((i) => i.inningsNumber === currentInnings) ||
    inningsList[0];

  if (!displayed) return null;

  const activeBatters = displayed.batsmen.filter(
    (b) => b.balls > 0 || b.isStriker || b.isNonStriker || b.isOut
  );
  const activeBowlers = displayed.bowlers.filter(
    (bw) => bw.balls > 0 || bw.wides > 0 || bw.noBalls > 0 || bw.isCurrent
  );

  return (
    <div className="pp-card rounded-2xl p-4 sm:p-5 space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white">Innings Scorecard</h2>
          <p className="text-xs text-slate-400 break-words">
            {displayed.battingTeam} vs {displayed.bowlingTeam} &bull; Extras:{" "}
            {displayed.wides + displayed.noBalls} (Wd {displayed.wides}, NB {displayed.noBalls})
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#040814] p-1 border border-white/10">
          {inningsList.map((inn) => (
            <button
              key={inn.inningsNumber}
              type="button"
              onClick={() => setSelectedInnings(inn.inningsNumber)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                displayed.inningsNumber === inn.inningsNumber
                  ? "bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950 font-bold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {inn.inningsNumber === 1 ? "1st Inn" : "2nd Inn"} ({inn.battingShortName})
            </button>
          ))}
        </div>
      </div>

      {/* Batting Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-2 pr-3 font-semibold">Batter</th>
              <th className="py-2 px-2 text-right font-semibold">R</th>
              <th className="py-2 px-2 text-right font-semibold">B</th>
              <th className="py-2 px-2 text-right font-semibold">4s</th>
              <th className="py-2 px-2 text-right font-semibold">6s</th>
              <th className="py-2 pl-2 text-right font-semibold">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {activeBatters.length > 0 ? (
              activeBatters.map((b) => (
                <tr key={b.name} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <span>{b.name}</span>
                      {b.isStriker && !b.isOut && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">
                          *
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {b.isOut ? b.dismissal : b.isStriker || b.isNonStriker ? "not out" : ""}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-white">
                    {b.runs}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                    {b.balls}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                    {b.fours}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                    {b.sixes}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-sky-300">
                    {b.strikeRate.toFixed(1)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-4 text-center text-slate-500">
                  Innings has not started yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Bowler Table */}
      <div className="overflow-x-auto pt-2 border-t border-white/10">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-2 pr-3 font-semibold">Bowler</th>
              <th className="py-2 px-2 text-right font-semibold">O</th>
              <th className="py-2 px-2 text-right font-semibold">M</th>
              <th className="py-2 px-2 text-right font-semibold">R</th>
              <th className="py-2 px-2 text-right font-semibold">W</th>
              <th className="py-2 pl-2 text-right font-semibold">ECON</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {activeBowlers.length > 0 ? (
              activeBowlers.map((bw) => (
                <tr key={bw.name} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3 font-semibold text-white flex items-center gap-1.5">
                    <span>{bw.name}</span>
                    {bw.isCurrent && (
                      <span className="h-2 w-2 rounded-full bg-sky-400 animate-pulse" title="Bowling now" />
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-200">
                    {bw.overs}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-400">
                    {bw.maidens}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-200">
                    {bw.runsConceded}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-sky-300">
                    {bw.wickets}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-slate-300">
                    {bw.economy.toFixed(2)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-4 text-center text-slate-500">
                  No overs bowled yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Fall of Wickets */}
      {displayed.fallOfWickets.length > 0 && (
        <div className="pt-2 border-t border-white/10">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-2">
            Fall of Wickets
          </div>
          <div className="flex flex-wrap gap-2">
            {displayed.fallOfWickets.map((fow) => (
              <span
                key={fow.wicketNumber}
                className="text-xs rounded-lg bg-rose-500/10 border border-rose-500/25 px-2.5 py-1 text-slate-200 font-mono"
              >
                {fow.wicketNumber}-{fow.score} ({fow.batter}, {fow.over} ov)
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
