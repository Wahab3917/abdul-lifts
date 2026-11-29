"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/Form";
import {
  isActive,
  uploadStatus,
  useUpload,
  useUploads,
  type Draft,
  type Upload,
} from "@/components/uploads/UploadProvider";
import { VideoThumb } from "@/components/VideoThumb";
import { clock } from "@/lib/time";
import { saveDay, type DetailsState } from "./actions";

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

/** "60 × 4 ×3 @ 8" from what was typed; null when there's no weight or reps yet. */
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
 * Upload: pick a day and a set, film or replace its video, fill in what was lifted.
 * Typed values are drafts kept above the screen (UploadProvider), so moving between
 * sets, days or screens keeps them. One button saves the whole day and sends every
 * filmed set to the coach.
 */
export function UploadForm({ days, initialSet }: { days: UploadDay[]; initialSet: number | null }) {
  const router = useRouter();
  const { uploads, drafts, setDraft, clearDrafts } = useUploads();
  const first = initialPick(days, initialSet);
  const [dayIndex, setDayIndex] = useState(first.day);
  const [setId, setSetId] = useState<number | null>(first.set);
  const [state, setState] = useState<DetailsState>(null);
  const [pending, startTransition] = useTransition();

  const day = days[dayIndex];
  const slot = day?.slots.find((s) => s.exerciseId === setId) ?? null;
  const uploadOf = (s: UploadSlot) => uploads.find((u) => u.exerciseId === s.exerciseId) ?? null;
  const valuesOf = (s: UploadSlot) => drafts[s.exerciseId] ?? savedValues(s, uploadOf(s));
  const isDirty = (s: UploadSlot) =>
    !!drafts[s.exerciseId] && !same(drafts[s.exerciseId], savedValues(s, uploadOf(s)));

  // Every set of this day that has a video: these are what the button saves and sends.
  const filmed = (day?.slots ?? [])
    .map((s) => ({ s, videoId: videoIdOf(s, uploadOf(s)) }))
    .filter((x): x is { s: UploadSlot; videoId: string } => x.videoId !== null);
  const toSend = filmed.filter(({ s, videoId }) => !(s.video?.sent && s.video.id === videoId));
  const changed = filmed.filter(({ s }) => isDirty(s));

  const pickDay = (i: number) => {
    setDayIndex(i);
    setState(null);
    const d = days[i];
    setSetId((d.slots.find((s) => !s.video) ?? d.slots[0])?.exerciseId ?? null);
  };

  const submit = () => {
    setState(null);
    startTransition(async () => {
      const result = await saveDay(filmed.map(({ s, videoId }) => ({ videoId, label: s.label, ...valuesOf(s) })));
      setState(result);
      if (result?.ok) {
        clearDrafts(filmed.map(({ s }) => s.exerciseId));
        router.refresh();
      }
    });
  };

  const label =
    toSend.length > 0
      ? toSend.length === 1
        ? "Send 1 set to coach"
        : `Send ${toSend.length} sets to coach`
      : changed.length > 0
        ? "Save changes"
        : filmed.length > 0
          ? "All sent"
          : "Send to coach";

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
        {day?.slots.map((s) => {
          const hasVideo = videoIdOf(s, uploadOf(s)) !== null;
          return (
            <SetRow
              key={s.exerciseId}
              slot={s}
              // Once filmed, the row shows what was lifted (typed or saved), not the plan.
              line={(hasVideo && typedLine(valuesOf(s), s.sets)) || s.line}
              dirty={isDirty(s)}
              checked={s.exerciseId === setId}
              onPick={() => {
                setSetId(s.exerciseId);
                setState(null);
              }}
            />
          );
        })}
      </fieldset>

      {slot && (
        <SlotPanel
          key={slot.exerciseId}
          slot={slot}
          values={valuesOf(slot)}
          onChange={(d) => {
            setDraft(slot.exerciseId, d);
            setState(null);
          }}
        />
      )}

      <div className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-30 border-t">
        <div className="mx-auto max-w-md px-5 py-4 lg:max-w-2xl">
          {(state?.error || state?.ok) && (
            <p role="status" className="text-chalk mb-3 text-center text-[15px]">
              {state.error ?? state.ok}
            </p>
          )}
          <Button
            tone="red"
            type="button"
            onClick={submit}
            pending={pending}
            disabled={filmed.length === 0 || (toSend.length === 0 && changed.length === 0)}
          >
            {pending ? "Sending…" : label}
          </Button>
          {filmed.length === 0 && (
            <p className="text-muted mt-2 text-center text-[14px]">Choose a video for a set first.</p>
          )}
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
  const upload = useUpload(slot.exerciseId);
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
  const upload = useUpload(slot.exerciseId);
  const fileInput = useRef<HTMLInputElement>(null);

  const uploading = isActive(upload);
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
          if (file) start(file, slot.exerciseId, slot.label);
          e.target.value = "";
        }}
      />

      <div className="mt-6 flex items-center gap-4">
        <div className="bg-surface relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl">
          <VideoThumb posterUrl={poster} videoUrl={fallbackVideo} />
        </div>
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
