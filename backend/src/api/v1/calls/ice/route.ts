import { createHmac } from "node:crypto";
import { userRoute } from "@/lib/http";
import { env } from "@/lib/env";
/** TURN credentials follow coturn's time-limited shared-secret scheme and expire after an hour. */
export const GET = userRoute(async () => {
  const iceServers: { urls: string[]; username?: string; credential?: string }[] = [];
  if (env.stunUrls.length) iceServers.push({ urls: env.stunUrls });
  const turn = env.turnUrls.length > 0 && !!env.turnSecret;
  if (turn) {
    const username = String(Math.floor(Date.now() / 1000) + 3600);
    iceServers.push({ urls: env.turnUrls, username, credential: createHmac("sha1", env.turnSecret).update(username).digest("base64") });
  }
  return { iceServers, iceTransportPolicy: turn && env.turnRelayOnly ? "relay" : "all" };
}, { name: "ice", max: 60, seconds: 600 });
