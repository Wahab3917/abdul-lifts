import Link from "next/link";
import { Placeholder } from "@/components/Placeholder";

export default function SignInPage() {
  return (
    <>
      <Placeholder title="Sign in" note="Sign in arrives with Supabase auth in a later phase." />
      <div className="mx-auto max-w-md px-5">
        <Link href="/" className="mt-4 inline-flex min-h-11 items-center text-[15px] font-medium">
          Back to home
        </Link>
      </div>
    </>
  );
}
