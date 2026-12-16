/**
 * Saves real Lidl search API responses as test fixtures.
 *
 * Run when Lidl changes its site: `npx tsx scripts/save-lidl-fixtures.ts`.
 * Then update the Lidl adapter until the tests pass (see docs/adr/0002).
 *
 * Bulky fields the adapter never reads (per-region prices, search scores,
 * facets, image variants) are removed to keep fixtures small. Everything
 * else is saved exactly as Lidl sent it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LIDL_HEADERS, lidlSearchUrl } from "../src/adapters/lidl";

const OUT_DIR = join(__dirname, "..", "src", "adapters", "__fixtures__", "lidl");

const DROP_TOP = ["facets", "sorts", "sort", "breadcrumbs", "details", "teasers", "advisors", "xPayload"];
const DROP_ITEM_DATA = [
  "regionsPrices",
  "regionsV2",
  "regions",
  "imageList",
  "imageList_V1",
  "imageList_V2",
  "cutoutimageV2",
  "zones",
  "disclaimers",
];

type Json = Record<string, unknown>;

function slim(page: Json): Json {
  for (const key of DROP_TOP) delete page[key];
  for (const item of (page.items as Json[]) ?? []) {
    delete item.xPayload;
    delete item.tracking;
    const data = (item.gridbox as Json | undefined)?.data as Json | undefined;
    if (data) {
      for (const key of DROP_ITEM_DATA) delete data[key];
      const keyfacts = data.keyfacts as Json | undefined;
      if (keyfacts) delete keyfacts.description;
    }
  }
  return page;
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  let offset = 0;
  let page = 0;
  for (;;) {
    const res = await fetch(lidlSearchUrl(offset), { headers: LIDL_HEADERS });
    if (!res.ok) throw new Error(`HTTP ${res.status} at offset ${offset}`);
    const body = (await res.json()) as Json;
    const items = (body.items as unknown[]) ?? [];
    const file = join(OUT_DIR, `page-${String(page).padStart(2, "0")}.json`);
    writeFileSync(file, JSON.stringify(slim(body), null, 1) + "\n");
    console.log(`${file}: ${items.length} items`);
    offset += items.length;
    page += 1;
    if (items.length === 0 || offset >= (body.numFound as number)) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
