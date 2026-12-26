"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { BallEvent } from "../lib/types";
import { BallPill } from "./BallPill";

export function BallByBallFeed({ balls }: { balls: BallEvent[] }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-bold text-white">Ball-by-Ball &amp; AI Commentary</h2>
          <p className="text-xs text-slate-400">Live updates delivered via WebSocket stream</p>
        </div>
        <span className="text-xs font-mono text-sky-300 bg-sky-500/10 border border-sky-400/25 rounded-full px-2.5 py-0.5">
          {ordered.length} balls
        </span>
      </div>

      {ordered.length === 0 ? (
        <div className="text-center py-8 text-sm text-slate-500">
          Waiting for the first delivery...
        </div>
      ) : (
        <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {ordered.map((ball) => (
              <motion.div
                key={ball.seq}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="rounded-xl bg-[#060c1b]/75 border border-white/10 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-sky-300">
                      {ball.oversDisplay}
                    </span>
                    <BallPill ball={ball} size="sm" />
                    <span className="text-xs font-semibold text-white">
                      {ball.bowler} to {ball.batsman}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {ball.scoreAfter.runs}/{ball.scoreAfter.wickets}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {ball.commentary}
                </p>

                {ball.aiCommentary && (
                  <div className="flex items-start gap-2 rounded-lg bg-sky-500/10 border border-sky-400/25 px-3 py-2 text-xs text-sky-100">
                    <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-sky-300 mr-1.5">AI Broadcast:</span>
                      <span>{ball.aiCommentary}</span>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
