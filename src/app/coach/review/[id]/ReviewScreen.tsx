"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Spinner } from "@/components/Form";
import { Player, type PlayerApi } from "@/components/player/Player";
import { clock } from "@/lib/time";
import { deleteReview, saveReview, type ReviewInput } from "./actions";

type Light = boolean | null;
type Draft = {
  lights: [Light, Light, Light];
  technique: number | null;
  tags: string[];
  remark: string;
  nextIdea: string;
  markers: { t: number; text: string }[];
};

type Props = {
  videoId: string;
  src: string | null;
  poster: string | null;
  durationS: number | null;
  /** The saved review, or null for a new one. */
  initial: ReviewInput | null;
  knownTags: string[];
  /** Where Send goes next (the next set to review, or the queue). */
  nextHref: string;
  /** Where Skip goes (null when nothing else is waiting). */
  skipHref: string | null;
  /** Lift name, set line and Abdul's note (server-rendered). */
  header: React.ReactNode;
  /** Desktop left column: the video's week. */
  weekColumn: React.ReactNode;
};

const draftKey = (id: string) => `abdul-lifts-review-${id}`;

function fromInput(r: ReviewInput | null): Draft {
  return {
    lights: r?.lights ? [r.lights[0], r.lights[1], r.lights[2]] : [null, null, null],
    technique: r?.technique ?? null,
    tags: r?.tags ?? [],
    remark: r?.remark ?? "",
    nextIdea: r?.nextIdea ?? "",
    markers: r?.markers ?? [],
  };
}

/** "Good lift, 2 of 3 white." once all three are set. */
function lightsText(l: Draft["lights"]) {
  if (l.every((x) => x === null)) return "Tap a light for white, again for red. Optional.";
  if (l.some((x) => x === null)) return "Set all three, or leave them blank.";
  const white = l.filter(Boolean).length;
  return white >= 2 ? `Good lift, ${white} of 3 white.` : `No lift, ${3 - white} of 3 red.`;
}

/** Wide screens get three columns; the player drops its back arrow and gets rounded corners. */
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

/**
 * Review a lift: the video with "Mark 0:41", then lights, technique, tags, remark,
 * markers and an idea for next session. Unsent work is kept per video in this tab,
 * so Skip or a refresh doesn't lose it.
 */
export function ReviewScreen(props: Props) {
  const { videoId, initial } = props;
  const router = useRouter();
  const player = useRef<PlayerApi>(null);
  const wide = useWide();
  const [draft, setDraftState] = useState<Draft>(() => fromInput(initial));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [tagInput, setTagInput] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();

  const removeReview = () =>
    startDelete(async () => {
      const result = await deleteReview(videoId);
      if (!result.ok) {
        setError(result.error);
        setConfirmDelete(false);
        return;
      }
      try {
        sessionStorage.removeItem(draftKey(videoId));
      } catch {
        // fine
      }
      startDelete(() => {
        setDraftState(fromInput(null));
        setConfirmDelete(false);
        router.refresh();
      });
    });

  // Pick up an unsent draft for this video (after the first render, so the server and
  // browser render the same thing).
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(draftKey(videoId));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring browser-only state once
      if (saved) setDraftState(JSON.parse(saved) as Draft);
    } catch {
      // storage blocked or bad data: start from the saved review
    }
  }, [videoId]);

  const setDraft = (patch: Partial<Draft>) => {
    setError(null);
    setDraftState((d) => {
      const next = { ...d, ...patch };
      try {
        sessionStorage.setItem(draftKey(videoId), JSON.stringify(next));
      } catch {
        // fine without it
      }
      return next;
    });
  };

  const tapLight = (i: number) => {
    const lights = [...draft.lights] as Draft["lights"];
    lights[i] = lights[i] === null ? true : !lights[i];
    setDraft({ lights });
  };

  const toggleTag = (t: string) =>
    setDraft({ tags: draft.tags.includes(t) ? draft.tags.filter((x) => x !== t) : [...draft.tags, t] });

  const addTag = () => {
    const t = (tagInput ?? "").trim().replace(/\s+/g, " ");
    if (t && !draft.tags.includes(t)) setDraft({ tags: [...draft.tags, t] });
    setTagInput(null);
  };

  const addMarker = () => {
    const t = Math.round((player.current?.time() ?? 0) * 10) / 10;
    const markers = [...draft.markers.filter((m) => m.t !== t), { t, text: "" }].sort((a, b) => a.t - b.t);
    setDraft({ markers });
  };

  const send = () => {
    const lights = draft.lights.every((l) => l !== null) ? (draft.lights as boolean[]) : null;
    if (!lights && draft.lights.some((l) => l !== null)) {
      setError("Set all three lights, or leave them blank.");
      return;
    }
    startTransition(async () => {
      const result = await saveReview(videoId, {
        lights,
        technique: draft.technique,
        tags: draft.tags,
        remark: draft.remark,
        nextIdea: draft.nextIdea,
        markers: draft.markers,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      try {
        sessionStorage.removeItem(draftKey(videoId));
      } catch {
        // fine
      }
      startTransition(() => router.push(props.nextHref));
    });
  };

  const tags = [...new Set([...props.knownTags, ...draft.tags])];
  const editing = initial !== null;
  const sendLabel = editing ? "Save changes" : wide ? "Send and open next" : "Send review";

  const field = "bg-surface border-line placeholder:text-muted focus:border-muted block w-full rounded-xl border text-[17px] outline-none";

  const form = (
    <div className="space-y-8">
      <section>
        <h2 className="text-[19px] font-semibold">Lights</h2>
        <div className="mt-3 flex gap-4">
          {draft.lights.map((l, i) => (
            <button
              key={i}
              type="button"
              onClick={() => tapLight(i)}
              aria-label={`Light ${i + 1}: ${l === null ? "not set" : l ? "white" : "red"}`}
              className={`size-20 rounded-full transition-colors active:scale-95 lg:size-16 ${
                l === null ? "border-muted border-2 border-dashed" : l ? "bg-chalk" : "bg-red"
              }`}
            />
          ))}
        </div>
        <p className="text-muted mt-2 text-[15px]">
          {lightsText(draft.lights)}
          {draft.lights.some((l) => l !== null) && (
            <button
              type="button"
              onClick={() => setDraft({ lights: [null, null, null] })}
              className="text-soft hover:text-chalk ml-2 underline underline-offset-4"
            >
              Clear
            </button>
          )}
        </p>
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[19px] font-semibold">Technique</h2>
          {draft.technique !== null && (
            <p className="font-display text-[32px] leading-none font-bold">
              {draft.technique}
              <span className="text-muted text-[18px]">/10</span>
            </p>
          )}
        </div>
        <div className="mt-3 grid grid-cols-10 gap-1.5" role="radiogroup" aria-label="Technique, 1 to 10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
            const on = draft.technique === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setDraft({ technique: on ? null : n })}
                className={`font-display flex h-12 items-center justify-center rounded-lg border text-[20px] font-bold active:scale-95 ${
                  on ? "bg-chalk text-iron border-chalk" : "border-line hover:border-muted"
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-[19px] font-semibold">Tags</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map((t) => {
            const on = draft.tags.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTag(t)}
                className={`min-h-11 rounded-full border px-4 text-[16px] active:scale-95 ${
                  on ? "bg-chalk text-iron border-chalk" : "border-line hover:border-muted"
                }`}
              >
                {t}
              </button>
            );
          })}
          {tagInput === null ? (
            <button
              type="button"
              onClick={() => setTagInput("")}
              className="border-line text-soft hover:border-muted min-h-11 rounded-full border border-dashed px-4 text-[16px]"
            >
              + Tag
            </button>
          ) : (
            <span className="flex items-center gap-2">
              <input
                autoFocus
                value={tagInput}
                maxLength={30}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag();
                  } else if (e.key === "Escape") setTagInput(null);
                }}
                onBlur={addTag}
                placeholder="New tag"
                aria-label="New tag"
                className="bg-surface border-muted min-h-11 w-40 rounded-full border px-4 text-[16px] outline-none"
              />
            </span>
          )}
        </div>
      </section>

      <section>
        <label htmlFor="remark" className="text-[19px] font-semibold">
          Remark
        </label>
        <textarea
          id="remark"
          rows={4}
          maxLength={2000}
          value={draft.remark}
          onChange={(e) => setDraft({ remark: e.target.value })}
          placeholder="What you saw and what to change"
          className={`${field} mt-3 p-4`}
        />
      </section>

      <section>
        <h2 className="text-[19px] font-semibold">Markers</h2>
        {draft.markers.length === 0 ? (
          <p className="text-muted mt-2 text-[15px]">Pause on a moment and tap Mark to point at it.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {draft.markers.map((m, i) => (
              <li key={`${m.t}-${i}`} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => player.current?.seek(m.t)}
                  aria-label={`Jump to ${clock(m.t)}`}
                  className="text-red hover:bg-surface font-display min-h-11 w-16 shrink-0 rounded-lg text-[20px] font-bold"
                >
                  {clock(m.t)}
                </button>
                <input
                  value={m.text}
                  maxLength={200}
                  onChange={(e) =>
                    setDraft({ markers: draft.markers.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })
                  }
                  placeholder="What happens here"
                  aria-label={`Marker at ${clock(m.t)}`}
                  className={`${field} min-h-11 px-3`}
                />
                <button
                  type="button"
                  onClick={() => setDraft({ markers: draft.markers.filter((_, j) => j !== i) })}
                  aria-label={`Remove marker at ${clock(m.t)}`}
                  className="text-muted hover:text-chalk flex size-11 shrink-0 items-center justify-center"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <label htmlFor="next-idea" className="text-[19px] font-semibold">
          For next session
        </label>
        <input
          id="next-idea"
          maxLength={2000}
          value={draft.nextIdea}
          onChange={(e) => setDraft({ nextIdea: e.target.value })}
          placeholder="e.g. Add 2×3 paused deadlifts at 60%"
          className={`${field} mt-3 min-h-14 px-4`}
        />
      </section>
    </div>
  );

  const actions = (
    <div className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-30 border-t lg:static lg:mt-8 lg:border-0 lg:bg-transparent lg:p-0">
      <div className="mx-auto max-w-md px-5 py-4 lg:max-w-none lg:p-0">
        {error && (
          <p role="alert" className="mb-3 text-center text-[15px] lg:text-left">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3">
          {props.skipHref && (
            <Link
              href={props.skipHref}
              className="text-soft hover:text-chalk flex min-h-[52px] items-center justify-center px-5 text-[17px] font-semibold active:opacity-70"
            >
              Skip
            </Link>
          )}
          <button
            type="button"
            onClick={send}
            disabled={pending}
            aria-busy={pending || undefined}
            className="bg-chalk text-iron hover:bg-soft flex min-h-[52px] flex-1 items-center justify-center gap-2.5 rounded-xl px-5 text-[18px] font-semibold active:scale-[0.98] disabled:opacity-70"
          >
            {pending && <Spinner />}
            {pending ? "Sending…" : sendLabel}
          </button>
        </div>
      </div>
    </div>
  );

  // Delete only applies to a sent review; a draft is simply not sent.
  const deleteRow = editing && (
    <div className="mt-10 flex flex-wrap items-center gap-x-6 border-line border-t pt-4">
      {confirmDelete ? (
        <>
          <p className="text-[15px]">Delete this review? Abdul won’t see it any more.</p>
          <button
            type="button"
            onClick={removeReview}
            disabled={deleting}
            className="text-soft hover:text-chalk flex min-h-11 items-center gap-2 text-[17px] underline underline-offset-4"
          >
            {deleting && <Spinner />}
            {deleting ? "Deleting…" : "Delete"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="text-soft hover:text-chalk min-h-11 text-[17px] underline underline-offset-4"
          >
            Keep it
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="text-soft hover:text-chalk min-h-11 text-[17px] underline underline-offset-4"
        >
          Delete review
        </button>
      )}
    </div>
  );

  const playerEl = (
    <Player
      videoId={videoId}
      src={props.src}
      poster={props.poster}
      durationS={props.durationS}
      markers={draft.markers}
      backHref="/coach"
      apiRef={player}
      framed={wide}
      action={(t) => (
        <button
          type="button"
          onClick={addMarker}
          className="border-chalk hover:bg-surface flex min-h-11 w-full items-center justify-center rounded-xl border text-[17px] font-semibold active:scale-[0.98]"
        >
          Mark {clock(t)}
        </button>
      )}
    />
  );

  return (
    <div className="lg:mx-auto lg:grid lg:max-w-[1440px] lg:grid-cols-[300px_minmax(0,1fr)_380px]">
      <aside className="border-line hidden border-r px-8 py-6 lg:block">
        <Link
          href="/coach"
          className="text-soft hover:text-chalk -ml-1 mb-4 flex min-h-11 w-fit items-center gap-2 text-[17px] active:opacity-70"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Reviews
        </Link>
        {props.weekColumn}
      </aside>
      <div className="lg:px-10 lg:py-8">
        {playerEl}
        <div className="px-safe mx-auto max-w-md lg:max-w-none lg:px-0">{props.header}</div>
      </div>
      <div className="px-safe mx-auto max-w-md pt-8 pb-36 lg:border-line lg:max-w-none lg:border-l lg:px-8 lg:pb-12">
        {form}
        {deleteRow}
        {actions}
      </div>
    </div>
  );
}
