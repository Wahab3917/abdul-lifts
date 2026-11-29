import Link from "next/link";
import { Suspense } from "react";
import { PageContainer } from "@/components/PageContainer";
import { homeFor, requireUser } from "@/lib/auth";
import { PasswordForm } from "./PasswordForm";

async function ChangePassword() {
  const user = await requireUser();
  return (
    <>
      <PasswordForm />
      <Link
        href={user.role === "lifter" ? "/settings" : homeFor(user.role)}
        className="text-soft hover:text-chalk active:opacity-70 mx-auto mt-5 flex min-h-11 w-fit items-center text-[17px] underline underline-offset-4"
      >
        Cancel
      </Link>
    </>
  );
}

// Change password, for the lifter and the coach.
export default function PasswordPage() {
  return (
    <PageContainer>
      <h1 className="font-display mt-8 text-[56px] leading-none font-extrabold uppercase">
        Password
      </h1>
      <p className="text-muted mt-3 text-[15px]">Choose a new password for logging in.</p>
      <Suspense>
        <ChangePassword />
      </Suspense>
    </PageContainer>
  );
}
