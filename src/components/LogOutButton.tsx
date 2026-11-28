import { logOut } from "@/app/actions/auth";

export function LogOutButton() {
  return (
    <form action={logOut}>
      <button
        type="submit"
        className="text-soft flex min-h-11 items-center text-[17px] underline underline-offset-4"
      >
        Log out
      </button>
    </form>
  );
}
