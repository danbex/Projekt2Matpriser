# 2. Chain adapters, Lidl first

Status: accepted (2026-12-16)

## Decision

Each chain is read by an adapter with one interface, `fetchOffers(store, week) → Offer[]`, which normalizes the chain's data into the shared Offer shape (see GLOSSARY.md). v1 ships **only the Lidl adapter**.

Lidl source: `https://www.lidl.se/q/api/search?offset=0&fetchsize=100&locale=sv_SE&assortment=SE&version=v2.0.0`. This is not an official API. Send `Accept: */*`, page through with `offset`, and keep food offers only. Offers are national. The configured store is Lidl Sundsvall Kolvägen (`SE00158`).

All fetched offers are stored, matched or not, so price history builds up from the first week.

## Future chains (researched, not built)

| Chain | Store (Sundsvall) | ID | Source / notes |
|---|---|---|---|
| ICA Maxi | Maxi ICA Stormarknad Sundsvall | 1003423 (unverified) | JSON embedded in `ica.se/erbjudanden/{slug}-{id}/`. Bot protection returned HTTP 403, so it may need Playwright. |
| Willys | Willys Sundsvall Birsta | 2214 | `willys.se/search/campaigns/offline?q={id}&type=PERSONAL_GENERAL`. robots.txt asks for a 10 s crawl delay. |
| Coop | Stora Coop Sundsvall | 232000 | `external.api.coop.se/dke/offers/{id}` with a public key read from coop.se. Owner sign-off needed before use. No regular price in the data. |

Reference implementation: github.com/Armandur/fyndkartan.
