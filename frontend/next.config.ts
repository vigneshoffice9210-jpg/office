import path from "node:path";
import type { NextConfig } from "next";

/** Pages only. The backend serves the API and sets the security headers on every response (backend/server.ts). */
const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The project folder, because pages also use the rules and types in backend/src/shared.
  turbopack: { root: path.resolve(__dirname, "..") },
  async redirects() {
    return [
      { source: "/signup", destination: "/register", permanent: false },
      { source: "/onboarding", destination: "/onboarding/profile", permanent: false },
      { source: "/app", destination: "/app/discover", permanent: false },
    ];
  },
};
export default config;
