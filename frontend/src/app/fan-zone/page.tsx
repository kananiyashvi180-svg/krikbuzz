"use client";

import { MessageSquare, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { FanChatPanel } from "../../components/FanChatPanel";
import { ScoreboardHeader } from "../../components/ScoreboardHeader";
import { useMatchSocket } from "../../hooks/useMatchSocket";

export default function FanZonePage() {
  const { match, balls, chatMessages, connectionState, loading, error, appendLocalChat } =
    useMatchSocket("demo");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-sky-400" />
            Fan Zone
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Real-time match chat guarded by Google Gemini moderation
          </p>
        </div>
        <Link
          href="/matches/demo"
          className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2 text-xs font-semibold text-sky-300"
        >
          Match Centre &rarr;
        </Link>
      </div>

      {loading ? (
        <div className="h-72 rounded-2xl glass-card animate-pulse" />
      ) : error || !match ? (
        <div className="glass-card rounded-2xl p-6 text-sm text-rose-300">
          {error || "Unable to connect to Fan Zone"}
        </div>
      ) : (
        <>
          <ScoreboardHeader match={match} balls={balls} connectionState={connectionState} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <FanChatPanel
                matchId="demo"
                messages={chatMessages}
                onMessageSent={appendLocalChat}
              />
            </div>

            <div className="lg:col-span-4 glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Stadium Chat Guidelines
              </div>
              <ul className="space-y-2 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                <li>Authenticated fans only — sign in from Profile to participate.</li>
                <li>Maximum 5 messages per 10 seconds per fan to keep the feed readable.</li>
                <li>Every message passes AI &amp; fallback safety moderation before broadcast.</li>
                <li>Abusive language, slurs, harassment, and spam links are rejected (HTTP 422).</li>
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
