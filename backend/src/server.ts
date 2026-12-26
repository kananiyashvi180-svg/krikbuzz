import http from "http";
import { createApp } from "./app";
import { env } from "./config/env";
import { connectDatabase, disconnectDatabase } from "./db/connect";
import { matchSimulator } from "./services/simulatorService";
import { wsHub } from "./services/wsHub";

async function startServer() {
  await connectDatabase(env.mongodbUri);
  await matchSimulator.ensureMatchesSeeded();

  const app = createApp();
  const server = http.createServer(app);

  wsHub.attach(server);

  if (!env.disableAutoSim) {
    matchSimulator.start();
  }

  server.listen(env.port, () => {
    console.log(`Krikbuzz Live backend listening on port ${env.port}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    matchSimulator.stop();
    wsHub.close();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

startServer().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
