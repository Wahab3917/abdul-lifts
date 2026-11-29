"use client";

import { useFormStatus } from "react-dom";
import { Spinner } from "./Form";

/** Submit button for the log out form: shows it's working until the home page loads. */
export function LogOutButton({ className }: { className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending || undefined} className={`${className} gap-2 disabled:opacity-70`}>
      {pending && <Spinner />}
      {pending ? "Logging out…" : "Log out"}
    </button>
  );
}
