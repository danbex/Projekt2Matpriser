"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StoredOffer } from "@/core/service";
import { getCoreService } from "@/server/core";
import {
  formValuesFrom,
  parseWatchlistForm,
  splitWords,
  type WatchlistFormErrors,
  type WatchlistFormValues,
} from "@/ui/watchlist-form";

export type SaveState = { errors: WatchlistFormErrors };

/** Adds a watchlist item, or edits one when the form has an `id`. */
export async function saveWatchlistItem(_previous: SaveState, data: FormData): Promise<SaveState> {
  const values = formValuesFrom(data);
  const parsed = parseWatchlistForm(values);
  if (!parsed.ok) return { errors: parsed.errors };

  const service = getCoreService();
  const id = Number(data.get("id"));
  if (id) service.updateWatchlistItem(id, parsed.input);
  else service.addWatchlistItem(parsed.input);

  revalidatePath("/");
  revalidatePath("/bevakningar");
  redirect("/bevakningar");
}

export async function deleteWatchlistItem(data: FormData): Promise<void> {
  const id = Number(data.get("id"));
  if (id) getCoreService().deleteWatchlistItem(id);
  revalidatePath("/");
  revalidatePath("/bevakningar");
}

/** This week's offers matching the form as typed so far, cheapest first. */
export async function previewWatchlistMatches(values: WatchlistFormValues): Promise<StoredOffer[]> {
  const searchWords = splitWords(values.searchWords);
  if (searchWords.length === 0) return [];
  return getCoreService().previewMatches({
    searchWords,
    excludeWords: splitWords(values.excludeWords),
    brand: values.brand.trim() || null,
    unit: values.unit,
  });
}
