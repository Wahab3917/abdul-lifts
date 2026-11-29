"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/Form";
import {
  exSlot,
  isActive,
  uploadStatus,
  useUpload,
  useUploads,
  type Draft,
  type Upload,
} from "@/components/uploads/UploadProvider";
import { VideoThumb } from "@/components/VideoThumb";
import { clock } from "@/lib/time";
import { saveSet, type DetailsState } from "./actions";

export type UploadSlot = {
  exerciseId: number;
  label: string;
  name: string;
  line: string;
  sets: number | null;
  startKg: number | null;
  sheetKg: string | null;
  startReps: number | null;
  video: {
    id: string;
    sent: boolean;
    durationS: number | null;
    posterUrl: string | null;
    /** Set when there's no poster, so the thumbnail can show a frame of the video. */
    videoUrl: string | null;
    /** Signed link to play the saved video. */
    playUrl: string | null;
    actualKg: number | null;
    actualReps: number | null;
    actualRpe: number | null;
    note: string | null;
  } | null;
};

export type UploadDay = { number: number; href: string; slots: UploadSlot[] };

const str = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

/** What's saved for a set, or the sheet's numbers for a new video. */
function savedValues(slot: UploadSlot, upload: Upload | null): Draft {
  const v = upload && upload.videoId !== slot.video?.id ? null : slot.video;
  return {
    kg: str(v?.actualKg ?? slot.startKg),
    reps: str(v?.actualReps ?? slot.startReps),
    rpe: str(v?.actualRpe),
    note: v?.note ?? "",
  };
}

const same = (a: Draft, b: Draft) =>
  a.kg === b.kg && a.reps === b.reps && a.rpe === b.rpe && a.note.trim() === b.note.trim();

/** The video a set has right now: a running or finished upload, else the saved one. */
function videoIdOf(slot: UploadSlot, upload: Upload | null) {
  return (upload?.stage !== "failed" ? upload?.videoId : null) ?? slot.video?.id ?? null;
}

/** "50 × 4 ×3 @ 8" from the boxes; null when weight and reps are both empty. */
function typedLine(d: Draft, sets: number | null) {
  if (!d.kg && !d.reps) return null;
  const setsPart = sets && sets > 1 ? ` ×${sets}` : "";
  return `${d.kg || "?"} × ${d.reps || "?"}${setsPart}${d.rpe ? ` @ ${d.rpe}` : ""}`;
}

/** First set without a video, starting from the requested one if given. */
function initialPick(days: UploadDay[], set: number | null) {
  for (const [i, d] of days.entries()) {
    const s = d.slots.find((x) => x.exerciseId === set);
    if (s) return { day: i, set: s.exerciseId };
  }
  for (const [i, d] of days.entries()) {
    const s = d.slots.find((x) => !x.video);
    if (s) return { day: i, set: s.exerciseId };
  }
  const i = Math.max(0, days.findIndex((d) => d.slots.length > 0));
  return { day: i, set: days[i]?.slots[0]?.exerciseId ?? null };
}

/**
 * Upload: pick a day and a set, film or replace its video, fill in what was lifted, send.
 * Typed values are drafts kept above the screen (UploadProvider), so moving between sets,
 * days or screens keeps them. Each set is sent on its own, once its upload has finished.
 */
export function UploadForm({ days, initialSet }: { days: UploadDay[]; initialSet: number | null }) {
  const router = useRouter();
  const { uploads, drafts, setDraft } = useUploads();
  const first = initialPick(days, initialSet);
  const [dayIndex, setDayIndex] = useState(first.day);
  const [setId, setSetId] = useState<number | null>(first.set);
  const [state, setState] = useState<DetailsState>(null);
  const [pending, startTransition] = useTransition();

  const day = days[dayIndex];
  const slot = day?.slots.find((s) => s.exerciseId === setId) ?? null;
  const uploadOf = (s: UploadSlot) => uploads.find((u) => u.slot === exSlot(s.exerciseId)) ?? null;
  const valuesOf = (s: UploadSlot) => drafts[exSlot(s.exerciseId)] ?? savedValues(s, uploadOf(s));
  const isDirty = (s: UploadSlot) => {
    const d = drafts[exSlot(s.exerciseId)];
    return !!d && !same(d, savedValues(s, uploadOf(s)));
  };

  // The chosen set: can it be sent or saved yet?
  const upload = slot ? uploadOf(slot) : null;
  const videoId = slot ? videoIdOf(slot, upload) : null;
  const uploading = isActive(upload);
  // A finished upload is "the" video only once the page has the new row (after refresh).
  const savedIsCurrent = !!slot?.video && (!upload || upload.videoId === slot.video.id);
  const sent = savedIsCurrent && !!slot?.video?.sent;
  const ready = !!videoId && !uploading && (upload?.stage !== "done" || savedIsCurrent);
  const dirty = slot ? isDirty(slot) : false;

  const pickDay = (i: number) => {
    setDayIndex(i);
    setState(null);
    const d = days[i];
    setSetId((d.slots.find((s) => !s.video) ?? d.slots[0])?.exerciseId ?? null);
  };

  const submit = () => {
    if (!slot || !videoId) return;
    setState(null);
    startTransition(async () => {
      const result = await saveSet({ videoId, ...valuesOf(slot) });
      setState(result);
      // The draft stays: once the page has the saved values it matches them and
      // stops counting as a change, without the inputs flicking back meanwhile.
      // The refresh is part of the same transition, so the button keeps its spinner
      // until it can say "Sent to coach" itself.
      if (result?.ok) startTransition(() => router.refresh());
    });
  };

  const label = !videoId
    ? "Send to coach"
    : uploading
      ? "Uploading…"
      : sent
        ? dirty
          ? "Save changes"
          : "Sent to coach"
        : "Send to coach";
  const hint = !videoId
    ? "Choose a video first."
    : uploading
      ? "You can send it once the upload finishes."
      : !ready
        ? "Finishing…"
        : null;

  return (
    <div className="pb-36">
      <div role="tablist" aria-label="Day" className="border-line mt-6 flex gap-8 border-b">
        {days.map((d, i) => (
          <button
            key={d.number}
            type="button"
            role="tab"
            aria-selected={i === dayIndex}
            onClick={() => pickDay(i)}
            className={`-mb-px min-h-11 border-b-2 pb-2 text-[19px] font-semibold active:opacity-70 ${
              i === dayIndex ? "border-chalk text-chalk" : "text-muted hover:text-soft border-transparent"
            }`}
          >
            Day {d.number}
          </button>
        ))}
      </div>

      <fieldset className="mt-1">
        <legend className="sr-only">Set</legend>
        {day?.slots.map((s) => (
          <SetRow
            key={s.exerciseId}
            slot={s}
            // Once filmed, the row shows what was lifted (the boxes below); the sheet's
            // plan is under the weight box ("Sheet says 52.5").
            line={(videoIdOf(s, uploadOf(s)) !== null && typedLine(valuesOf(s), s.sets)) || s.line}
            dirty={isDirty(s)}
            checked={s.exerciseId === setId}
            onPick={() => {
              setSetId(s.exerciseId);
              setState(null);
            }}
          />
        ))}
      </fieldset>

      {slot && (
        <SlotPanel
          key={slot.exerciseId}
          slot={slot}
          values={valuesOf(slot)}
          onChange={(d) => {
            setDraft(exSlot(slot.exerciseId), d);
            setState(null);
          }}
        />
      )}

      <div className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-30 border-t">
        <div className="mx-auto max-w-md px-5 py-4 lg:max-w-2xl">
          {/* Only problems show here; success is the button's own label. */}
          {state?.error && (
            <p role="alert" className="text-chalk mb-3 text-center text-[15px]">
              {state.error}
            </p>
          )}
          <Button
            tone="red"
            type="button"
            onClick={submit}
            pending={pending}
            disabled={!ready || (sent && !dirty)}
          >
            {pending ? (sent ? "Saving…" : "Sending…") : label}
          </Button>
          {hint && !state?.error && <p className="text-muted mt-2 text-center text-[14px]">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

function SetRow({
  slot,
  line,
  dirty,
  checked,
  onPick,
}: {
  slot: UploadSlot;
  line: string;
  dirty: boolean;
  checked: boolean;
  onPick: () => void;
}) {
  const upload = useUpload(exSlot(slot.exerciseId));
  const hasVideo = !!slot.video || (!!upload && upload.stage !== "failed");
  const note = isActive(upload)
    ? "Uploading"
    : dirty
      ? "Not saved yet"
      : slot.video?.sent && (!upload || upload.videoId === slot.video.id)
        ? "Sent to coach"
        : hasVideo
          ? "Not sent yet"
          : null;
  return (
    <label className="border-line hover:bg-surface -mx-3 flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border-b px-3 py-3 transition-colors last:border-b-0">
      <input type="radio" name="set" className="peer sr-only" checked={checked} onChange={onPick} />
      <span
        aria-hidden="true"
        className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-chalk ${
          checked ? "border-chalk" : "border-muted"
        }`}
      >
        {checked && <span className="bg-chalk size-3 rounded-full" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px]">{slot.label}</span>
        {note && <span className={`block text-[14px] ${dirty ? "text-soft" : "text-muted"}`}>{note}</span>}
      </span>
      <span className="font-display text-[20px] font-bold whitespace-nowrap">{line}</span>
    </label>
  );
}

/** The chosen set: its video (or upload progress), the actual numbers and the note. */
function SlotPanel({ slot, values, onChange }: { slot: UploadSlot; values: Draft; onChange: (d: Draft) => void }) {
  const { start } = useUploads();
  const upload = useUpload(exSlot(slot.exerciseId));
  const fileInput = useRef<HTMLInputElement>(null);
  const [playing, setPlaying] = useState(false);

  const uploading = isActive(upload);
  // Play the copy on this phone while it uploads (and right after); the stored one otherwise.
  const playSrc = upload && upload.stage !== "failed" ? upload.localUrl : (slot.video?.playUrl ?? null);
  const sent = !!slot.video?.sent && (!upload || upload.videoId === slot.video?.id);
  const poster = upload?.posterUrl ?? slot.video?.posterUrl ?? null;
  const fallbackVideo = upload ? null : (slot.video?.videoUrl ?? null);
  const duration = upload?.durationS ?? slot.video?.durationS ?? null;
  const set = (patch: Partial<Draft>) => onChange({ ...values, ...patch });

  return (
    <div>
      <input
        ref={fileInput}
        type="file"
        accept="video/*"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) start(file, exSlot(slot.exerciseId), slot.label);
          e.target.value = "";
        }}
      />

      <div className="mt-6 flex items-center gap-4">
        {playSrc ? (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play ${slot.label.toLowerCase()}`}
            className="group bg-surface relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl active:scale-[0.97]"
          >
            <VideoThumb posterUrl={poster} videoUrl={fallbackVideo} className="transition-opacity group-hover:opacity-80" />
            <span className="bg-iron/70 absolute inset-0 m-auto flex size-9 items-center justify-center rounded-full">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 5v14l12-7z" />
              </svg>
            </span>
          </button>
        ) : (
          <div className="bg-surface relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl">
            <VideoThumb posterUrl={poster} videoUrl={fallbackVideo} />
          </div>
        )}
        {playing && playSrc && <PreviewPlayer src={playSrc} title={slot.label} onClose={() => setPlaying(false)} />}
        <div className="min-w-0 flex-1">
          {upload || slot.video ? (
            <>
              <p className="text-[17px] font-semibold">
                {slot.name}
                {duration ? `, ${clock(duration)}` : ""}
              </p>
              {upload && upload.stage !== "done" ? (
                <>
                  {upload.stage !== "failed" && (
                    <div className="bg-line mt-2 h-1 overflow-hidden rounded-full">
                      <div
                        className="bg-chalk h-full transition-[width] duration-300"
                        style={{
                          width: `${Math.round((upload.stage === "uploading" ? upload.progress : upload.stage === "finishing" ? 1 : 0) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                  <p className="text-soft mt-2 text-[15px]" role="status">
                    {uploadStatus(upload)}
                  </p>
                </>
              ) : (
                <p className="text-muted mt-1 text-[15px]">{sent ? "Sent to coach." : "Uploaded."}</p>
              )}
              {!uploading && (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="text-soft hover:text-chalk mt-1 min-h-11 text-[15px] underline underline-offset-4 active:opacity-70"
                >
                  {upload?.stage === "failed" ? "Try again" : "Replace video"}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="border-line text-chalk hover:border-muted flex min-h-[52px] w-full items-center justify-center rounded-xl border px-4 text-[17px] font-semibold active:scale-[0.98]"
            >
              Choose video
            </button>
          )}
        </div>
      </div>
      {slot.video && !uploading && (
        <p className="text-muted mt-2 text-[14px]">A new video replaces this one and its review.</p>
      )}

      <div className="mt-8 grid grid-cols-3 gap-4">
        <NumberBox id="actual_kg" label="Weight (kg)" step="0.5" value={values.kg} onChange={(kg) => set({ kg })} />
        <NumberBox id="actual_reps" label="Reps" step="1" value={values.reps} onChange={(reps) => set({ reps })} />
        <NumberBox
          id="actual_rpe"
          label="RPE"
          step="0.5"
          min={1}
          max={10}
          value={values.rpe}
          onChange={(rpe) => set({ rpe })}
        />
      </div>
      {slot.sheetKg && <p className="text-muted mt-2 text-[15px]">Sheet says {slot.sheetKg}.</p>}

      <label htmlFor="lifter_note" className="text-muted mt-6 block text-[15px]">
        Note for coach
      </label>
      <textarea
        id="lifter_note"
        rows={4}
        maxLength={2000}
        value={values.note}
        onChange={(e) => set({ note: e.target.value })}
        placeholder="How it felt, anything to check"
        className="bg-surface border-line placeholder:text-muted focus:border-muted mt-2 block w-full rounded-xl border p-4 text-[17px] outline-none"
      />
    </div>
  );
}

function NumberBox({
  id,
  label,
  step,
  min = 0,
  max,
  value,
  onChange,
}: {
  id: string;
  label: string;
  step: string;
  min?: number;
  max?: number;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-muted block text-[15px]">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-surface border-line focus:border-muted font-display mt-2 block h-16 w-full rounded-xl border text-center text-[30px] font-bold outline-none"
      />
    </div>
  );
}

/** Full-screen check of a video before sending it: plays the phone's own copy if there is one. */
function PreviewPlayer({ src, title, onClose }: { src: string; title: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="bg-iron/95 pt-safe pb-safe fixed inset-0 z-50 flex flex-col">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-5 py-2">
        <p className="text-[17px] font-semibold">{title}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          autoFocus
          className="text-soft hover:text-chalk -mr-2 flex size-11 items-center justify-center active:opacity-70"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <video src={src} controls autoPlay playsInline className="mx-auto min-h-0 w-full max-w-2xl flex-1 object-contain" />
    </div>
  );
}

