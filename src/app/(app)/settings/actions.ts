"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { requireLifter } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// No look-alike characters (0/O, 1/l/I), so it's easy to read out or type.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generatePassword(length = 14) {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export type AddCoachState = (FormState & { password?: string; email?: string }) | null;

/**
 * Lifter only. Creates the coach's account directly (no email is sent) and
 * returns a one-time password for Abdul to share in person.
 */
export async function addCoach(_prev: AddCoachState, formData: FormData): Promise<AddCoachState> {
  await requireLifter();

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  if (!EMAIL.test(email)) return { error: "Enter a valid email." };

  const admin = createAdminClient();
  const password = generatePassword();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    return { error: error?.message ?? "Couldn't create the account." };
  }

  const { error: roleError } = await admin
    .from("profiles")
    .update({ role: "coach", ...(name ? { name } : {}) })
    .eq("id", data.user.id);
  if (roleError) {
    // Don't leave an account without a role behind.
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: `Couldn't set the coach role: ${roleError.message}` };
  }

  revalidatePath("/settings");
  return { ok: "Coach added.", email, password };
}
