import type { Store } from "./domain/offer";

/** The configured store (Lidl offers are national, so the store is informational). */
export const CONFIGURED_STORE: Store = {
  chain: "lidl",
  chainStoreId: "SE00158",
  name: "Lidl Sundsvall Kolvägen",
  address: "Kolvägen 14A, Sundsvall",
};
