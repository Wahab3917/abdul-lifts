import { barbellIcon } from "@/lib/barbell-icon";

export const alt = "Abdul Lifts";
export const size = { width: 600, height: 600 };
export const contentType = "image/png";

/**
 * Link preview image (WhatsApp, iMessage...): just the barbell, centred on Iron. Square,
 * so apps show it as a small thumbnail beside the title and description.
 */
export default function OpenGraphImage() {
  return barbellIcon(600, 0.72);
}
