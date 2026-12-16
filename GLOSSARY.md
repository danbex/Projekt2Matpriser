# Glossary

Domain terms for Matpriser. Code and docs are in English; the UI is in Swedish (Swedish UI label in parentheses).

| Term | Meaning |
|---|---|
| **Chain** | A grocery chain, e.g. Lidl, ICA, Willys, Coop. v1 supports Lidl only. |
| **Store** | A physical store of a chain, identified by the chain's own store ID (e.g. Lidl `SE00158`, Sundsvall Kolvägen). Lidl offers are national, so the store is informational. |
| **Offer** (Erbjudande) | One product at a campaign price, valid for a period. Normalized from a chain's raw data into one shared shape. Every offer is stored, matched or not. |
| **Offer week** | The validity period of a weekly offer batch, normally Monday–Sunday (ISO week). |
| **Adapter** | Per-chain module that fetches raw offers and normalizes them into Offers: `fetchOffers(store, week) → Offer[]`. Adding a chain = adding an adapter. |
| **Unit price** (Jämförpris) | Price normalized to a **unit**: kr/kg, kr/l or kr/st. Computed after applying multi-buy and Lidl Plus prices. |
| **Unit** | `kg`, `l` or `st` (piece). Each watchlist item uses one unit; it matches only offers with the same unit. |
| **Multi-buy** | Offers like "2 för 30 kr". Converted to a per-item price before computing unit price. Original text is kept for display. |
| **Lidl Plus price** | Member-only price. The user is a member, so it counts as a real price, marked ⭐. |
| **Watchlist item** (Bevakning) | A product the user follows: name, search words, exclude words, optional brand, **target price** and unit. |
| **Target price** (Målpris) | The unit price at or below which an offer is a good deal for a watchlist item. |
| **Match** | An offer whose title contains a search word, none of the exclude words, matches the brand if given, and has the same unit. |
| **Good price** (Bra pris 🔥) | A match with unit price ≤ target price. |
| **Over target** | A match with unit price > target price. |
| **Weekly report** (Veckans rapport) | The watchlist grouped for the current offer week: Good price, Over target, and Not on offer (no match this week). Each matched item lists its matches cheapest first. |
| **Fetch** | Running `npm run fetch`: pull this week's offers from every configured store, store them, and print a summary of matches. |
| **Amount** | Money stored as integer öre (2990 = 29,90 kr). |
