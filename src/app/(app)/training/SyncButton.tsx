"use client";

import { useActionState } from "react";
import { FormMessage, Spinner } from "@/components/Form";
import { syncNow } from "./[sheet]/actions";

/** "Sync now": pulls the latest spreadsheet from Dropbox. */
export function SyncButton({ lastSynced }: { lastSynced: string | null }) {
  const [state, action, pending] = useActionState(syncNow, null);

  return (
    <form action={action}>
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted text-[14px]">{lastSynced ?? "Not synced yet"}</p>
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending || undefined}
          className="border-line text-chalk hover:border-muted flex min-h-11 items-center gap-2 rounded-xl border px-4 text-[15px] font-semibold active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100"
        >
          {pending && <Spinner />}
          {pending ? "Syncing…" : "Sync now"}
        </button>
      </div>
      <FormMessage>{state?.error ?? state?.ok}</FormMessage>
    </form>
  );
}

/**
 * Compact version for the week header: a round-arrows button with the last sync time
 * under it. Success or error replaces that time line, so the header never jumps.
 */
export function HeaderSyncButton({ lastSynced }: { lastSynced: string | null }) {
  const [state, action, pending] = useActionState(syncNow, null);
  const message = state?.error ?? state?.ok;

  return (
    <form action={action} className="flex flex-col items-end">
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending || undefined}
        className="border-line text-chalk hover:border-muted flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-[15px] font-semibold active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={pending ? "animate-spin" : undefined}
          aria-hidden="true"
        >
          <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
          <path d="M4 3.5V8h4.5" />
          <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
          <path d="M20 20.5V16h-4.5" />
        </svg>
        {pending ? "Syncing…" : "Sync"}
      </button>
      <p className="text-muted mt-2 max-w-36 text-right text-[13px] leading-snug" role="status">
        {message ?? lastSynced ?? "Not synced yet"}
      </p>
    </form>
  );
}

