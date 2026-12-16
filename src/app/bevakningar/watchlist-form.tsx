"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import type { StoredOffer } from "@/core/service";
import { parseSwedishAmount } from "@/domain/unit-price";
import { formatKronor, formatUnitPrice } from "@/ui/format";
import { UNITS, type WatchlistFormValues } from "@/ui/watchlist-form";
import { previewWatchlistMatches, saveWatchlistItem, type SaveState } from "./actions";

const PREVIEW_DELAY_MS = 250;

type Props = {
  /** The item being edited, or undefined when adding. */
  id?: number;
  initial: WatchlistFormValues;
};

export function WatchlistForm({ id, initial }: Props) {
  const [state, formAction, pending] = useActionState<SaveState, FormData>(saveWatchlistItem, { errors: {} });
  const [values, setValues] = useState(initial);
  const [preview, setPreview] = useState<StoredOffer[] | null>(null);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      const offers = await previewWatchlistMatches(values);
      if (current) setPreview(offers);
    }, PREVIEW_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [values]);

  const set = (key: keyof WatchlistFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));
  const { errors } = state;
  const target = parseSwedishAmount(values.targetPrice) ?? -1;

  return (
    <section className="mt-6 rounded-lg border border-zinc-200 p-4">
      <h2 className="text-lg font-semibold">{id ? "Ändra bevakning" : "Lägg till bevakning"}</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {id && <input type="hidden" name="id" value={id} />}
        <Field label="Namn" error={errors.name}>
          <input name="name" value={values.name} onChange={set("name")} required className={INPUT} />
        </Field>
        <Field label="Sökord (kommaseparerade)" error={errors.searchWords}>
          <input
            name="searchWords"
            value={values.searchWords}
            onChange={set("searchWords")}
            placeholder="smör, bregott"
            required
            className={INPUT}
          />
        </Field>
        <Field label="Uteslut ord (kommaseparerade)" error={errors.excludeWords}>
          <input
            name="excludeWords"
            value={values.excludeWords}
            onChange={set("excludeWords")}
            placeholder="laktosfri"
            className={INPUT}
          />
        </Field>
        <Field label="Varumärke (valfritt)" error={errors.brand}>
          <input name="brand" value={values.brand} onChange={set("brand")} placeholder="VALIO" className={INPUT} />
        </Field>
        <Field label="Enhet" error={errors.unit}>
          <select name="unit" value={values.unit} onChange={set("unit")} className={INPUT}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </Field>
        <Field label={`Målpris (kr/${values.unit})`} error={errors.targetPrice}>
          <input
            name="targetPrice"
            value={values.targetPrice}
            onChange={set("targetPrice")}
            inputMode="decimal"
            placeholder="59,80"
            required
            className={INPUT}
          />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            {id ? "Spara" : "Lägg till"}
          </button>
          {id && (
            <Link href="/bevakningar" className="text-zinc-600 underline">
              Avbryt
            </Link>
          )}
        </div>
      </form>

      <h3 className="mt-5 font-semibold">Veckans träffar</h3>
      {preview === null ? (
        <p className="text-sm text-zinc-500">Söker…</p>
      ) : preview.length === 0 ? (
        <p className="text-sm text-zinc-500">
          {values.searchWords.trim() ? "Inga erbjudanden matchar denna vecka." : "Skriv sökord för att se träffar."}
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-zinc-200 text-sm">
          {preview.map((offer) => (
            <li key={offer.id} className="flex items-center justify-between gap-3 py-1.5">
              <span className="min-w-0 truncate">
                {offer.title}
                {offer.memberOnly && <span title="Lidl Plus"> ⭐</span>}
                <span className="text-zinc-500"> · {offer.multiBuyText ?? formatKronor(offer.price)}</span>
              </span>
              <span
                className={`shrink-0 font-semibold ${offer.unitPrice <= target ? "text-green-700" : ""}`}
              >
                {formatUnitPrice(offer.unitPrice, offer.unit)}
                {offer.unitPrice <= target && " 🔥"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const INPUT = "w-full rounded border border-zinc-300 px-2 py-1.5";

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <div className="mt-1">{children}</div>
      {error && <span className="mt-1 block text-red-700">{error}</span>}
    </label>
  );
}
