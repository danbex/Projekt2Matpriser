# 3. Watchlist with target unit price

Status: accepted (2026-12-16)

## Decision

- The user only sees offers that match their **watchlist**. Matching is by keywords, with no AI in v1. A watchlist item has search words, exclude words, an optional brand, a target price and a unit (`kg`, `l` or `st`).
- **Good price** 🔥 = unit price ≤ target. Other matches are shown as "over target".
- **Unit price** is computed after applying multi-buy ("2 för 30 kr") and Lidl Plus prices. The owner is a Lidl Plus member, so Lidl Plus prices count and are marked ⭐.
- Later: once history exists, "lowest in X weeks" and price-trend views. An optional LLM for fuzzier matching may come after that.

## Fetching and auth

- v1: fetching is a command-line script, `npm run fetch`, run by hand. It prints a summary to the terminal. A scheduled job and a server come later.
- Web UI: a single user with one password from `.env` and a session cookie. No sign-up.

## Main page layout (Swedish UI)

1. **Bra pris 🔥**: cards with image, name, unit price, target and % below target.
2. **På erbjudande, men över målpris**: a compact list.
3. **Inte på erbjudande denna vecka**: watchlist items with no match.

The **Bevakningar** page is a table of watchlist items with add, edit and delete. When adding an item, it shows a live preview of this week's matching offers.
