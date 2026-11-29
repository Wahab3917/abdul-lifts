"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Spinner } from "@/components/Form";
import { LightsDots } from "@/components/LightsDots";
import { PageContainer } from "@/components/PageContainer";
import { Player } from "@/components/player/Player";
import { atSlot, isActive, uploadStatus, useUpload, useUploads } from "@/components/uploads/UploadProvider";
import { cleanDecimal } from "@/lib/decimal";
import type { Lift } from "@/lib/peaks";
import { markReviewsSeen } from "@/app/(app)/videos/[id]/actions";
import { ensureAttempt, saveAttempt } from "../../../actions";

type Light = boolean | null;

type Props = {
  peakNumber: number;
  lift: Lift;
  attemptNo: number;
  attemptId: number | null;
  title: string;
  backHref: string;
  /** "105 or 115" from the sheet. */
  planned: string | null;
  initial: { kg: string; lights: Light[]; reasons: (string | null)[]; note: string };
  isBest: boolean;
  bestLabel: string;
  video: { id: string; src: string | null; poster: string | null; durationS: number | null; sent: boolean } | null;
  rows: { n: number; href: string; kg: string | null; planned: boolean; lights: boolean[] | null; current: boolean }[];
  stats: { value: string; label: string }[];
  coach: {
    id: string;
    unseen: boolean;
    remark: string | null;
    nextIdea: string | null;
    lightsText: string | null;
    lights: boolean[] | null;
    technique: number | null;
  } | null;
  goodNow: boolean | null;
};

const SIDES = ["Left", "Head", "Right"] as const;
const REASONS = ["Depth", "Lockout", "Press call", "Soft knees", "Rack call", "Down early", "Other"];
const ORD = ["1st", "2nd", "3rd"];

/** A meet attempt: film it, record the kg and the three lights (with red reasons), send it. */
export function AttemptScreen(props: Props) {
  const router = useRouter();
  const { start } = useUploads();
  const fileInput = useRef<HTMLInputElement>(null);
  const [attemptId, setAttemptId] = useState(props.attemptId);
  const upload = useUpload(attemptId === null ? null : atSlot(attemptId));
  const uploading = isActive(upload);

  const [kg, setKg] = useState(props.initial.kg);
  const [lights, setLights] = useState<Light[]>(props.initial.lights);
  const [reasons, setReasons] = useState<(string | null)[]>(props.initial.reasons);
  const [note, setNote] = useState(props.initial.note);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // Opening the attempt marks Wasiq's review as seen (clears "new review" on Home).
  const reviewId = props.coach?.unseen ? props.coach.id : null;
  useEffect(() => {
    if (reviewId) void markReviewsSeen([reviewId]);
  }, [reviewId]);

  const touch = () => {
    setSaved(false);
    setError(null);
  };
  const tapLight = (i: number) => {
    touch();
    setLights((l) => l.map((x, j) => (j === i ? (x === null ? true : !x) : x)));
  };
  const judged = lights.every((l) => l !== null);
  const white = lights.filter((l) => l === true).length;

  // The picker must open straight from the tap (phones block it after a wait), so the
  // attempt's row is made once a file is chosen, then the upload starts.
  const chooseVideo = () => {
    setError(null);
    fileInput.current?.click();
  };
  const onFile = (file: File) => {
    if (attemptId !== null) return start(file, atSlot(attemptId), props.title);
    startTransition(async () => {
      const r = await ensureAttempt(props.peakNumber, props.lift, props.attemptNo);
      if (!r.ok) return setError(r.error);
      setAttemptId(r.attemptId);
      start(file, atSlot(r.attemptId), props.title);
    });
  };

  const hasVideo = !!props.video || (!!upload && upload.stage !== "failed");
  const send = !!props.video && !props.video.sent;
  const save = () => {
    touch();
    startTransition(async () => {
      const r = await saveAttempt(props.peakNumber, props.lift, props.attemptNo, { kg, lights, reasons, note, send });
      if (!r.ok) return setError(r.error);
      setAttemptId(r.attemptId);
      startTransition(() => {
        router.refresh();
        setSaved(true);
      });
    });
  };

  const label = pending
    ? send
      ? "Sending…"
      : "Saving…"
    : saved
      ? send
        ? "Sent to coach"
        : "Saved"
      : send
        ? "Save and send to coach"
        : "Save";

  return (
    <>
      {props.video?.src ? (
        <Player
          videoId={props.video.id}
          src={props.video.src}
          poster={props.video.poster}
          durationS={props.video.durationS}
          markers={[]}
          backHref={props.backHref}
          repairPoster
        />
      ) : (
        <div className="bg-surface pt-[env(safe-area-inset-top)]">
          <div className="relative mx-auto flex aspect-video max-w-2xl flex-col items-center justify-center gap-3 px-6">
            <Link
              href={props.backHref}
              aria-label="Back"
              className="text-soft hover:text-chalk bg-iron/60 absolute top-2 left-2 flex size-11 items-center justify-center rounded-full"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            {upload && upload.stage !== "failed" && upload.stage !== "done" ? (
              <div className="w-full max-w-xs">
                <div className="bg-line h-1 overflow-hidden rounded-full">
                  <div
                    className="bg-chalk h-full transition-[width] duration-300"
                    style={{ width: `${Math.round((upload.stage === "uploading" ? upload.progress : 0) * 100)}%` }}
                  />
                </div>
                <p className="text-soft mt-2 text-center text-[15px]" role="status">
                  {uploadStatus(upload)}
                </p>
              </div>
            ) : upload?.stage === "done" ? (
              <p className="text-soft text-[15px]">Uploaded. Loading the video…</p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={chooseVideo}
                  className="border-chalk hover:bg-line flex min-h-[52px] items-center justify-center rounded-xl border px-6 text-[17px] font-semibold active:scale-[0.98]"
                >
                  {upload?.stage === "failed" ? "Try again" : "Choose video"}
                </button>
                {upload?.stage === "failed" && <p className="text-soft text-[15px]">{upload.error}</p>}
              </>
            )}
          </div>
        </div>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="video/*"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />

      <PageContainer className="pb-36">
        <p className="text-muted mt-6 text-[17px]">{props.title}</p>
        <div className="mt-1 flex items-end justify-between gap-4">
          <p className="flex items-baseline gap-2">
            <span className="font-display text-[96px] leading-[0.9] font-extrabold">{kg || "–"}</span>
            <span className="text-muted text-[19px]">kg</span>
          </p>
          {props.isBest && (
            <span className="border-chalk mb-2 rounded-lg border-2 px-3 py-1.5 text-[16px] font-bold tracking-wide uppercase">
              {props.bestLabel}
            </span>
          )}
        </div>

        <div className="mt-6 flex items-end gap-4">
          <div className="w-36">
            <label htmlFor="kg-taken" className="text-muted block text-[15px]">
              Kg taken
            </label>
            <input
              id="kg-taken"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={props.planned?.split(" ")[0] ?? "100"}
              value={kg}
              onChange={(e) => {
                touch();
                setKg(cleanDecimal(e.target.value));
              }}
              className="bg-surface border-line focus:border-muted font-display mt-2 block h-16 w-full rounded-xl border text-center text-[30px] font-bold outline-none"
            />
          </div>
          {props.planned && <p className="text-muted pb-5 text-[15px]">Planned {props.planned}.</p>}
        </div>

        <section className="mt-8">
          <h2 className="text-[19px] font-semibold">Judges’ lights</h2>
          <p className="text-muted text-[15px]">What the three judges gave at the meet.</p>
          <div className="mt-4 grid grid-cols-3 gap-4">
            {lights.map((l, i) => (
              <div key={i} className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => tapLight(i)}
                  aria-label={`${SIDES[i]} light: ${l === null ? "not set" : l ? "white" : "red"}`}
                  className={`size-24 rounded-full active:scale-95 ${
                    l === null ? "border-muted border-2 border-dashed" : l ? "bg-chalk" : "bg-red"
                  }`}
                />
                <p className="text-muted mt-2 text-[15px]">
                  {SIDES[i]}
                  {l === false && reasons[i] ? `: ${reasons[i]!.toLowerCase()}` : ""}
                </p>
                {l === false && (
                  <select
                    aria-label={`Why ${SIDES[i].toLowerCase()} gave red`}
                    value={reasons[i] ?? ""}
                    onChange={(e) => {
                      touch();
                      setReasons((r) => r.map((x, j) => (j === i ? e.target.value || null : x)));
                    }}
                    className="bg-surface border-line mt-2 min-h-11 w-full rounded-xl border px-2 text-[15px]"
                  >
                    <option value="">Reason</option>
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
          {judged ? (
            <p className="font-display mt-5 text-center text-[36px] leading-none font-extrabold uppercase">
              {white >= 2 ? "Good lift" : "No lift"}
            </p>
          ) : (
            <p className="text-muted mt-5 text-center text-[15px]">Tap a light for white, again for red.</p>
          )}
        </section>

        <ul className="border-line mt-8 border-t">
          {props.rows.map((r) => (
            <li key={r.n} className="border-line border-b">
              <Link
                href={r.href}
                aria-current={r.current ? "page" : undefined}
                className={`-mx-3 flex min-h-14 items-center gap-6 px-3 ${r.current ? "bg-surface" : "hover:bg-surface"}`}
              >
                <span className="text-muted w-8 text-[15px]">{ORD[r.n - 1]}</span>
                <span className={`font-display flex-1 text-[24px] font-bold ${r.planned ? "text-muted" : ""}`}>
                  {r.kg ? `${r.kg} kg` : "–"}
                </span>
                <LightsDots lights={r.lights} />
              </Link>
            </li>
          ))}
        </ul>

        {props.stats.length > 0 && (
          <dl className="mt-6 flex gap-8">
            {props.stats.map((s) => (
              <div key={s.label}>
                <dd className="font-display text-[30px] leading-none font-bold">{s.value}</dd>
                <dt className="text-muted mt-1 text-[15px]">{s.label}</dt>
              </div>
            ))}
          </dl>
        )}

        <section className="mt-8">
          <label htmlFor="attempt-note" className="text-[19px] font-semibold">
            Your note
          </label>
          {hasVideo ? (
            <textarea
              id="attempt-note"
              rows={3}
              maxLength={2000}
              value={note}
              onChange={(e) => {
                touch();
                setNote(e.target.value);
              }}
              placeholder="How it felt, what the judges said"
              className="bg-surface border-line placeholder:text-muted focus:border-muted mt-2 block w-full rounded-xl border p-4 text-[17px] outline-none"
            />
          ) : (
            <p className="text-muted mt-1 text-[15px]">Add a video to write a note for your coach.</p>
          )}
        </section>

        {props.coach && (
          <section className="mt-8">
            <h2 className="text-[19px] font-semibold">Coach</h2>
            {(props.coach.lights || props.coach.technique !== null) && (
              <div className="mt-2 flex items-center gap-3">
                <LightsDots lights={props.coach.lights} />
                {props.coach.lightsText && <span className="text-soft text-[15px]">{props.coach.lightsText}</span>}
                {props.coach.technique !== null && (
                  <span className="font-display ml-auto text-[26px] font-bold">
                    {props.coach.technique}
                    <span className="text-muted text-[15px]">/10</span>
                  </span>
                )}
              </div>
            )}
            {props.coach.remark && <p className="mt-2 text-[17px] leading-relaxed whitespace-pre-line">{props.coach.remark}</p>}
            {props.coach.nextIdea && (
              <p className="text-soft mt-2 text-[15px]">For next time: {props.coach.nextIdea}</p>
            )}
          </section>
        )}
      </PageContainer>

      <div className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-30 border-t">
        <div className="mx-auto max-w-md px-5 py-4 lg:max-w-2xl">
          {error && (
            <p role="alert" className="mb-3 text-center text-[15px]">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={save}
            disabled={pending || (send && uploading)}
            aria-busy={pending || undefined}
            className={`${send ? "bg-red" : "bg-chalk"} text-iron flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl px-5 text-[18px] font-semibold active:scale-[0.98] disabled:opacity-60`}
          >
            {pending && <Spinner />}
            {label}
          </button>
        </div>
      </div>
    </>
  );
}
