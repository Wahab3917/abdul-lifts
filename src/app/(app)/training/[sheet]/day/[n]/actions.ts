"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { requireLifter } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Lifter only: the day's note and session RPE. */
export async function saveDayNote(
  dayId: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireLifter();

  const note = String(formData.get("note") ?? "").trim();
  const rpeRaw = String(formData.get("session_rpe") ?? "").trim();
  const rpe = rpeRaw === "" ? null : Number(rpeRaw);
  if (rpe !== null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10 || (rpe * 2) % 1 !== 0)) {
    return { error: "Session RPE is 1 to 10, in steps of 0.5." };
  }
  if (note.length > 2000) return { error: "Keep the note under 2,000 characters." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("days")
    .update({ lifter_note: note || null, session_rpe: rpe })
    .eq("id", dayId);
  if (error) return { error: "Couldn't save. Try again." };

  revalidatePath("/training", "layout");
  return { ok: "Saved." };
}
