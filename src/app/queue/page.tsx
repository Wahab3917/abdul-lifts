import { Suspense } from "react";
import { PageContainer } from "@/components/PageContainer";
import { AccountLinks } from "@/components/AccountLinks";
import { requireCoach } from "@/lib/auth";

async function CoachQueue() {
  const coach = await requireCoach();
  return (
    <>
      <p className="text-muted mt-3 text-[15px]">
        Logged in as {coach.name ?? "coach"}. Lifts to review will show here.
      </p>
      <div className="border-line mt-10 border-t pt-6">
        <AccountLinks />
      </div>
    </>
  );
}

// Coach landing page. The review queue itself arrives in a later phase.
export default function QueuePage() {
  return (
    <PageContainer>
      <h1 className="font-display mt-8 text-[56px] leading-none font-extrabold uppercase">
        Reviews
      </h1>
      <Suspense>
        <CoachQueue />
      </Suspense>
    </PageContainer>
  );
}
