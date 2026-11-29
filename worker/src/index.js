// Serves videos and posters from R2 to signed-in users of Abdul Lifts.
//
// Links look like /v/<key>?exp=<unix seconds>&sig=<base64url HMAC-SHA256 of "key:exp">.
// The Next.js app signs them (src/lib/video-urls.ts) only after Supabase's access
// rules let the user read the video. Supports Range requests so players can seek.

/** @param {string} s */
const bytes = (s) => new TextEncoder().encode(s);

/** @param {ArrayBuffer} buf */
function base64url(buf) {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Constant-time string compare. */
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function validSignature(secret, key, exp, sig) {
  const hmac = await crypto.subtle.importKey("raw", bytes(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = base64url(await crypto.subtle.sign("HMAC", hmac, bytes(`${key}:${exp}`)));
  return same(expected, sig);
}

const text = (body, status, extra = {}) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", ...extra } });

const worker = {
  /**
   * @param {Request} request
   * @param {{ VIDEOS: any, VIDEO_URL_SECRET: string }} env
   */
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return text("Method not allowed", 405, { allow: "GET, HEAD" });
    }

    const url = new URL(request.url);
    if (!url.pathname.startsWith("/v/")) return text("Not found", 404);

    let key;
    try {
      key = url.pathname.slice(3).split("/").map(decodeURIComponent).join("/");
    } catch {
      return text("Not found", 404);
    }
    const exp = Number(url.searchParams.get("exp"));
    const sig = url.searchParams.get("sig") ?? "";
    if (!env.VIDEO_URL_SECRET || !key || !Number.isInteger(exp) || exp < Date.now() / 1000) {
      return text("Link expired", 403);
    }
    if (!(await validSignature(env.VIDEO_URL_SECRET, key, exp, sig))) return text("Forbidden", 403);

    const object =
      request.method === "HEAD"
        ? await env.VIDEOS.head(key)
        : await env.VIDEOS.get(key, { range: request.headers, onlyIf: request.headers });
    if (object === null) return text("Not found", 404);

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("accept-ranges", "bytes");
    headers.set("cache-control", "private, max-age=3600");
    // Let the app draw frames from a signed video into a canvas (to repair posters).
    // The signature still decides who can read the file.
    headers.set("access-control-allow-origin", "*");
    headers.set("access-control-expose-headers", "content-range, content-length, accept-ranges, etag");

    // A conditional request matched (If-None-Match etc.): R2 returns no body.
    if (request.method === "GET" && !("body" in object)) return new Response(null, { status: 304, headers });

    const size = object.size;
    const range = request.method === "GET" ? object.range : undefined;
    if (range && request.headers.has("range")) {
      let offset;
      let length;
      if ("suffix" in range && range.suffix !== undefined) {
        length = Math.min(range.suffix, size);
        offset = size - length;
      } else {
        offset = range.offset ?? 0;
        length = range.length ?? size - offset;
      }
      headers.set("content-range", `bytes ${offset}-${offset + length - 1}/${size}`);
      headers.set("content-length", String(length));
      return new Response(object.body, { status: 206, headers });
    }

    headers.set("content-length", String(size));
    return new Response(request.method === "HEAD" ? null : object.body, { status: 200, headers });
  },
};

export default worker;
