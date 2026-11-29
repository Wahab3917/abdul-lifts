"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { clock } from "@/lib/time";

export type Marker = { t: number; text: string };

const SPEEDS = [1, 0.5, 0.25] as const;
/** Uploads are encoded at 30 fps, so one frame is 1/30 s. */
const FRAME = 1 / 30;

type Props = {
  src: string | null;
  poster: string | null;
  durationS: number | null;
  /** Coach markers (Phase 5 adds them): red ticks on the scrub bar. */
  markers: Marker[];
  backHref: string;
};

/** Video with slow motion (0.25×, 0.5×, 1×), frame stepping and coach markers. Stays on screen while scrolling. */
export function Player({ src, poster, durationS, markers, backHref }: Props) {
  const video = useRef<HTMLVideoElement>(null);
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

  const step = useCallback((frames: number) => {
    const v = video.current;
    if (!v) return;
    v.pause();
    const end = Number.isFinite(v.duration) ? v.duration : Infinity;
    v.currentTime = Math.min(end, Math.max(0, v.currentTime + frames * FRAME));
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

  // Keyboard: space plays, , and . step a frame, as in most video tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      } else if (e.key === "," || e.key === "ArrowLeft") step(-1);
      else if (e.key === "." || e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, step]);

  const pct = duration ? (time / duration) * 100 : 0;
  const iconBtn =
    "text-soft hover:text-chalk flex size-11 items-center justify-center rounded-full active:scale-95";

  return (
    <div className="bg-iron pt-safe sticky top-0 z-20">
      <div className="relative mx-auto max-w-2xl">
        <Link href={backHref} aria-label="Back to the day" className={`${iconBtn} absolute top-2 left-2 z-10 bg-iron/60`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        {src ? (
          <video
            ref={video}
            src={src}
            poster={poster ?? undefined}
            playsInline
            preload="metadata"
            onClick={toggle}
            className="bg-surface block max-h-[56vh] w-full object-contain"
          />
        ) : (
          <div className="bg-surface flex aspect-video items-center justify-center">
            <p className="text-muted text-[15px]">This video is still uploading.</p>
          </div>
        )}
      </div>

      {src && (
        <div className="mx-auto max-w-2xl px-safe pb-3">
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
            <button type="button" onClick={() => step(-1)} aria-label="Back one frame" className={iconBtn}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 5v14M18 5 9 12l9 7z" />
              </svg>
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
            <button type="button" onClick={() => step(1)} aria-label="Forward one frame" className={iconBtn}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 5v14M6 5l9 7-9 7z" />
              </svg>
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
        </div>
      )}
    </div>
  );
}
