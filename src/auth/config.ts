/** Login settings, read from `.env` (see `.env.example`). Shared by the proxy and server code. */
import { isSessionTokenValid } from "./session-token";

export const SESSION_COOKIE = "matpriser_session";

export const LOGIN_PATH = "/login";

const MIN_SECRET_LENGTH = 32;

/** The owner's password, or "" when not set (then nobody can log in). */
export function configuredPassword(): string {
  return process.env.MATPRISER_PASSWORD ?? "";
}

/** The secret that signs session cookies, or null when missing or too short to be safe. */
export function sessionSecret(): string | null {
  const secret = process.env.MATPRISER_SESSION_SECRET ?? "";
  return secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

/** True when the session cookie value is a valid, unexpired token. False without a usable secret. */
export function hasValidSession(token: string | undefined): boolean {
  const secret = sessionSecret();
  return token !== undefined && secret !== null && isSessionTokenValid(token, secret, new Date());
}
