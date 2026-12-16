/**
 * The owner's session cookie value: an expiry time signed with HMAC-SHA256.
 * There is a single user, so the token carries nothing but its expiry.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Long-lived: the owner logs in once per phone and stays logged in. */
export const SESSION_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** A token valid from `now` for SESSION_MAX_AGE_SECONDS. */
export function createSessionToken(secret: string, now: Date): string {
  const expiresAt = String(Math.floor(now.getTime() / 1000) + SESSION_MAX_AGE_SECONDS);
  return `${expiresAt}.${sign(expiresAt, secret)}`;
}

/** True when the token was signed with the secret and has not expired at `now`. */
export function isSessionTokenValid(token: string, secret: string, now: Date): boolean {
  const match = /^(\d+)\.([\w-]+)$/.exec(token);
  if (!match) return false;
  const [, expiresAt, signature] = match;
  if (!constantTimeEquals(signature, sign(expiresAt, secret))) return false;
  return Number(expiresAt) * 1000 > now.getTime();
}

/** Constant-time text comparison. */
function constantTimeEquals(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * True when `given` is exactly the configured password. Compares fixed-length
 * digests, so the time taken reveals neither the content nor the length.
 * An empty configured password never matches.
 */
export function isPasswordCorrect(given: string, expected: string): boolean {
  if (expected === "") return false;
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(given), digest(expected));
}
