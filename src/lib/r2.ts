import "server-only";
import { AwsClient } from "aws4fetch";

// R2 through its S3 API. Uploads go straight from the phone to R2 with presigned
// URLs; the server only signs, checks and deletes.

const accountId = process.env.R2_ACCOUNT_ID ?? "";
const accessKeyId = process.env.R2_ACCESS_KEY_ID ?? "";
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY ?? "";
const bucket = process.env.R2_BUCKET ?? "";

export const hasR2Env = Boolean(accountId && accessKeyId && secretAccessKey && bucket);

let client: AwsClient | null = null;
function r2() {
  if (!hasR2Env) throw new Error("R2 is not configured (R2_* environment variables).");
  client ??= new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" });
  return client;
}

function objectUrl(key: string) {
  const path = key.split("/").map(encodeURIComponent).join("/");
  return new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${path}`);
}

/** A URL the browser can PUT the file to for the next `expiresIn` seconds. */
export async function presignPut(key: string, contentType: string, expiresIn = 3600) {
  const url = objectUrl(key);
  url.searchParams.set("X-Amz-Expires", String(expiresIn));
  const signed = await r2().sign(
    new Request(url, { method: "PUT", headers: { "content-type": contentType } }),
    { aws: { signQuery: true } },
  );
  return signed.url;
}

/** Size in bytes if the object exists, otherwise null. */
export async function headObject(key: string) {
  const res = await r2().fetch(objectUrl(key), { method: "HEAD" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`R2 HEAD ${res.status}`);
  return Number(res.headers.get("content-length") ?? 0);
}

/** Deletes an object; missing objects are fine. */
export async function deleteObject(key: string) {
  const res = await r2().fetch(objectUrl(key), { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${res.status}`);
}
