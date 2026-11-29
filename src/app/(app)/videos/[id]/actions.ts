"use server";

import { revalidatePath } from "next/cache";
import { requireLifter } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Abdul opened these reviews: they stop counting as new on Home. */
export async function markReviewsSeen(ids: string[]) {
  await requireLifter();
  const clean = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (clean.length === 0) return;
  const supabase = await createClient();
  await supabase.rpc("mark_reviews_seen", { ids: clean });
  revalidatePath("/home");
}
