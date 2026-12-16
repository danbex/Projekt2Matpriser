import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Matpriser",
  description: "Veckans erbjudanden och dina bevakningar",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sv" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <nav className="mx-auto flex w-full max-w-3xl gap-4 px-4 pt-4 text-sm text-zinc-600">
          <Link href="/" className="hover:underline">
            Veckans rapport
          </Link>
          <Link href="/bevakningar" className="hover:underline">
            Bevakningar
          </Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
