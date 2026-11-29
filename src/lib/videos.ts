import "server-only";
import { deleteObject } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

/** R2 keys for a video row. No extension: the content type lives in R2's metadata. */
export const videoKey = (id: string) => `videos/${id}`;
export const posterKey = (id: string) => `posters/${id}`;

/**
 * Deletes videos (rows, their R2 files and, by cascade, their reviews).
 * Uses the caller's Supabase client, so the lifter-only write rule applies.
 */
export async function deleteVideos(ids: string[]) {
  if (ids.length === 0) return;
  const supabase = await createClient();
  const { data } = await supabase.from("videos").select("id, r2_key, poster_key").in("id", ids);
  for (const v of data ?? []) {
    await deleteObject(v.r2_key);
    if (v.poster_key) await deleteObject(v.poster_key);
  }
  const { error } = await supabase.from("videos").delete().in("id", ids);
  if (error) throw new Error(error.message);
}
