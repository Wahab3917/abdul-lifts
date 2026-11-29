import type { MetadataRoute } from "next";

/**
 * Web app manifest: "Add to Home Screen" opens Abdul Lifts full screen (no browser bar)
 * with the barbell icon. It starts at "/", which sends Abdul to Home, Wasiq to their
 * Home, and anyone signed out to the public page.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Abdul Lifts",
    short_name: "Abdul Lifts",
    description: "Abdul's powerlifting training, filmed and reviewed.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#141414",
    theme_color: "#141414",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
