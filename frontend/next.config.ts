import type { NextConfig } from "next";
import path from "node:path";

if (process.env.NODE_ENV === "production") {
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  const wsUrl = (process.env.NEXT_PUBLIC_WS_URL || "").trim();
  const isLocal = (u: string) => /localhost|127\.0\.0\.1/i.test(u);

  if (!apiUrl || isLocal(apiUrl) || (wsUrl && isLocal(wsUrl))) {
    const msg =
      "WARNING: NEXT_PUBLIC_API_URL / NEXT_PUBLIC_WS_URL must point to the deployed production backend (never localhost) before production deployment.";
    if (process.env.STRICT_PROD_ENV === "true") {
      throw new Error(msg);
    }
    console.warn(msg);
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
