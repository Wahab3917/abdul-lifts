import Link from "next/link";
import { AccountLinks } from "@/components/AccountLinks";
import { PageContainer } from "@/components/PageContainer";
import { requireCoach } from "@/lib/auth";

/** Coach settings: who's logged in, change password, log out. */
export default async function CoachSettingsPage() {
  const coach = await requireCoach();
  return (
    <PageContainer>
      <Link
        href="/coach/home"
        className="text-soft hover:text-chalk -ml-1 mt-2 flex min-h-11 w-fit items-center gap-2 text-[17px] active:opacity-70"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Home
      </Link>
      <h1 className="font-display mt-3 text-[56px] leading-none font-extrabold uppercase">Settings</h1>
      <p className="text-muted mt-3 text-[17px]">Logged in as {coach.name ?? "coach"}.</p>
      <div className="border-line mt-8 border-t pt-6">
        <AccountLinks />
      </div>
    </PageContainer>
  );
}
