"use client";

import { useActionState } from "react";
import { logIn, type LoginState } from "./actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(logIn, { error: null });

  return (
    <form action={formAction} className="mt-6 grid gap-3">
      <label className="block text-sm">
        <span className="font-medium">Lösenord</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={state.error !== null}
          aria-describedby={state.error ? "login-error" : undefined}
          className="mt-1 w-full rounded border border-zinc-300 px-3 py-2 text-base"
        />
      </label>
      {state.error && (
        <p id="login-error" role="alert" className="rounded bg-red-50 p-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-zinc-900 px-4 py-2.5 font-medium text-white disabled:opacity-50"
      >
        {pending ? "Loggar in…" : "Logga in"}
      </button>
    </form>
  );
}
