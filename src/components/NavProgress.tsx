"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Give up if a page never arrives (offline, error), so the bar can't hang forever. */
const TIMEOUT_MS = 15_000;

/**
 * Thin chalk bar along the top of the screen from the moment a link is tapped until the
 * next screen is in place, so a slow page never looks like a missed tap. Also usable
 * from code (form redirects) through `startNavProgress()`.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = search ? `${pathname}?${search}` : pathname;
  // The URL we were on when loading started; the bar is on until the URL changes.
  const [from, setFrom] = useState<string | null>(null);
  const loading = from !== null && from === here;

  useEffect(() => {
    const start = () => setFrom(location.pathname + location.search);
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(START_EVENT, start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(START_EVENT, start);
    };
  }, []);

  useEffect(() => {
    if (!loading) return;
    const id = setTimeout(() => setFrom(null), TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [loading]);

  return <div aria-hidden="true" className="nav-progress" data-on={loading || undefined} />;
}

const START_EVENT = "nav-progress-start";

/** Show the bar for a navigation that doesn't start from a link (a form that redirects). */
export function startNavProgress() {
  window.dispatchEvent(new Event(START_EVENT));
}
