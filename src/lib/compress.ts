// Runs in the browser. Shrinks a phone video before upload: H.264 MP4 at most
// 720p, 30 fps, about 20 MB a minute, with the index at the front (faststart) so
// playback starts at once. Falls back to the original file when the browser
// can't convert it (no WebCodecs, or a codec it can't decode).

export type PreparedVideo = {
  blob: Blob;
  contentType: string;
  poster: Blob | null;
  durationS: number | null;
  compressed: boolean;
};

const MAX_SHORT_SIDE = 720;
const VIDEO_BITRATE = 2_500_000;
const AUDIO_BITRATE = 96_000;
const POSTER_AT_S = 0.5;

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Original files are uploaded as-is, so their type has to be one the player accepts. */
function originalType(file: File) {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ext === "mov" ? "video/quicktime" : ext === "webm" ? "video/webm" : "video/mp4";
}

/**
 * True when a frame is (nearly) all black. Some phone decoders hand back empty frames
 * when busy; those made black posters, so they're rejected and another moment tried.
 */
export function isBlankFrame(source: CanvasImageSource) {
  const c = document.createElement("canvas");
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(source, 0, 0, 24, 24);
  const d = ctx.getImageData(0, 0, 24, 24).data;
  let max = 0;
  for (let i = 0; i < d.length; i += 4) max = Math.max(max, d[i], d[i + 1], d[i + 2]);
  return max < 20;
}

/** Moments to try for a poster: half a second in, then further along. */
const posterTimes = (duration: number) =>
  [POSTER_AT_S, 1.5, duration * 0.25, duration * 0.5].filter((t, i, all) => t < duration && all.indexOf(t) === i);

async function canvasToJpeg(canvas: HTMLCanvasElement | OffscreenCanvas) {
  if ("convertToBlob" in canvas) return canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 });
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
}

export async function prepareVideo(file: File, onProgress: (p: number) => void): Promise<PreparedVideo> {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") {
    return original(file);
  }
  try {
    return await compress(file, onProgress);
  } catch (err) {
    console.warn("Compression failed, uploading the original", err);
    return original(file);
  }
}

async function compress(file: File, onProgress: (p: number) => void): Promise<PreparedVideo> {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) return original(file);

  const durationS = await input.computeDuration();
  const w = track.displayWidth;
  const h = track.displayHeight;
  const scale = Math.min(1, MAX_SHORT_SIDE / Math.min(w, h));

  const output = new mb.Output({
    format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
    target: new mb.BufferTarget(),
  });
  const conversion = await mb.Conversion.init({
    input,
    output,
    video: {
      width: even(w * scale),
      height: even(h * scale),
      fit: "contain",
      codec: "avc",
      bitrate: VIDEO_BITRATE,
      frameRate: 30,
      // A key frame every second keeps seeking and frame stepping quick.
      keyFrameInterval: 1,
    },
    audio: { codec: "aac", bitrate: AUDIO_BITRATE },
    showWarnings: false,
  });
  if (!conversion.isValid) return original(file);

  conversion.onProgress = (p) => onProgress(p);
  await conversion.execute();
  const buffer = output.target.buffer;
  if (!buffer) return original(file);

  // Poster: a frame half a second in (the setup, not a black first frame).
  let poster: Blob | null = null;
  try {
    const sink = new mb.CanvasSink(track, { width: even(w * scale), height: even(h * scale), fit: "contain" });
    for (const t of posterTimes(durationS)) {
      const frame = await sink.getCanvas(t);
      if (frame && !isBlankFrame(frame.canvas)) {
        poster = await canvasToJpeg(frame.canvas);
        break;
      }
    }
  } catch {
    poster = null;
  }
  const blob = new Blob([buffer], { type: "video/mp4" });
  // Second try: let the browser's own player grab the frame from the finished file.
  if (!poster) poster = (await fromVideoElement(blob)).poster;

  return { blob, contentType: "video/mp4", poster, durationS, compressed: true };
}

/** Upload the file untouched; still try for a duration and a poster with a <video> element. */
async function original(file: File): Promise<PreparedVideo> {
  const { durationS, poster } = await fromVideoElement(file);
  return { blob: file, contentType: originalType(file), poster, durationS, compressed: false };
}

/** Duration and a poster frame using a plain <video> element (no WebCodecs needed). */
async function fromVideoElement(file: Blob): Promise<{ durationS: number | null; poster: Blob | null }> {
  const url = URL.createObjectURL(file);
  try {
    return await framesFromSrc(url, false);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A poster for a stored video (signed Worker link), drawn on this device. */
export async function posterFromUrl(url: string) {
  return (await framesFromSrc(url, true)).poster;
}

async function framesFromSrc(url: string, remote: boolean): Promise<{ durationS: number | null; poster: Blob | null }> {
  const video = document.createElement("video");
  // Remote files need CORS (the Worker allows it) or the canvas can't be read.
  if (remote) video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  const wait = (event: string) =>
    new Promise<boolean>((resolve) => {
      const done = (ok: boolean) => {
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), 8000);
      video.addEventListener(event, () => done(true), { once: true });
      video.addEventListener("error", () => done(false), { once: true });
    });

  let durationS: number | null = null;
  let poster: Blob | null = null;
  try {
    if (await wait("loadedmetadata")) {
      durationS = Number.isFinite(video.duration) ? video.duration : null;
      for (const t of posterTimes(durationS ?? 1)) {
        video.currentTime = t;
        if (!(await wait("seeked")) || !video.videoWidth) break;
        if (isBlankFrame(video)) continue;
        const scale = Math.min(1, MAX_SHORT_SIDE / Math.min(video.videoWidth, video.videoHeight));
        const canvas = document.createElement("canvas");
        canvas.width = even(video.videoWidth * scale);
        canvas.height = even(video.videoHeight * scale);
        canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
        poster = await canvasToJpeg(canvas);
        break;
      }
    }
  } finally {
    video.removeAttribute("src");
    video.load();
  }
  return { durationS, poster };
}
