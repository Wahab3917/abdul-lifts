import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Role = "lifter" | "coach";

export type CurrentUser = {
  id: string;
  role: Role;
  name: string | null;
};

/**
 * The signed-in user with a role, read once per request.
 * Reads cookies, so call it only inside a <Suspense> boundary.
 * Returns null when signed out or when the account has no role.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, name")
    .eq("id", userId)
    .maybeSingle();

  if (!profile?.role) return null;
  return { id: profile.id, role: profile.role as Role, name: profile.name };
});

/** Where each role lands after logging in. */
export function homeFor(role: Role) {
  return role === "lifter" ? "/home" : "/coach/home";
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireLifter() {
  const user = await requireUser();
  if (user.role !== "lifter") redirect(homeFor(user.role));
  return user;
}

export async function requireCoach() {
  const user = await requireUser();
  if (user.role !== "coach") redirect(homeFor(user.role));
  return user;
}
