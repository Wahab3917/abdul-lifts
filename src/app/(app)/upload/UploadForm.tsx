"use client";

import { useActionState, useRef, useState } from "react";
import { Button, FormMessage } from "@/components/Form";
import { isActive, uploadStatus, useUpload, useUploads } from "@/components/uploads/UploadProvider";
import { clock } from "@/lib/time";
import { saveVideoDetails } from "./actions";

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
    actualKg: number | null;
    actualReps: number | null;
    actualRpe: number | null;
    note: string | null;
  } | null;
};

export type UploadDay = { number: number; href: string; slots: UploadSlot[] };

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

export function UploadForm({ days, initialSet }: { days: UploadDay[]; initialSet: number | null }) {
  const first = initialPick(days, initialSet);
  const [dayIndex, setDayIndex] = useState(first.day);
  const [setId, setSetId] = useState<number | null>(first.set);

  const day = days[dayIndex];
  const slot = day?.slots.find((s) => s.exerciseId === setId) ?? null;

  const pickDay = (i: number) => {
    setDayIndex(i);
    const d = days[i];
    setSetId((d.slots.find((s) => !s.video) ?? d.slots[0])?.exerciseId ?? null);
  };

  return (
    <>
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
          <SetRow key={s.exerciseId} slot={s} checked={s.exerciseId === setId} onPick={() => setSetId(s.exerciseId)} />
        ))}
      </fieldset>

      {slot && <SlotPanel key={slot.exerciseId} slot={slot} dayHref={day.href} />}
    </>
  );
}

function SetRow({ slot, checked, onPick }: { slot: UploadSlot; checked: boolean; onPick: () => void }) {
  const upload = useUpload(slot.exerciseId);
  const note = isActive(upload) ? "Uploading" : slot.video ? (slot.video.sent ? "Sent to coach" : "Filmed") : null;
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
        {note && <span className="text-muted block text-[14px]">{note}</span>}
      </span>
      <span className="font-display text-[20px] font-bold whitespace-nowrap">{slot.line}</span>
    </label>
  );
}

/** The chosen set: its video (or upload progress), the actual numbers and the note. */
function SlotPanel({ slot, dayHref }: { slot: UploadSlot; dayHref: string }) {
  const { start } = useUploads();
  const upload = useUpload(slot.exerciseId);
  const fileInput = useRef<HTMLInputElement>(null);

  const uploading = isActive(upload);
  const videoId = (upload?.stage !== "failed" ? upload?.videoId : null) ?? slot.video?.id ?? null;
  const sent = !!slot.video?.sent && (!upload || upload.videoId === slot.video?.id);
  const poster = upload?.posterUrl ?? slot.video?.posterUrl ?? null;
  const duration = upload?.durationS ?? slot.video?.durationS ?? null;

  const action = saveVideoDetails.bind(null, videoId ?? "", true, dayHref);
  const [state, formAction, pending] = useActionState(action, null);

  const v = upload ? null : slot.video;
  const defaults = {
    kg: v?.actualKg ?? slot.startKg,
    reps: v?.actualReps ?? slot.startReps,
    rpe: v?.actualRpe ?? null,
    note: v?.note ?? "",
  };

  return (
    <form action={formAction} className="pb-28">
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
          {poster && (
            // eslint-disable-next-line @next/next/no-img-element -- signed Worker URL or a local blob
            <img src={poster} alt="" className="size-full object-cover" />
          )}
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
                        style={{ width: `${Math.round((upload.stage === "uploading" ? upload.progress : upload.stage === "finishing" ? 1 : 0) * 100)}%` }}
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
        <NumberBox id="actual_kg" label="Weight (kg)" step="0.5" defaultValue={defaults.kg} />
        <NumberBox id="actual_reps" label="Reps" step="1" defaultValue={defaults.reps} />
        <NumberBox id="actual_rpe" label="RPE" step="0.5" min={1} max={10} defaultValue={defaults.rpe} />
      </div>
      {slot.sheetKg && <p className="text-muted mt-2 text-[15px]">Sheet says {slot.sheetKg}.</p>}

      <label htmlFor="lifter_note" className="text-muted mt-6 block text-[15px]">
        Note for coach
      </label>
      <textarea
        id="lifter_note"
        name="lifter_note"
        rows={4}
        maxLength={2000}
        defaultValue={defaults.note}
        placeholder="How it felt, anything to check"
        className="bg-surface border-line placeholder:text-muted focus:border-muted mt-2 block w-full rounded-xl border p-4 text-[17px] outline-none"
      />
      <FormMessage>{state?.error}</FormMessage>

      <div className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-30 border-t">
        <div className="mx-auto max-w-md px-5 py-4 lg:max-w-2xl">
          <Button tone="red" type="submit" pending={pending} disabled={!videoId}>
            {pending ? "Sending…" : sent ? "Save changes" : "Send to coach"}
          </Button>
          {!videoId && <p className="text-muted mt-2 text-center text-[14px]">Choose a video first.</p>}
        </div>
      </div>
    </form>
  );
}

function NumberBox({
  id,
  label,
  step,
  min = 0,
  max,
  defaultValue,
}: {
  id: string;
  label: string;
  step: string;
  min?: number;
  max?: number;
  defaultValue: number | null;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-muted block text-[15px]">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        defaultValue={defaultValue ?? ""}
        className="bg-surface border-line focus:border-muted font-display mt-2 block h-16 w-full rounded-xl border text-center text-[30px] font-bold outline-none"
      />
    </div>
  );
}
