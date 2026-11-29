import { redirect } from "next/navigation";

/** The coach's queue moved to /coach; old links and bookmarks still work. */
export default function QueuePage() {
  redirect("/coach");
}
