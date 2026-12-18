// Tests del núcleo de Wallet (sin red): los 7 casos de aceptación reales
// del Panel de Reserva Estratégica + clasificación 2026-12-18 + hitos.
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  aggregateAssets, aggregateSyncStatus, classifyAsset, dedupeDefiPositions,
  distributionByCategory, gainLoss, goalState, keccak256Hex, mergeDefiRefresh,
  milestoneState, paginateMovements, patrimonioCents, processCostEvents,
  selector, shouldSaveSnapshot, validatePublicAddress, DEFAULT_MILESTONES,
} from "../lib/core";

// --- Caso 1: Aave v4 sin recibo ERC-20 -------------------------------------
// La posición se lee del spoke y su pata conserva el contrato del
// subyacente: se consolida en la tarjeta del activo sin duplicar el
// saldo suelto (que ya no está en la wallet).
test("caso 1 · Aave v4: ANTc en el spoke suma una sola vez en Acciones", () => {
  const classification = classifyAsset({
    chainId: 8453,
    contract: "0xb20000000000000000000016e38fd364d271ba28",
    symbol: "ANTc", name: "Anthropic", priceUsd: 132,
  });
  assert.equal(classification.category, "acciones");
  const groups = aggregateAssets([
    { symbol: "ANTc", name: "Anthropic", category: "acciones", issuer: classification.issuer, amount: 0.004, valueCents: 53, inDefi: true, chainName: "Base", protocol: "Aave v4" },
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].valueCents, 53);
  assert.equal(groups[0].defiCents, 53);
  assert.equal(groups[0].walletCents, 0);
});

// --- Caso 2: vault con subyacente nativo (shMON / 0xeeee…) ------------------
test("caso 2 · shMON clasifica en Cripto y no se fusiona con MON", () => {
  const c = classifyAsset({
    chainId: 143,
    contract: "0x1b68626dca36c7fe922fd2d55e4f631d962de19c",
    symbol: "shMON", name: "ShMonad", priceUsd: 0.012,
  });
  assert.equal(c.category, "cripto");
  const groups = aggregateAssets([
    { symbol: "MON", name: "Monad", category: "cripto", amount: 100, valueCents: 74, inDefi: false },
    { symbol: "shMON", name: "ShMonad", category: "cripto", issuer: c.issuer, amount: 10, valueCents: 12, inDefi: true },
  ]);
  assert.equal(groups.length, 2);
});

// --- Caso 3: Pendle YT apartado ---------------------------------------------
test("caso 3 · Pendle YT-shMON es tarjeta propia, nunca MON ni shMON", () => {
  const c = classifyAsset({
    chainId: 143,
    contract: "0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13",
    symbol: "YT-shMON-18MAR2027", name: "YT ShMonad 18MAR2027", priceUsd: 0.0002,
  });
  assert.equal(c.category, "cripto");
  assert.equal(c.issuer, "Pendle");
  const groups = aggregateAssets([
    { symbol: "shMON", name: "ShMonad", category: "cripto", issuer: "Fastlane · ShMonad", amount: 10, valueCents: 12, inDefi: true },
    { symbol: "YT-shMON-18MAR2027", name: "Pendle YT shMON", category: "cripto", issuer: "Pendle", amount: 5779.96, valueCents: 141, inDefi: true },
  ]);
  assert.equal(groups.length, 2);
});

// --- Caso 4: LP sin duplicados ----------------------------------------------
test("caso 4 · 3 LP Uniswap v4 siguen siendo 3 tras dos actualizaciones", () => {
  const lp = (nftId: number) => ({
    protocol: "Uniswap v4", chainId: 143, nftId, source: "uniswap",
    tokens: [{ symbol: "MON" }, { symbol: "USDC" }], valueCents: 28,
  });
  const first = dedupeDefiPositions([lp(688018), lp(688019), lp(688020)]);
  assert.equal(first.length, 3);
  // Segunda actualización: la fuente sana trae los mismos 3; la foto
  // anterior no añade copias aunque se mezcle.
  const merged = mergeDefiRefresh({
    fresh: [lp(688018), lp(688019), lp(688020)],
    carried: first,
    failedSources: new Set(["uniswap"]),
  });
  assert.equal(merged.positions.length, 3);
  // Si la fuente falla y no trae nada, se conserva su última foto.
  const carriedOnly = mergeDefiRefresh({ fresh: [], carried: first, failedSources: new Set(["uniswap"]) });
  assert.equal(carriedOnly.positions.length, 3);
  assert.equal(carriedOnly.partial, true);
});

// --- Caso 5: sincronización parcial honesta ---------------------------------
test("caso 5 · sync parcial: sin snapshot y sin poner a cero", () => {
  const sync = aggregateSyncStatus([
    { label: "LI.FI", status: "ok" },
    { label: "Sonic", status: "error" },
  ]);
  assert.equal(sync.status, "partial");
  assert.equal(shouldSaveSnapshot(sync), false);
  assert.equal(shouldSaveSnapshot({ status: "live", errors: [] }), true);
  assert.equal(shouldSaveSnapshot({ status: "live", errors: ["Morpho"] }), false);
  assert.equal(patrimonioCents(389, 1271), 1660);
});

// --- Caso 6: clasificación por contrato, no por símbolo ---------------------
test("caso 6 · clones a revisión; mismo símbolo, distinto emisor, tarjetas distintas", () => {
  // Clon de WLD en otro contrato: revisión aunque la API lo marque verificado.
  const clone = classifyAsset({
    chainId: 480, contract: "0x000000000000000000000000000000000000dead",
    symbol: "WLD", name: "Worldcoin", priceUsd: 0.22, verified: true, tags: ["rwa"],
  });
  assert.equal(clone.category, "no-clasificado");
  // WLD oficial en World Chain: Cripto.
  assert.equal(classifyAsset({
    chainId: 480, contract: "0x2cfc85d8e48f8eab294be644d9e25c3030863003",
    symbol: "WLD", name: "Worldcoin", priceUsd: 0.22,
  }).category, "cripto");
  // wARS oficial: Stablecoins. Clon wARS: revisión.
  assert.equal(classifyAsset({
    chainId: 480, contract: "0x0dc4f92879b7670e5f4e4e6e3c801d229129d90d",
    symbol: "wARS", name: "Peso Argentino", priceUsd: 0.0006,
  }).category, "stablecoins");
  assert.equal(classifyAsset({
    chainId: 8453, contract: "0x000000000000000000000000000000000000beef",
    symbol: "wARS", name: "Peso Argentino", priceUsd: 0.0006, verified: true,
  }).category, "no-clasificado");
  // AAPLc oficial en Base: Acciones. AAPLc en otra red/contrato: revisión.
  assert.equal(classifyAsset({
    chainId: 8453, contract: "0xb200000000000000000000c2e324d24d7eecd1fb",
    symbol: "AAPLc", name: "Apple Inc.", priceUsd: 320,
  }).category, "acciones");
  assert.equal(classifyAsset({
    chainId: 143, contract: "0xb200000000000000000000c2e324d24d7eecd1fb",
    symbol: "AAPLc", name: "Apple Inc.", priceUsd: 320, verified: true,
  }).category, "no-clasificado");
  // ANTx (xStocks) y ANTc (Coinbase): tarjetas distintas.
  const groups = aggregateAssets([
    { symbol: "ANTx", name: "Anthropic xStock", category: "acciones", issuer: "xStocks · Backed Assets (JE) Limited", amount: 0.0005, valueCents: 7, inDefi: false },
    { symbol: "ANTc", name: "Anthropic", category: "acciones", issuer: "Coinbase Tokenized Equities", amount: 0.004, valueCents: 53, inDefi: true },
  ]);
  assert.equal(groups.length, 2);
  // XAUt0 en Monad: Metales. Clon XAUt: revisión, nunca Cripto.
  assert.equal(classifyAsset({
    chainId: 143, contract: "0x01bff41798a0bcf287b996046ca68b395dbc1071",
    symbol: "XAUt0", name: "XAUt0", priceUsd: 4300,
  }).category, "metales");
  assert.equal(classifyAsset({
    chainId: 8453, contract: "0x0000000000000000000000000000000000001234",
    symbol: "XAUt", name: "Tether Gold", priceUsd: 4300, verified: true,
  }).category, "no-clasificado");
});

// --- Caso 7: coste desde el depósito -----------------------------------------
test("caso 7 · coste con media ponderada; desconocido nunca inventado", () => {
  const cost = processCostEvents([
    { type: "deposit", qty: 2, priceUsd: 100, atMs: 1 },
    { type: "deposit", qty: 2, priceUsd: 200, atMs: 2 },
    { type: "defi-in", qty: 4, atMs: 3 },       // entra en DeFi: coste intacto
    { type: "transfer-own", qty: 1, atMs: 4 },  // wallet propia: no es compra
  ]);
  assert.equal(cost.qty, 4);
  assert.equal(cost.costUsd, 600);
  assert.equal(cost.avgCostUsd, 150);
  assert.equal(cost.costKnown, true);
  const gl = gainLoss({ valueUsd: 800, cost });
  assert.equal(gl.known, true);
  assert.equal(gl.gainUsd, 200);
  assert.ok(Math.abs((gl.gainPct ?? 0) - 100 / 3) < 1e-9);

  const unknown = processCostEvents([{ type: "deposit", qty: 1, priceUsd: null, atMs: 1 }]);
  assert.equal(unknown.costKnown, false);
  assert.equal(unknown.costUsd, null);
  assert.equal(gainLoss({ valueUsd: 500, cost: unknown }).known, false);
});

// --- Hitos y objetivo (incluye 25 $ y 750 $) ----------------------------------
test("hitos · la escalera incluye 25 y 750 y el progreso es real", () => {
  assert.ok(DEFAULT_MILESTONES.includes(25));
  assert.ok(DEFAULT_MILESTONES.includes(750));
  const ms = milestoneState(17.85, DEFAULT_MILESTONES, {});
  assert.equal(ms.next!.amount, 25);
  assert.equal(Math.round(ms.progressToNextPct * 10) / 10, 71.4);
  assert.equal(Math.round(ms.next!.missingUsd * 100) / 100, 7.15);
  const goal = goalState(17.85, 15000);
  assert.equal(Math.round(goal!.pctRemaining * 1000) / 1000, 99.881);
});

// --- Distribución ordenada por valor ------------------------------------------
test("distribución · categorías ordenadas de más a menos valor", () => {
  const groups = aggregateAssets([
    { symbol: "USDC", name: "USD Coin", category: "stablecoins", amount: 10, valueCents: 1000, inDefi: false },
    { symbol: "ETH", name: "Ethereum", category: "cripto", amount: 1, valueCents: 5000, inDefi: false },
    { symbol: "XAUt0", name: "Tether Gold", category: "metales", issuer: "Tether", amount: 0.001, valueCents: 430, inDefi: false },
  ]);
  const dist = distributionByCategory(groups);
  assert.deepEqual(dist.map((d) => d.category), ["cripto", "stablecoins", "metales"]);
});

// --- Seguridad: solo direcciones públicas --------------------------------------
test("seguridad · clave privada y frase semilla se rechazan", () => {
  assert.equal(validatePublicAddress("0x" + "ab".repeat(32)).ok, false);
  assert.equal(validatePublicAddress("legal winner thank year wave sausage worth useful legal winner thank yellow").ok, false);
  assert.equal((validatePublicAddress("0x1111111111111111111111111111111111111111") as { kind: string }).kind, "evm");
  assert.equal((validatePublicAddress("So11111111111111111111111111111111111111112") as { kind: string }).kind, "solana");
});

// --- Paginación de historial sin huecos ----------------------------------------
test("historial · cursor compuesto fecha+id sin duplicados ni omisiones", () => {
  const movements = Array.from({ length: 120 }, (_, i) => ({
    id: i + 1, occurredAtMs: 1000 - Math.floor(i / 3), // empates de fecha a propósito
  }));
  const seen = [];
  let cursor = null;
  do {
    const page = paginateMovements(movements, { cursor, limit: 50 });
    seen.push(...page.page.map((m) => m.id));
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(seen.length, 120);
  assert.equal(new Set(seen).size, 120);
});

// --- keccak / selectores ---------------------------------------------------------
test("keccak · vectores conocidos de Ethereum", () => {
  assert.equal(keccak256Hex([]), "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
  assert.equal(selector("balanceOf(address)"), "0x70a08231");
  assert.equal(selector("getReserveCount()").length, 10);
});
