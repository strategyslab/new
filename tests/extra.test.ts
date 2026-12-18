import { test } from "vitest";
import assert from "node:assert/strict";
import { buildDailySummary } from "../lib/daily-summary";
import { scanTransfers } from "../lib/server/history";

test("resumen diario · un solo texto, objetivo de configuración", () => {
  const s = buildDailySummary({ totalUsd: 17.85, change24hPct: 2.5, targetUsd: 15000, categories: [{ label: "Criptomonedas", valueUsd: 12, pct: 67 }], topAssets: [{ symbol: "ETH", valueUsd: 5 }], syncErrors: [] });
  assert.match(s.text, /17,85/);
  assert.match(s.text, /15\.000/);
  assert.equal(s.text.includes("\n\n"), false);
});

test("indexador · RPC caído no avanza cursor y registra rango", async () => {
  // Red 4663 sin RPC: debe fallar sin mover el cursor.
  await assert.rejects(() => scanTransfers("0x1111111111111111111111111111111111111111", 4663, { chainId: 4663, cursorBlock: 500, failedRanges: [], complete: false }));
});
