import http from "http";
import { createApp } from "./app";
import { getAllowedOrigins } from "./config/cors";
import { env } from "./config/env";
import { connectDatabase, disconnectDatabase } from "./db/connect";
import { matchSimulator } from "./services/simulatorService";
import { wsHub } from "./services/wsHub";

function validateProductionEnvironment(): void {
  if (env.nodeEnv !== "production") return;

  if (!process.env.MONGODB_URI || /127\.0\.0\.1|localhost/.test(env.mongodbUri)) {
    throw new Error("MONGODB_URI must be set to a valid MongoDB Atlas URI in production");
  }
  if (!process.env.JWT_SECRET || env.jwtSecret === "krikbuzz-dev-jwt-secret-change-in-prod") {
    throw new Error("JWT_SECRET must be set to a secure production secret");
  }
  if (!process.env.CLIENT_URL) {
    console.warn("CLIENT_URL not explicitly set; allowing configured Vercel production origins.");
  }
}

async function startServer() {
  validateProductionEnvironment();
  await connectDatabase(env.mongodbUri);
  await matchSimulator.ensureMatchesSeeded();

  const app = createApp();
  const server = http.createServer(app);

  wsHub.attach(server);

  if (!env.disableAutoSim) {
    matchSimulator.start();
  }

  server.listen(env.port, "0.0.0.0", () => {
    console.log(`Krikbuzz Live backend listening on 0.0.0.0:${env.port}`);
    console.log(`Allowed CORS origins: ${getAllowedOrigins().join(", ")}`);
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
