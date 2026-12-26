"use client";

import { Bot, Loader2, Send, Sparkles } from "lucide-react";
import React, { useState } from "react";
import { ApiError, askMatchAI } from "../lib/api";

const SUGGESTED_QUESTIONS = [
  "Who is the top scorer?",
  "How many runs have been scored?",
  "How many wickets have fallen?",
  "What is the current run rate?",
  "How many overs are completed?",
  "Who is bowling?",
];

interface QaEntry {
  id: string;
  question: string;
  answer: string;
  isError?: boolean;
}

export function AskMatchPanel({ matchId, title }: { matchId: string; title?: string }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QaEntry[]>([]);

  const submitQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setQuestion("");

    try {
      const answer = await askMatchAI(matchId, trimmed);
      setHistory((prev) => [
        ...prev,
        { id: `${Date.now()}-${Math.random()}`, question: trimmed, answer },
      ]);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to reach Ask the Match AI";
      setHistory((prev) => [
        ...prev,
        { id: `${Date.now()}-${Math.random()}`, question: trimmed, answer: msg, isError: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Bot className="h-4 w-4 text-sky-400" />
            Ask the Match AI
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Grounded exclusively in live MongoDB match stats{title ? ` (${title})` : ""}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase text-sky-300">
          <Sparkles className="h-3 w-3" />
          Gemini AI
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => void submitQuestion(q)}
            className="text-[11px] rounded-full bg-white/5 hover:bg-sky-500/15 border border-white/10 hover:border-sky-400/40 px-2.5 py-1 text-slate-300 hover:text-sky-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation Feed */}
      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
        {history.length === 0 ? (
          <div className="rounded-xl bg-[#060c1b]/65 border border-white/5 p-3.5 text-xs text-slate-400">
            Ask any factual question about runs, wickets, overs, strike rates, current batters, or bowlers.
          </div>
        ) : (
          history.map((item) => (
            <div key={item.id} className="space-y-1.5">
              <div className="text-xs font-semibold text-sky-300 bg-sky-500/10 border border-sky-400/20 rounded-xl px-3 py-2">
                Q: {item.question}
              </div>
              <div
                className={`text-xs sm:text-sm rounded-xl px-3 py-2.5 border leading-relaxed ${
                  item.isError
                    ? "bg-rose-500/10 border-rose-500/30 text-rose-200"
                    : "bg-[#060c1b]/85 border-white/10 text-slate-100"
                }`}
              >
                {item.answer}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-sky-300 px-2 py-1">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Checking live match database...
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={400}
          placeholder="Ask about top scorer, run rate, bowler..."
          className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#040814] border border-white/15 focus:border-cyan-400 outline-none px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 hover:from-sky-300 hover:to-blue-400 disabled:opacity-40 text-slate-950 font-bold px-3.5 py-2.5 transition-colors cursor-pointer shrink-0"
          aria-label="Ask AI"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
