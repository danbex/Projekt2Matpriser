import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import type { ReportEntry, StoredOffer } from "@/core/service";
import { getCoreService } from "@/server/core";
import { formatDay, formatKronor, formatMoment, formatUnitPrice } from "@/ui/format";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Matpriser</h1>
      <Suspense fallback={<p className="mt-4 text-zinc-500">Laddar veckans rapport…</p>}>
        <WeeklyReport />
      </Suspense>
    </main>
  );
}

async function WeeklyReport() {
  // The database driver is synchronous: wait for a request before reading.
  await connection();
  const { week, store, lastFetchedAt, goodPrice, overTarget, notOnOffer } = getCoreService().getWeeklyReport();
  const hasItems = goodPrice.length + overTarget.length + notOnOffer.length > 0;

  return (
    <>
      <p className="mt-1 text-zinc-600">
        Vecka {week.week}, {formatDay(week.start)}–{formatDay(week.end)} · {store.name}
      </p>
      <p className="text-sm text-zinc-500">
        Senast hämtad: {lastFetchedAt ? formatMoment(lastFetchedAt) : "aldrig denna vecka"}
      </p>

      {!lastFetchedAt && (
        <p className="mt-6 rounded-lg bg-amber-50 p-4 text-amber-900">
          Inga erbjudanden har hämtats för vecka {week.week} ännu. Kör <code>npm run fetch</code>.
        </p>
      )}

      {!lastFetchedAt ? null : !hasItems ? (
        <p className="mt-6 rounded-lg bg-zinc-50 p-4 text-zinc-700">
          Du har inga bevakningar ännu.{" "}
          <Link href="/bevakningar" className="underline">
            Lägg till varor du vill bevaka
          </Link>
          .
        </p>
      ) : (
        <>
          {goodPrice.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Bra pris 🔥</h2>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {goodPrice.map((entry) => (
                  <GoodPriceCard key={entry.item.id} entry={entry} />
                ))}
              </div>
            </section>
          )}

          {overTarget.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">På erbjudande, men över målpris</h2>
              <ul className="mt-2 divide-y divide-zinc-200">
                {overTarget.map(({ item, offers }) => (
                  <li key={item.id} className="py-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{item.name}</span>
                      <span className="text-sm text-zinc-500">
                        målpris {formatUnitPrice(item.targetPrice, item.unit)}
                      </span>
                    </div>
                    <OfferList offers={offers} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {notOnOffer.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Inte på erbjudande denna vecka</h2>
              <p className="mt-1 text-zinc-600">{notOnOffer.map((item) => item.name).join(", ")}</p>
            </section>
          )}
        </>
      )}
    </>
  );
}

function GoodPriceCard({ entry: { item, offers } }: { entry: ReportEntry }) {
  const [best, ...others] = offers;
  const below = Math.round(((item.targetPrice - best.unitPrice) / item.targetPrice) * 100);
  return (
    <article className="rounded-lg border border-green-200 bg-green-50 p-3">
      <div className="flex gap-3">
        <OfferImage offer={best} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{item.name}</p>
          <p className="truncate text-sm text-zinc-600">
            {best.title}
            {best.memberOnly && <span title="Lidl Plus"> ⭐</span>}
          </p>
          <p className="mt-1 text-lg font-semibold text-green-800">{formatUnitPrice(best.unitPrice, best.unit)}</p>
          <p className="text-sm text-zinc-600">
            målpris {formatUnitPrice(item.targetPrice, item.unit)}
            {below > 0 && ` · ${below} % under`}
          </p>
        </div>
      </div>
      {others.length > 0 && <OfferList offers={others} />}
    </article>
  );
}

/** Matching offers, cheapest first. */
function OfferList({ offers }: { offers: StoredOffer[] }) {
  return (
    <ul className="mt-1 text-sm text-zinc-600">
      {offers.map((offer) => (
        <li key={offer.id} className="flex justify-between gap-3">
          <span className="min-w-0 truncate">
            {offer.title}
            {offer.memberOnly && <span title="Lidl Plus"> ⭐</span>}
            {" · "}
            {offer.multiBuyText ?? formatKronor(offer.price)}
            {offer.packaging && ` · ${offer.packaging}`}
          </span>
          <span className="shrink-0 font-medium">{formatUnitPrice(offer.unitPrice, offer.unit)}</span>
        </li>
      ))}
    </ul>
  );
}

function OfferImage({ offer }: { offer: StoredOffer }) {
  return offer.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- external Lidl images
    <img src={offer.imageUrl} alt="" className="h-16 w-16 shrink-0 object-contain" loading="lazy" />
  ) : (
    <div className="h-16 w-16 shrink-0" />
  );
}
