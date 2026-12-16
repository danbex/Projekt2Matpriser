import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { requireLogin } from "@/server/auth";
import { getCoreService } from "@/server/core";
import { formatUnitPrice } from "@/ui/format";
import { EMPTY_FORM, formValuesOf } from "@/ui/watchlist-form";
import { deleteWatchlistItem } from "./actions";
import { WatchlistForm } from "./watchlist-form";

export const metadata: Metadata = { title: "Bevakningar · Matpriser" };

export default function WatchlistPage({ searchParams }: PageProps<"/bevakningar">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-4">
      <h1 className="text-2xl font-semibold">Bevakningar</h1>
      <Suspense fallback={<p className="mt-4 text-zinc-500">Laddar bevakningar…</p>}>
        <Watchlist searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Watchlist({ searchParams }: Pick<PageProps<"/bevakningar">, "searchParams">) {
  // The database driver is synchronous: wait for a request before reading.
  await connection();
  await requireLogin();
  const { redigera } = await searchParams;
  const items = getCoreService().listWatchlist();
  const editing = items.find((i) => String(i.id) === redigera);

  return (
    <>
      {items.length === 0 ? (
        <p className="mt-4 text-zinc-600">Du har inga bevakningar ännu. Lägg till din första nedan.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-300 text-zinc-600">
              <tr>
                <th className="py-2 pr-3 font-medium">Namn</th>
                <th className="hidden py-2 pr-3 font-medium sm:table-cell">Sökord</th>
                <th className="hidden py-2 pr-3 font-medium sm:table-cell">Uteslut</th>
                <th className="hidden py-2 pr-3 font-medium sm:table-cell">Varumärke</th>
                <th className="py-2 pr-3 text-right font-medium">Målpris</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {items.map((item) => (
                <tr key={item.id} className={item.id === editing?.id ? "bg-amber-50" : undefined}>
                  <td className="py-2 pr-3">
                    <span className="font-medium">{item.name}</span>
                    <span className="block text-xs text-zinc-500 sm:hidden">
                      {[item.searchWords.join(", "), item.brand].filter(Boolean).join(" · ")}
                      {item.excludeWords.length > 0 && ` · utan ${item.excludeWords.join(", ")}`}
                    </span>
                  </td>
                  <td className="hidden py-2 pr-3 sm:table-cell">{item.searchWords.join(", ")}</td>
                  <td className="hidden py-2 pr-3 text-zinc-500 sm:table-cell">{item.excludeWords.join(", ") || "–"}</td>
                  <td className="hidden py-2 pr-3 text-zinc-500 sm:table-cell">{item.brand ?? "–"}</td>
                  <td className="py-2 pr-3 text-right whitespace-nowrap">
                    {formatUnitPrice(item.targetPrice, item.unit)}
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">
                    <Link href={`/bevakningar?redigera=${item.id}`} className="underline">
                      Ändra
                    </Link>
                    <form action={deleteWatchlistItem} className="ml-3 inline">
                      <input type="hidden" name="id" value={item.id} />
                      <button type="submit" className="text-red-700 underline">
                        Ta bort
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <WatchlistForm
        key={editing?.id ?? "new"}
        id={editing?.id}
        initial={editing ? formValuesOf(editing) : EMPTY_FORM}
      />
    </>
  );
}
