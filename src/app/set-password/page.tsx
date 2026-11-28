import { Suspense } from "react";
import { PageContainer } from "@/components/PageContainer";
import { requireUser } from "@/lib/auth";
import { SetPasswordForm } from "./SetPasswordForm";

async function SignedInOnly({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}

export default function SetPasswordPage() {
  return (
    <PageContainer>
      <h1 className="font-display mt-8 text-[56px] leading-none font-extrabold uppercase">
        Password
      </h1>
      <p className="text-muted mt-3 text-[15px]">Choose a password for logging in next time.</p>
      <Suspense>
        <SignedInOnly>
          <SetPasswordForm />
        </SignedInOnly>
      </Suspense>
    </PageContainer>
  );
}
