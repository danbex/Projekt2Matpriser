import { Suspense } from "react";
import { connection } from "next/server";
import { getCoreService } from "@/server/core";
import { formatDay, formatKronor, formatMoment, formatUnitPrice } from "@/ui/format";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Matpriser</h1>
      <Suspense fallback={<p className="mt-4 text-zinc-500">Laddar erbjudanden…</p>}>
        <WeekOffers />
      </Suspense>
    </main>
  );
}

async function WeekOffers() {
  // The database driver is synchronous: wait for a request before reading.
  await connection();
  const { week, store, offers, lastFetchedAt } = getCoreService().getWeekOffers();

  return (
    <>
      <p className="mt-1 text-zinc-600">
        Vecka {week.week}, {formatDay(week.start)}–{formatDay(week.end)} · {store.name}
      </p>
      <p className="text-sm text-zinc-500">
        Senast hämtad: {lastFetchedAt ? formatMoment(lastFetchedAt) : "aldrig denna vecka"}
      </p>

      {offers.length === 0 ? (
        <p className="mt-6 rounded-lg bg-amber-50 p-4 text-amber-900">
          Inga erbjudanden har hämtats för vecka {week.week} ännu. Kör <code>npm run fetch</code>.
        </p>
      ) : (
        <>
          <h2 className="mt-6 text-lg font-semibold">Veckans erbjudanden ({offers.length})</h2>
          <ul className="mt-2 divide-y divide-zinc-200">
            {offers.map((offer) => (
              <li key={offer.id} className="flex items-center gap-3 py-2">
                {offer.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- external Lidl images
                  <img src={offer.imageUrl} alt="" className="h-12 w-12 shrink-0 object-contain" loading="lazy" />
                ) : (
                  <div className="h-12 w-12 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {offer.title}
                    {offer.memberOnly && <span title="Lidl Plus"> ⭐</span>}
                  </p>
                  <p className="text-sm text-zinc-500">
                    {offer.multiBuyText ?? formatKronor(offer.price)}
                    {offer.packaging && ` · ${offer.packaging}`}
                    {offer.regularPrice !== null && (
                      <span className="line-through"> {formatKronor(offer.regularPrice)}</span>
                    )}
                    {` · t.o.m. ${formatDay(offer.validUntil)}`}
                  </p>
                </div>
                <p className="shrink-0 text-right font-semibold">{formatUnitPrice(offer.unitPrice, offer.unit)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
