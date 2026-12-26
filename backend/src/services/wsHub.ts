import http from "http";
import { WebSocket, WebSocketServer } from "ws";
import { isOriginAllowed } from "../config/cors";
import { Ball } from "../models/Ball";
import { Match } from "../models/Match";
import { serializeMatch } from "./matchStatsService";

export interface BallWsMessage {
  type: "ball";
  seq: number;
  matchId: string;
  ball: Record<string, unknown>;
  match?: Record<string, unknown>;
}

interface ClientSession {
  ws: WebSocket;
  matchId: string;
  isSyncing: boolean;
  lastSentSeq: number;
  liveBallQueue: BallWsMessage[];
  pendingOtherQueue: string[];
  isAlive: boolean;
}

class WebSocketHub {
  private wss: WebSocketServer | null = null;
  private clientsByMatch = new Map<string, Set<ClientSession>>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  attach(server: http.Server): void {
    if (this.wss) return;

    this.wss = new WebSocketServer({ noServer: true });

    server.on("upgrade", (req, socket, head) => {
      try {
        const origin = req.headers.origin;
        if (origin && !isOriginAllowed(origin)) {
          socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
          socket.destroy();
          return;
        }

        const parsedUrl = new URL(req.url || "/", "http://ws.internal");
        if (parsedUrl.pathname !== "/ws") {
          socket.destroy();
          return;
        }

        this.wss?.handleUpgrade(req, socket, head, (ws) => {
          this.wss?.emit("connection", ws, req, parsedUrl);
        });
      } catch {
        socket.destroy();
      }
    });

    this.wss.on("connection", (ws: WebSocket, _req: http.IncomingMessage, parsedUrl?: URL) => {
      const urlObj = parsedUrl || new URL(_req.url || "/ws", "http://ws.internal");
      const matchId = (urlObj.searchParams.get("matchId") || "demo").trim() || "demo";
      const sinceRaw = urlObj.searchParams.get("since");
      const parsedSince = sinceRaw !== null ? Number(sinceRaw) : 0;
      const since = Number.isFinite(parsedSince) && parsedSince >= 0 ? Math.floor(parsedSince) : 0;

      void this.handleClientConnection(ws, matchId, since);
    });

    this.heartbeatTimer = setInterval(() => {
      for (const clients of this.clientsByMatch.values()) {
        for (const client of clients) {
          if (!client.isAlive) {
            client.ws.terminate();
            clients.delete(client);
            continue;
          }
          client.isAlive = false;
          if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.ping();
          }
        }
      }
    }, 25_000);
  }

  private async handleClientConnection(ws: WebSocket, matchId: string, since: number): Promise<void> {
    const session: ClientSession = {
      ws,
      matchId,
      isSyncing: true,
      lastSentSeq: since,
      liveBallQueue: [],
      pendingOtherQueue: [],
      isAlive: true,
    };

    let room = this.clientsByMatch.get(matchId);
    if (!room) {
      room = new Set();
      this.clientsByMatch.set(matchId, room);
    }
    room.add(session);

    ws.on("pong", () => {
      session.isAlive = true;
    });

    ws.on("close", () => {
      const currentRoom = this.clientsByMatch.get(matchId);
      if (currentRoom) {
        currentRoom.delete(session);
        if (currentRoom.size === 0) {
          this.clientsByMatch.delete(matchId);
        }
      }
    });

    ws.on("error", () => {
      const currentRoom = this.clientsByMatch.get(matchId);
      if (currentRoom) {
        currentRoom.delete(session);
      }
    });

    try {
      const match = await Match.findOne({ matchId }).lean();
      if (!match) {
        this.safeSend(ws, JSON.stringify({ type: "error", message: `Match '${matchId}' not found` }));
        ws.close(1008, "Match not found");
        return;
      }

      // Query missed balls strictly greater than `since` ordered ascending by `seq`
      const missedBalls = await Ball.find({ matchId, seq: { $gt: since } })
        .sort({ seq: 1 })
        .lean();

      if (ws.readyState !== WebSocket.OPEN) return;

      for (const ball of missedBalls) {
        if (ball.seq <= session.lastSentSeq) continue;
        const msg: BallWsMessage = {
          type: "ball",
          seq: ball.seq,
          matchId,
          ball: ball as unknown as Record<string, unknown>,
        };
        this.safeSend(ws, JSON.stringify(msg));
        session.lastSentSeq = ball.seq;
      }

      // Drain any live ball events that arrived during DB catch-up, sorted by seq
      session.liveBallQueue.sort((a, b) => a.seq - b.seq);
      for (const queuedBall of session.liveBallQueue) {
        if (queuedBall.seq <= session.lastSentSeq) continue;
        this.safeSend(ws, JSON.stringify(queuedBall));
        session.lastSentSeq = queuedBall.seq;
      }
      session.liveBallQueue = [];

      // Refresh match after catch-up and send authoritative snapshot
      const freshMatch = await Match.findOne({ matchId }).lean();
      if (freshMatch && ws.readyState === WebSocket.OPEN) {
        this.safeSend(
          ws,
          JSON.stringify({
            type: "snapshot",
            matchId,
            lastSeq: session.lastSentSeq,
            match: serializeMatch(freshMatch),
          })
        );
      }

      // Drain non-ball events queued during initial sync
      for (const raw of session.pendingOtherQueue) {
        this.safeSend(ws, raw);
      }
      session.pendingOtherQueue = [];
      session.isSyncing = false;
    } catch (err) {
      console.error("WebSocket sync error:", err);
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, "Sync failed");
      }
    }
  }

  private safeSend(ws: WebSocket, payload: string): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }

  broadcastBall(matchId: string, payload: BallWsMessage): void {
    const room = this.clientsByMatch.get(matchId);
    if (!room) return;

    const encoded = JSON.stringify(payload);
    for (const session of room) {
      if (session.ws.readyState !== WebSocket.OPEN) continue;

      if (session.isSyncing) {
        session.liveBallQueue.push(payload);
        continue;
      }

      if (payload.seq <= session.lastSentSeq) {
        continue;
      }

      session.lastSentSeq = payload.seq;
      this.safeSend(session.ws, encoded);
    }
  }

  broadcastEvent(matchId: string, event: Record<string, unknown>): void {
    const room = this.clientsByMatch.get(matchId);
    if (!room) return;

    const encoded = JSON.stringify(event);
    for (const session of room) {
      if (session.ws.readyState !== WebSocket.OPEN) continue;
      if (session.isSyncing) {
        session.pendingOtherQueue.push(encoded);
        continue;
      }
      this.safeSend(session.ws, encoded);
    }
  }

  getConnectedCount(matchId?: string): number {
    if (matchId) {
      return this.clientsByMatch.get(matchId)?.size || 0;
    }
    let total = 0;
    for (const room of this.clientsByMatch.values()) {
      total += room.size;
    }
    return total;
  }

  close(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.wss) {
      for (const room of this.clientsByMatch.values()) {
        for (const session of room) {
          session.ws.terminate();
        }
      }
      this.clientsByMatch.clear();
      this.wss.close();
      this.wss = null;
    }
  }
}

export const wsHub = new WebSocketHub();
