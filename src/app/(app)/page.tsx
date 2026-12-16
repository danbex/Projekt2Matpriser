import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import type { ReportEntry, StoredOffer, WatchlistItem } from "@/core/service";
import { requireLogin } from "@/server/auth";
import { getCoreService } from "@/server/core";
import {
  formatKronor,
  formatLastDay,
  formatMoment,
  formatTargetDiff,
  formatUnitPrice,
  formatWeekHeading,
} from "@/ui/format";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-4">
      <Suspense fallback={<p className="mt-4 text-zinc-500">Laddar veckans rapport…</p>}>
        <WeeklyReport />
      </Suspense>
    </main>
  );
}

async function WeeklyReport() {
  // The database driver is synchronous: wait for a request before reading.
  await connection();
  await requireLogin();
  const { week, store, lastFetchedAt, goodPrice, overTarget, notOnOffer } = getCoreService().getWeeklyReport();
  const hasItems = goodPrice.length + overTarget.length + notOnOffer.length > 0;

  return (
    <>
      <header>
        <h1 className="text-2xl font-semibold">{formatWeekHeading(week)}</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          {store.name} · senast hämtad {lastFetchedAt ? formatMoment(lastFetchedAt) : "aldrig denna vecka"}
        </p>
      </header>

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
          <section className="mt-6">
            <h2 className="text-lg font-semibold">Bra pris 🔥</h2>
            {goodPrice.length === 0 ? (
              <p className="mt-1 text-zinc-600">Inga av dina varor är under målpris denna vecka.</p>
            ) : (
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {goodPrice.map((entry) => (
                  <GoodPriceCard key={entry.item.id} entry={entry} />
                ))}
              </div>
            )}
          </section>

          {overTarget.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">På erbjudande, men över målpris</h2>
              <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200">
                {overTarget.map((entry) => (
                  <OverTargetRow key={entry.item.id} entry={entry} />
                ))}
              </ul>
            </section>
          )}

          {notOnOffer.length > 0 && (
            <section className="mt-8">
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
  return (
    <article className="rounded-lg border border-green-200 bg-green-50 p-3">
      <div className="flex gap-3">
        <OfferImage offer={best} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-green-800 uppercase">{item.name}</p>
          <p className="font-semibold leading-snug">
            {best.title}
            <LidlPlusMark offer={best} />
          </p>
          <p className="mt-1 text-xl font-bold text-green-800">{formatUnitPrice(best.unitPrice, best.unit)}</p>
          <TargetLine item={item} offer={best} className="text-sm text-zinc-700" />
          <p className="mt-1 text-sm text-zinc-600">
            {best.multiBuyText ?? formatKronor(best.price)}
            {best.packaging && ` · ${best.packaging}`}
          </p>
          <p className="text-sm text-zinc-500">{formatLastDay(best.validUntil)}</p>
        </div>
      </div>
      <MoreMatches offers={others} />
    </article>
  );
}

function OverTargetRow({ entry: { item, offers } }: { entry: ReportEntry }) {
  const [best, ...others] = offers;
  return (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{item.name}</span>
        <span className="shrink-0 font-semibold">{formatUnitPrice(best.unitPrice, best.unit)}</span>
      </div>
      <div className="text-sm text-zinc-500 sm:flex sm:items-baseline sm:justify-between sm:gap-3">
        <span className="block min-w-0 sm:truncate">
          {best.title}
          <LidlPlusMark offer={best} />
        </span>
        <TargetLine item={item} offer={best} className="block shrink-0" />
      </div>
      <MoreMatches offers={others} />
    </li>
  );
}

/** "målpris 60 kr/kg · 25 % under målpris" */
function TargetLine({ item, offer, className }: { item: WatchlistItem; offer: StoredOffer; className: string }) {
  return (
    <span className={`block ${className}`}>
      målpris {formatUnitPrice(item.targetPrice, item.unit)} · {formatTargetDiff(offer.unitPrice, item.targetPrice)}
    </span>
  );
}

/** The other matches of an item, cheapest first, folded away to keep the page compact. */
function MoreMatches({ offers }: { offers: StoredOffer[] }) {
  if (offers.length === 0) return null;
  return (
    <details className="mt-1 text-sm">
      <summary className="cursor-pointer py-1 text-zinc-600">
        {offers.length} {offers.length === 1 ? "träff" : "träffar"} till
      </summary>
      <OfferList offers={offers} />
    </details>
  );
}

/** Matching offers, cheapest first. */
function OfferList({ offers }: { offers: StoredOffer[] }) {
  return (
    <ul className="mt-1 text-zinc-600">
      {offers.map((offer) => (
        <li key={offer.id} className="flex justify-between gap-3 py-0.5">
          <span className="min-w-0 truncate">
            {offer.title}
            <LidlPlusMark offer={offer} />
            {" · "}
            {offer.multiBuyText ?? formatKronor(offer.price)}
          </span>
          <span className="shrink-0 font-medium">{formatUnitPrice(offer.unitPrice, offer.unit)}</span>
        </li>
      ))}
    </ul>
  );
}

function LidlPlusMark({ offer }: { offer: StoredOffer }) {
  return offer.memberOnly ? (
    <span title="Lidl Plus-pris" aria-label="Lidl Plus-pris">
      {" "}
      ⭐
    </span>
  ) : null;
}

function OfferImage({ offer }: { offer: StoredOffer }) {
  return offer.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- external Lidl images
    <img
      src={offer.imageUrl}
      alt=""
      className="h-20 w-20 shrink-0 rounded bg-white object-contain"
      loading="lazy"
    />
  ) : (
    <div className="h-20 w-20 shrink-0 rounded bg-white" />
  );
}
