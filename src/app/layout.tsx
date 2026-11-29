import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import { Suspense } from "react";
import { NavProgress } from "@/components/NavProgress";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["700", "800"],
});

// Absolute links in share previews need the site's address. On Vercel this is the
// production domain; locally it falls back to the live URL.
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "https://abdul-lifts.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Abdul Lifts",
  description: "Abdul's powerlifting training, filmed and reviewed.",
  applicationName: "Abdul Lifts",
  // iPhone "Add to Home Screen": full screen, the page runs under the status bar
  // (screens already pad for the notch with safe-area insets).
  appleWebApp: { capable: true, title: "Abdul Lifts", statusBarStyle: "black-translucent" },
  // Link previews (WhatsApp, iMessage...). The image is src/app/opengraph-image.tsx.
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Abdul Lifts",
    title: "Abdul Lifts",
    description: "Abdul's powerlifting training, filmed and reviewed.",
  },
  twitter: { card: "summary_large_image", title: "Abdul Lifts", description: "Abdul's powerlifting training, filmed and reviewed." },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#141414",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the preloader script adds a class to <html> before hydration.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${barlowCondensed.variable} h-full`}
    >
      <body className="min-h-full">
        <Suspense>
          <NavProgress />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
