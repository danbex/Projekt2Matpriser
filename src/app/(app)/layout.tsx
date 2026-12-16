import Link from "next/link";
import { logOut } from "../login/actions";

/** Pages behind the login: navigation and a logout button. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <nav className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-4 text-sm text-zinc-600">
        <Link href="/" className="py-1 hover:underline">
          Veckans rapport
        </Link>
        <Link href="/bevakningar" className="py-1 hover:underline">
          Bevakningar
        </Link>
        <form action={logOut} className="ml-auto">
          <button type="submit" className="py-1 hover:underline">
            Logga ut
          </button>
        </form>
      </nav>
      {children}
    </>
  );
}
