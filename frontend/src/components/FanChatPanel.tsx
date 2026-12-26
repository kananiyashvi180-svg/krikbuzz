"use client";

import { AlertTriangle, MessageSquare, Send, ShieldAlert } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { ApiError, postChatMessage } from "../lib/api";
import { ChatMessageItem } from "../lib/types";

export function FanChatPanel({
  matchId,
  messages,
  onMessageSent,
}: {
  matchId: string;
  messages: ChatMessageItem[];
  onMessageSent?: (msg: ChatMessageItem) => void;
}) {
  const { user, token } = useAuth();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !text.trim()) return;

    setSending(true);
    setErrorMsg(null);
    try {
      const saved = await postChatMessage(matchId, text.trim(), token);
      onMessageSent?.(saved);
      setText("");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) {
          setErrorMsg(`Blocked by AI Moderation: ${err.message}`);
        } else if (err.status === 429) {
          setErrorMsg(err.message);
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg("Unable to send message");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-5 flex flex-col h-[460px]">
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-sky-400" />
            Live Fan Chat
          </h2>
          <p className="text-[11px] text-slate-400">
            AI Moderated &bull; Max 5 messages / 10s
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400">{messages.length} msgs</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 mb-3">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-4">
            No fan messages yet. Start the stadium buzz!
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m._id}
              className="rounded-xl bg-[#060c1b]/80 border border-white/10 px-3 py-2 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 font-semibold text-sky-300">
                  <span>{m.userName}</span>
                  {m.userRole === "admin" && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] uppercase font-bold">
                      Admin
                    </span>
                  )}
                </div>
                <span className="text-slate-500 font-mono">
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-100 break-words">{m.text}</p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {errorMsg && (
        <div className="mb-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-200 flex items-start gap-2 shrink-0">
          {errorMsg.includes("Moderation") ? (
            <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          )}
          <span>{errorMsg}</span>
        </div>
      )}

      {user ? (
        <form onSubmit={handleSend} className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder="Cheer for your team..."
            className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#040814] border border-white/15 focus:border-cyan-400 outline-none px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 hover:from-sky-300 hover:to-blue-400 disabled:opacity-40 text-slate-950 font-bold px-3.5 py-2.5 transition-colors cursor-pointer shrink-0"
            aria-label="Send chat message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <div className="rounded-xl bg-sky-500/5 border border-cyan-400/20 p-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs text-slate-300">Sign in to post in live chat</span>
          <Link
            href="/login"
            className="inline-flex items-center justify-center min-h-[38px] rounded-lg bg-gradient-to-r from-sky-400 to-blue-500 hover:from-sky-300 hover:to-blue-400 text-slate-950 font-bold text-xs px-3.5 py-1.5"
          >
            Sign In
          </Link>
        </div>
      )}
    </div>
  );
}
