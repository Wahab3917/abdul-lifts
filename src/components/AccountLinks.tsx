import Link from "next/link";
import { logOut } from "@/app/actions/auth";
import { LogOutButton } from "./LogOutButton";

const linkStyle = "text-soft hover:text-chalk active:opacity-70 flex min-h-11 items-center text-[17px] underline underline-offset-4";

/** "Change password" and "Log out", for the lifter and the coach. */
export function AccountLinks() {
  return (
    <div className="flex flex-col items-start gap-2">
      <Link href="/password" className={linkStyle}>
        Change password
      </Link>
      <form action={logOut}>
        <LogOutButton className={linkStyle} />
      </form>
    </div>
  );
}
