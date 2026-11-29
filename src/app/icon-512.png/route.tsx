import { barbellIcon } from "@/lib/barbell-icon";

/** 512px app icon for the web app manifest (Android home screen, install prompt). */
export function GET() {
  return barbellIcon(512);
}
