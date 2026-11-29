"use client";

import { useActionState, useState } from "react";
import { Button, FormMessage } from "@/components/Form";
import { saveDayNote } from "./actions";

type Props = { dayId: number; note: string | null; sessionRpe: number | null };

/** "Your note" with Edit; also holds the session RPE. */
export function NoteForm({ dayId, note, sessionRpe }: Props) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(
    async (prev: Parameters<typeof saveDayNote>[1], formData: FormData) => {
      const result = await saveDayNote(dayId, prev, formData);
      if (result?.ok) setEditing(false);
      return result;
    },
    null,
  );

  return (
    <section className="border-line border-b py-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[19px] font-semibold">Your note</h2>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-soft hover:text-chalk active:opacity-70 -mr-2 min-h-11 px-2 text-[16px] underline underline-offset-4"
          >
            {note ? "Edit" : "Add"}
          </button>
        )}
      </div>

      {editing ? (
        <form action={action} className="mt-3">
          <label htmlFor="note" className="sr-only">
            Note
          </label>
          <textarea
            id="note"
            name="note"
            rows={4}
            maxLength={2000}
            defaultValue={note ?? ""}
            placeholder="Sleep, how it felt, anything for your coach"
            className="bg-surface border-line placeholder:text-muted focus:border-muted block w-full rounded-xl border p-4 text-[17px] outline-none"
          />
          <label htmlFor="session_rpe" className="text-muted mt-4 block text-[15px]">
            Session RPE
          </label>
          <input
            id="session_rpe"
            name="session_rpe"
            type="number"
            inputMode="decimal"
            min={1}
            max={10}
            step={0.5}
            defaultValue={sessionRpe ?? ""}
            className="bg-surface border-line focus:border-muted mt-2 block h-[52px] w-28 rounded-xl border px-4 text-[17px] outline-none"
          />
          <div className="mt-5 flex gap-3">
            <Button type="submit" pending={pending} className="flex-1">
              {pending ? "Saving…" : "Save"}
            </Button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-soft hover:text-chalk active:opacity-70 min-h-11 px-4 text-[16px] underline underline-offset-4"
            >
              Cancel
            </button>
          </div>
          <FormMessage>{state?.error}</FormMessage>
        </form>
      ) : note ? (
        <p className="mt-3 text-[17px] leading-relaxed whitespace-pre-line">{note}</p>
      ) : (
        <p className="text-muted mt-3 text-[15px]">No note yet.</p>
      )}
    </section>
  );
}
