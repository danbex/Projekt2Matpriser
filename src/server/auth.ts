import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasValidSession, LOGIN_PATH, SESSION_COOKIE } from "@/auth/config";

/**
 * Sends the visitor to the login page unless logged in. Pages and server actions
 * call this themselves: the proxy is only an optimistic check.
 */
export async function requireLogin(): Promise<void> {
  if (!hasValidSession((await cookies()).get(SESSION_COOKIE)?.value)) redirect(LOGIN_PATH);
}
