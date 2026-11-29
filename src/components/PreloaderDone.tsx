"use client";

import { useEffect } from "react";

/** After the preloader has played, keep it hidden for in-app visits to this page. */
export function PreloaderDone() {
  useEffect(() => {
    const t = setTimeout(() => document.documentElement.classList.add("preloaded"), 1900);
    return () => clearTimeout(t);
  }, []);
  return null;
}
