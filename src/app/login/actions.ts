"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { configuredPassword, LOGIN_PATH, SESSION_COOKIE, sessionSecret } from "@/auth/config";
import { createSessionToken, isPasswordCorrect, SESSION_MAX_AGE_SECONDS } from "@/auth/session-token";

export type LoginState = { error: string | null };

export async function logIn(_previous: LoginState, data: FormData): Promise<LoginState> {
  const expected = configuredPassword();
  const secret = sessionSecret();
  if (expected === "" || secret === null) {
    return {
      error:
        "Inloggningen är inte inställd. Ange MATPRISER_PASSWORD och MATPRISER_SESSION_SECRET " +
        "(minst 32 tecken) i .env och starta om. Se .env.example.",
    };
  }
  if (!isPasswordCorrect(String(data.get("password") ?? ""), expected)) {
    return { error: "Fel lösenord. Försök igen." };
  }

  // Secure only over HTTPS, so logging in still works over plain http on the home network.
  const isHttps = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(SESSION_COOKIE, createSessionToken(secret, new Date()), {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  redirect("/");
}

export async function logOut(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect(LOGIN_PATH);
}
