import { barbellIcon } from "@/lib/barbell-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iPhone home-screen icon. The phone rounds the corners itself.
export default function AppleIcon() {
  return barbellIcon(180);
}
