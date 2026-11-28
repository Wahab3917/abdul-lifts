"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/Form";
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
          className="border-line text-chalk flex min-h-11 items-center rounded-xl border px-4 text-[15px] font-semibold disabled:opacity-60"
        >
          {pending ? "Syncing…" : "Sync now"}
        </button>
      </div>
      <FormMessage>{state?.error ?? state?.ok}</FormMessage>
    </form>
  );
}
