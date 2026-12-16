import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Logga in · Matpriser" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="text-2xl font-semibold">Matpriser</h1>
      <p className="mt-1 text-zinc-600">Logga in för att se veckans erbjudanden.</p>
      <LoginForm />
    </main>
  );
}
