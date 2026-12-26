"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  fetchChatMessages,
  fetchMatchDetail,
  fetchMatchLeaderboard,
  getBackendConfigError,
  getWsUrl,
} from "../lib/api";
import {
  BallEvent,
  ChatMessageItem,
  LeaderboardEntry,
  MatchData,
} from "../lib/types";

export type WsConnectionState = "connecting" | "live" | "reconnecting" | "offline";

export function useMatchSocket(matchId: string) {
  const [match, setMatch] = useState<MatchData | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [connectionState, setConnectionState] = useState<WsConnectionState>("connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedSeq, setLastUpdatedSeq] = useState<number>(0);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const lastSeqRef = useRef<number>(0);
  const seenSeqsRef = useRef<Set<number>>(new Set());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mergeBalls = useCallback((incoming: BallEvent[]) => {
    if (!incoming.length) return;
    setBalls((prev) => {
      const next = [...prev];
      let added = false;
      for (const b of incoming) {
        if (!seenSeqsRef.current.has(b.seq)) {
          seenSeqsRef.current.add(b.seq);
          next.push(b);
          added = true;
        }
        if (b.seq > lastSeqRef.current) {
          lastSeqRef.current = b.seq;
        }
      }
      if (!added) return prev;
      next.sort((a, b) => a.seq - b.seq);
      setLastUpdatedSeq(lastSeqRef.current);
      return next.slice(-120);
    });
  }, []);

  const closeActiveSocket = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      const existing = wsRef.current;
      wsRef.current = null;
      existing.onopen = null;
      existing.onmessage = null;
      existing.onerror = null;
      existing.onclose = null;
      if (
        existing.readyState === WebSocket.OPEN ||
        existing.readyState === WebSocket.CONNECTING
      ) {
        existing.close();
      }
    }
  }, []);

  const configError = getBackendConfigError();

  useEffect(() => {
    if (configError) return;
    let cancelled = false;
    let attempt = 0;

    const connectWs = () => {
      if (cancelled) return;

      closeActiveSocket();
      setConnectionState(attempt === 0 ? "connecting" : "reconnecting");

      let wsUrl = "";
      try {
        wsUrl = getWsUrl(matchId, lastSeqRef.current);
      } catch (err) {
        setConnectionState("offline");
        setError(err instanceof Error ? err.message : "WebSocket configuration error");
        return;
      }

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled || wsRef.current !== ws) {
          ws.close();
          return;
        }
        attempt = 0;
        setConnectionState("live");
      };

      ws.onmessage = (event) => {
        if (cancelled || wsRef.current !== ws) return;
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === "ball" && msg.ball) {
            const incomingBall: BallEvent = msg.ball;
            if (msg.match) {
              setMatch((prevMatch) => {
                if (prevMatch && msg.match.cycleNumber !== prevMatch.cycleNumber) {
                  seenSeqsRef.current = new Set();
                  setBalls([]);
                }
                return msg.match;
              });
            }
            mergeBalls([incomingBall]);
          } else if (msg.type === "snapshot" && msg.match) {
            setMatch((prevMatch) => {
              if (prevMatch && msg.match.cycleNumber !== prevMatch.cycleNumber) {
                seenSeqsRef.current = new Set();
                setBalls([]);
              }
              return msg.match;
            });
            if (typeof msg.lastSeq === "number" && msg.lastSeq > lastSeqRef.current) {
              lastSeqRef.current = msg.lastSeq;
              setLastUpdatedSeq(msg.lastSeq);
            }
          } else if (msg.type === "commentary" && typeof msg.seq === "number") {
            setBalls((prev) =>
              prev.map((b) =>
                b.seq === msg.seq ? { ...b, aiCommentary: msg.aiCommentary || b.aiCommentary } : b
              )
            );
          } else if (msg.type === "chat" && msg.message) {
            setChatMessages((prev) => {
              if (prev.some((m) => m._id === msg.message._id)) return prev;
              return [...prev, msg.message].slice(-100);
            });
          } else if (msg.type === "leaderboard" && Array.isArray(msg.leaderboard)) {
            setLeaderboard(msg.leaderboard);
          } else if (msg.type === "innings_summary" && Array.isArray(msg.highlights)) {
            setMatch((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                innings: prev.innings.map((inn) =>
                  inn.inningsNumber === msg.innings ? { ...inn, highlights: msg.highlights } : inn
                ),
              };
            });
          } else if (msg.type === "error" && typeof msg.message === "string") {
            setError(msg.message);
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      ws.onclose = () => {
        if (cancelled || wsRef.current !== ws) return;
        wsRef.current = null;
        setConnectionState("reconnecting");
        attempt += 1;
        const delayMs = Math.min(5000, 1200 * attempt);
        reconnectTimerRef.current = setTimeout(connectWs, delayMs);
      };

      ws.onerror = () => {
        if (wsRef.current === ws && ws.readyState !== WebSocket.CLOSED) {
          ws.close();
        }
      };
    };

    const initAndConnect = async () => {
      seenSeqsRef.current = new Set();
      lastSeqRef.current = 0;

      try {
        const [detail, chat, lb] = await Promise.all([
          fetchMatchDetail(matchId),
          fetchChatMessages(matchId),
          fetchMatchLeaderboard(matchId),
        ]);
        if (cancelled) return;

        setMatch(detail.match);
        const currentCycleBalls = detail.balls.filter(
          (b) => b.cycleNumber === detail.match.cycleNumber
        );
        seenSeqsRef.current = new Set(currentCycleBalls.map((b) => b.seq));
        const maxSeq = detail.balls.reduce(
          (max, b) => Math.max(max, b.seq),
          detail.match.lastSeq || 0
        );
        lastSeqRef.current = maxSeq;
        setLastUpdatedSeq(maxSeq);
        setBalls(currentCycleBalls);
        setChatMessages(chat);
        setLeaderboard(lb);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load match");
        if (err instanceof ApiError && err.code === "BACKEND_NOT_CONFIGURED") {
          setConnectionState("offline");
          setLoading(false);
          return;
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          connectWs();
        }
      }
    };

    void initAndConnect();

    return () => {
      cancelled = true;
      closeActiveSocket();
    };
  }, [matchId, reloadNonce, configError, mergeBalls, closeActiveSocket]);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadNonce((n) => n + 1);
  }, []);

  const appendLocalChat = useCallback((message: ChatMessageItem) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m._id === message._id)) return prev;
      return [...prev, message].slice(-100);
    });
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const lb = await fetchMatchLeaderboard(matchId);
      setLeaderboard(lb);
    } catch {
      // Ignore refresh error
    }
  }, [matchId]);

  return {
    match,
    balls,
    chatMessages,
    leaderboard,
    connectionState: configError ? ("offline" as WsConnectionState) : connectionState,
    loading: configError ? false : loading,
    error: configError || error,
    lastUpdatedSeq,
    reload,
    appendLocalChat,
    refreshLeaderboard,
  };
}
