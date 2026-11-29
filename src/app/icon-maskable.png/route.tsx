import { barbellIcon } from "@/lib/barbell-icon";

/** 512px "maskable" icon: the barbell kept inside the safe zone so Android's mask never cuts the plates. */
export function GET() {
  return barbellIcon(512, 0.72);
}
