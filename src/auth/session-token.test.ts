import { describe, expect, it } from "vitest";
import { createSessionToken, isPasswordCorrect, isSessionTokenValid, SESSION_MAX_AGE_SECONDS } from "./session-token";

const SECRET = "test-secret-that-is-long-enough";
const NOW = new Date("2026-12-16T10:00:00Z");

describe("session token", () => {
  it("is valid right after it is issued", () => {
    const token = createSessionToken(SECRET, NOW);
    expect(isSessionTokenValid(token, SECRET, NOW)).toBe(true);
  });

  it("is rejected when signed with another secret", () => {
    const token = createSessionToken("some-other-secret", NOW);
    expect(isSessionTokenValid(token, SECRET, NOW)).toBe(false);
  });

  it("is rejected when its expiry has been changed", () => {
    const [, signature] = createSessionToken(SECRET, NOW).split(".");
    expect(isSessionTokenValid(`9999999999.${signature}`, SECRET, NOW)).toBe(false);
  });

  it("stays valid for months, then expires", () => {
    const token = createSessionToken(SECRET, NOW);
    const days = (n: number) => new Date(NOW.getTime() + n * 24 * 60 * 60 * 1000);
    expect(SESSION_MAX_AGE_SECONDS).toBeGreaterThanOrEqual(90 * 24 * 60 * 60);
    expect(isSessionTokenValid(token, SECRET, days(89))).toBe(true);
    expect(isSessionTokenValid(token, SECRET, new Date(NOW.getTime() + SESSION_MAX_AGE_SECONDS * 1000 + 1000))).toBe(
      false,
    );
  });

  it.each(["","garbage", ".", "123.", ".abc", "1.2.3"])("is rejected when malformed: %j", (token) => {
    expect(isSessionTokenValid(token, SECRET, NOW)).toBe(false);
  });
});

describe("password check", () => {
  it("accepts the exact password", () => {
    expect(isPasswordCorrect("hemligt lösen", "hemligt lösen")).toBe(true);
  });

  it.each(["", "hemligt", "Hemligt lösen", "hemligt lösen "])("rejects %j", (given) => {
    expect(isPasswordCorrect(given, "hemligt lösen")).toBe(false);
  });

  it("rejects everything when no password is configured", () => {
    expect(isPasswordCorrect("", "")).toBe(false);
  });
});
