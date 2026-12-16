import type { Offer, Store } from "../domain/offer";
import type { OfferWeek } from "../domain/week";

/** The subset of `fetch` an adapter needs. Injected so tests can serve saved responses. */
export type HttpFetcher = (url: string, init?: { headers?: Record<string, string> }) => Promise<Response>;

export type AdapterResult = {
  offers: Offer[];
  /** Offers that could not be parsed and were skipped. */
  skipped: number;
};

/** Per-chain module: fetches raw offers and normalizes them into Offers (ADR 0002). */
export interface ChainAdapter {
  readonly chain: string;
  fetchOffers(store: Store, week: OfferWeek): Promise<AdapterResult>;
}

/** A failure the owner must act on. The message is Swedish and shown as-is. */
export class AdapterError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AdapterError";
  }
}
