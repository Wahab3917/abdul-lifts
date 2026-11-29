import "server-only";
import { createHmac } from "node:crypto";

// Links to videos and posters, served by the Cloudflare Worker. Each link is
// signed and expires, so only someone the server already let read the video
// (through Supabase's access rules) gets a working link. worker/src/index.ts
// checks the same signature.

const workerUrl = (process.env.VIDEO_WORKER_URL ?? "").replace(/\/$/, "");
const secret = process.env.VIDEO_URL_SECRET ?? "";

export const hasVideoUrlEnv = Boolean(workerUrl && secret);

/** HMAC-SHA256 of "key:exp", base64url. Exported for tests. */
export function signature(key: string, exp: number, secretKey = secret) {
  return createHmac("sha256", secretKey).update(`${key}:${exp}`).digest("base64url");
}

/** Signed Worker URL for an R2 key, valid for `ttl` seconds (default 6 hours). */
export function signedVideoUrl(key: string, ttl = 6 * 3600) {
  if (!hasVideoUrlEnv) return null;
  // Round the expiry to the hour so URLs (and the browser cache) stay stable.
  const exp = Math.ceil((Date.now() / 1000 + ttl) / 3600) * 3600;
  const path = key.split("/").map(encodeURIComponent).join("/");
  return `${workerUrl}/v/${path}?exp=${exp}&sig=${signature(key, exp)}`;
}
