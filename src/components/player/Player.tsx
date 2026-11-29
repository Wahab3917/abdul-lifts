"use client";

import Link from "next/link";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { usePosterRepair } from "@/components/uploads/usePosterRepair";
import { clock } from "@/lib/time";

export type Marker = { t: number; text: string };

/** Tapping the speed button goes 1× -> 1.5× -> 2× -> 0.5× -> 1×. */
const SPEEDS = [1, 1.5, 2, 0.5] as const;
const SKIP_S = 10;

const SEEK_EVENT = "player-seek";

/** Jump the player on this screen to `t` seconds (e.g. from a review marker). */
export function seekPlayer(t: number) {
  window.dispatchEvent(new CustomEvent<number>(SEEK_EVENT, { detail: t }));
}

/** What a parent can do with the player: read the time (for "Mark 0:41"), jump to a marker. */
export type PlayerApi = { time: () => number; seek: (t: number) => void };

type Props = {
  videoId: string;
  src: string | null;
  poster: string | null;
  durationS: number | null;
  /** Coach markers: red ticks on the scrub bar. */
  markers: Marker[];
  backHref: string;
  /** Lifter only: redraw a missing or black poster (the API is lifter-only). */
  repairPoster?: boolean;
  apiRef?: React.Ref<PlayerApi>;
  /** Extra control at the end of the controls row, given the current time (e.g. "Mark 0:41"). */
  action?: (time: number) => React.ReactNode;
  /** Rounded corners and no back arrow, for the desktop review column. */
  framed?: boolean;
};

/** Video with 0.5×–2× speed, 10-second skips, full screen and coach markers. Scrolls with the page. */
export function Player({
  videoId,
  src,
  poster,
  durationS,
  markers,
  backHref,
  repairPoster = false,
  apiRef,
  action,
  framed = false,
}: Props) {
  const video = useRef<HTMLVideoElement>(null);
  usePosterRepair(repairPoster ? videoId : null, poster, src);
  const bar = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(durationS ?? 0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const onTime = () => setTime(v.currentTime);
    const onMeta = () => Number.isFinite(v.duration) && setDuration(v.duration);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("seeked", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("seeked", onTime);
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
    };
  }, []);

  // Smooth progress while playing (timeupdate fires only a few times a second).
  useEffect(() => {
    if (!playing) return;
    let id = 0;
    const tick = () => {
      if (video.current) setTime(video.current.currentTime);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing]);

  const toggle = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  }, []);

  const skip = useCallback((seconds: number) => {
    const v = video.current;
    if (!v) return;
    const end = Number.isFinite(v.duration) ? v.duration : Infinity;
    v.currentTime = Math.min(end, Math.max(0, v.currentTime + seconds));
    setTime(v.currentTime);
  }, []);

  useImperativeHandle(
    apiRef,
    () => ({
      time: () => video.current?.currentTime ?? 0,
      seek: (t: number) => {
        const v = video.current;
        if (!v) return;
        v.pause();
        v.currentTime = Math.max(0, t);
        setTime(v.currentTime);
      },
    }),
    [],
  );

  useEffect(() => {
    const onSeek = (e: Event) => {
      const v = video.current;
      const t = (e as CustomEvent<number>).detail;
      if (!v || !Number.isFinite(t)) return;
      v.pause();
      v.currentTime = Math.max(0, t);
      setTime(v.currentTime);
      v.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener(SEEK_EVENT, onSeek);
    return () => window.removeEventListener(SEEK_EVENT, onSeek);
  }, []);

  // Full screen: the standard API on desktop and Android, the video's own on iPhone.
  const fullscreen = () => {
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    if (v.requestFullscreen) {
      v.controls = true; // the browser's controls while full screen; ours come back after
      void v.requestFullscreen().catch(() => (v.controls = false));
    } else v.webkitEnterFullscreen?.();
  };
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && video.current) video.current.controls = false;
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (video.current) video.current.playbackRate = next;
  };

  const seekTo = (clientX: number) => {
    const el = bar.current;
    const v = video.current;
    if (!el || !v || !duration) return;
    const r = el.getBoundingClientRect();
    v.currentTime = Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * duration;
    setTime(v.currentTime);
  };

  // Keyboard: space plays, arrows skip 10 seconds, f goes full screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      } else if (e.key === "ArrowLeft") skip(-SKIP_S);
      else if (e.key === "ArrowRight") skip(SKIP_S);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, skip]);

  const pct = duration ? (time / duration) * 100 : 0;
  const iconBtn =
    "text-soft hover:text-chalk flex size-11 items-center justify-center rounded-full active:scale-95";

  return (
    <div className={framed ? "" : "bg-iron pt-[env(safe-area-inset-top)]"}>
      <div className={`relative mx-auto ${framed ? "overflow-hidden rounded-2xl" : "max-w-2xl"}`}>
        {!framed && (
          <Link href={backHref} aria-label="Back" className={`${iconBtn} absolute top-2 left-2 z-10 bg-iron/60`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        )}
        {src && (
          <button
            type="button"
            onClick={fullscreen}
            aria-label="Full screen"
            className={`${iconBtn} absolute top-2 right-2 z-10 bg-iron/60`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
            </svg>
          </button>
        )}
        {src ? (
          <video
            ref={video}
            src={src}
            poster={poster ?? undefined}
            playsInline
            preload="metadata"
            onClick={toggle}
            className={`bg-surface block w-full object-contain ${framed ? "max-h-[62vh]" : "max-h-[56vh]"}`}
          />
        ) : (
          <div className="bg-surface flex aspect-video items-center justify-center">
            <p className="text-muted text-[15px]">This video is still uploading.</p>
          </div>
        )}
      </div>

      {src && (
        <div className={framed ? "pb-3" : "mx-auto max-w-2xl px-safe pb-3"}>
          <div
            ref={bar}
            role="slider"
            aria-label="Position"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(time)}
            aria-valuetext={`${clock(time)} of ${clock(duration)}`}
            tabIndex={0}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              seekTo(e.clientX);
            }}
            onPointerMove={(e) => e.buttons === 1 && seekTo(e.clientX)}
            className="relative flex h-8 cursor-pointer touch-none items-center"
          >
            <div className="bg-line relative h-1 w-full rounded-full">
              <div className="bg-chalk absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%` }} />
              {duration > 0 &&
                markers.map((m, i) => (
                  <span
                    key={i}
                    title={m.text}
                    className="bg-red absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ left: `${(m.t / duration) * 100}%` }}
                  />
                ))}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button type="button" onClick={() => skip(-SKIP_S)} aria-label="Back 10 seconds" className={iconBtn}>
              <SkipIcon back />
            </button>
            <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={`${iconBtn} text-chalk`}>
              {playing ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 5v14l12-7z" />
                </svg>
              )}
            </button>
            <button type="button" onClick={() => skip(SKIP_S)} aria-label="Forward 10 seconds" className={iconBtn}>
              <SkipIcon />
            </button>
            <span className="text-muted ml-2 text-[15px] tabular-nums">
              {clock(time)} / {clock(duration)}
            </span>
            <button
              type="button"
              onClick={cycleSpeed}
              aria-label={`Speed ${speed}×, tap to change`}
              className="border-line hover:border-muted font-display ml-auto flex min-h-11 min-w-16 items-center justify-center rounded-xl border px-3 text-[20px] font-bold active:scale-95"
            >
              {speed}×
            </button>
          </div>
          {action && <div className="mt-2">{action(time)}</div>}
        </div>
      )}
    </div>
  );
}

/** Circular arrow with "10" inside, turning left for back and right for forward. */
function SkipIcon({ back = false }: { back?: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g transform={back ? undefined : "matrix(-1 0 0 1 24 0)"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
        <path d="M4.5 3.5v3.7h3.7" />
      </g>
      <text x="12" y="15.4" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor" fontFamily="var(--font-inter)">
        10
      </text>
    </svg>
  );
}
