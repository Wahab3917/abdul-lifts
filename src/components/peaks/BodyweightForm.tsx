"use client";

import { useState, useTransition } from "react";
import { saveBodyweight } from "@/app/(app)/peaks/actions";
import { cleanDecimal } from "@/lib/decimal";

/** "Bodyweight 53 kg" with Edit (Abdul only). */
export function BodyweightForm({ peakNumber, kg }: { peakNumber: number; kg: number | null }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(kg === null ? "" : String(kg));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!editing) {
    return (
      <p className="text-muted flex items-center gap-3 text-[15px]">
        Bodyweight {kg === null ? "not set" : `${kg} kg`}
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-soft hover:text-chalk min-h-11 underline underline-offset-4"
        >
          {kg === null ? "Add" : "Edit"}
        </button>
      </p>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const kg = Number(value);
        if (value !== "" && (!Number.isFinite(kg) || kg < 30 || kg > 300)) {
          setError("Bodyweight in kg, between 30 and 300.");
          return;
        }
        startTransition(async () => {
          const r = await saveBodyweight(peakNumber, value);
          if (r.ok) setEditing(false);
          else setError(r.error ?? "Couldn't save.");
        });
      }}
    >
      <label htmlFor="bodyweight" className="text-muted text-[15px]">
        Bodyweight (kg)
      </label>
      <input
        id="bodyweight"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="53"
        value={value}
        onChange={(e) => {
          setError(null);
          setValue(cleanDecimal(e.target.value));
        }}
        className="bg-surface border-line focus:border-muted font-display h-11 w-24 rounded-xl border text-center text-[20px] font-bold outline-none"
      />
      <button type="submit" disabled={pending} className="text-chalk min-h-11 font-semibold underline underline-offset-4">
        {pending ? "Saving…" : "Save"}
      </button>
      <button type="button" onClick={() => setEditing(false)} className="text-soft min-h-11 underline underline-offset-4">
        Cancel
      </button>
      {error && (
        <p role="alert" className="w-full text-[15px]">
          {error}
        </p>
      )}
    </form>
  );
}
