import "server-only";

const MAX_BYTES = 10 * 1024 * 1024;

/** Downloads the training spreadsheet from the Dropbox share link in DROPBOX_SHEET_URL. */
export async function downloadSheet(): Promise<Uint8Array> {
  const raw = process.env.DROPBOX_SHEET_URL;
  if (!raw) throw new Error("DROPBOX_SHEET_URL is not set.");

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("DROPBOX_SHEET_URL is not a valid link.");
  }
  if (url.protocol !== "https:" || !/(^|\.)dropbox\.com$/.test(url.hostname)) {
    throw new Error("DROPBOX_SHEET_URL must be a dropbox.com share link.");
  }
  url.searchParams.set("dl", "1"); // direct download instead of the preview page

  const res = await fetch(url, { signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Dropbox returned ${res.status}. Check the share link still works.`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) {
    throw new Error("The spreadsheet is larger than 10 MB.");
  }

  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_BYTES) throw new Error("The spreadsheet is larger than 10 MB.");
  // .xlsx files are zip archives, which start with "PK".
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error("Dropbox didn't return a spreadsheet. Check the share link.");
  }
  return bytes;
}
