export type Unit = "kg" | "l" | "st";

/** A physical store of a chain (see GLOSSARY.md). */
export type Store = {
  chain: string;
  chainStoreId: string;
  name: string;
  address: string;
};

/** One product at a campaign price, normalized from a chain's raw data. Amounts are öre. */
export type Offer = {
  chain: string;
  chainProductId: string;
  title: string;
  brand: string | null;
  imageUrl: string | null;
  category: string | null;
  /** Price per item, after multi-buy and Lidl Plus. */
  price: number;
  regularPrice: number | null;
  /** Lidl Plus price: member-only. */
  memberOnly: boolean;
  /** Original multi-buy text, e.g. "2 för 30 kr". */
  multiBuyText: string | null;
  multiBuyQuantity: number | null;
  packaging: string | null;
  unit: Unit;
  unitPrice: number;
  /** First valid day, YYYY-MM-DD (Swedish time). */
  validFrom: string;
  /** Last valid day, YYYY-MM-DD (Swedish time). */
  validUntil: string;
};
