"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { requireLifter } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lifter only. Sends a Supabase invite email and gives the new account the coach role. */
export async function inviteCoach(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireLifter();

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  if (!EMAIL.test(email)) return { error: "Enter a valid email." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl()}/auth/confirm`,
  });
  if (error || !data.user) {
    return { error: error?.message ?? "Couldn't send the invite." };
  }

  const { error: roleError } = await admin
    .from("profiles")
    .update({ role: "coach", ...(name ? { name } : {}) })
    .eq("id", data.user.id);
  if (roleError) return { error: `Invite sent, but setting the coach role failed: ${roleError.message}` };

  revalidatePath("/settings");
  return { ok: `Invite sent to ${email}.` };
}
