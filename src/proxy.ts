import { NextResponse, type NextRequest } from "next/server";
import { hasValidSession, LOGIN_PATH, SESSION_COOKIE } from "@/auth/config";

/**
 * Every page except the login page requires a valid session cookie. This is the
 * optimistic check; pages and server actions verify the session again themselves.
 */
export function proxy(request: NextRequest) {
  const loggedIn = hasValidSession(request.cookies.get(SESSION_COOKIE)?.value);
  const onLoginPage = request.nextUrl.pathname === LOGIN_PATH;

  if (!loggedIn && !onLoginPage) return NextResponse.redirect(new URL(LOGIN_PATH, request.url));
  if (loggedIn && onLoginPage) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  // Everything except Next.js build assets and the favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
