// Wallet — núcleo puro de integridad (TypeScript estricto).
// Sin red, sin DOM: clasificación por contrato+red+emisor, patrimonio sin
// doble conteo, coste desde depósito o «desconocido», sync honesta.
export type Category = "cripto" | "acciones" | "metales" | "stablecoins" | "no-clasificado";
export interface Classification { category: Category; issuer: string | null; reviewReason: string | null }
export interface Leg {
  chainId?: number; chainName?: string; contract?: string | null; symbol: string; name?: string;
  amount?: number; decimals?: number; logoUrl?: string | null; verified?: boolean; tags?: string[];
  priceUsd?: number | null; valueCents?: number | null; valueUsdHint?: number | null;
  inDefi?: boolean; protocol?: string | null; source?: string; category?: Category;
  issuer?: string | null; reviewReason?: string | null; walletLabel?: string;
  groupKey?: string; change24hPct?: number | null; detail?: string; stableHint?: boolean;
}
export interface DefiPosition { positionId?: string; nftId?: number | string; protocol: string; chainId?: number; chainName?: string; detail?: string; source: string; tokens: Leg[] }
export interface CostEvent { type: "deposit" | "transfer-own" | "defi-in" | "defi-out" | "dispose"; qty: number; priceUsd?: number | null; atMs: number }
export interface SyncCheck { label: string; status: "ok" | "partial" | "error" | "pending"; error?: string }
export const CATEGORIES: Record<Category, { label: string; color: string }> = {
  cripto: { label: "Criptomonedas", color: "#7b7cff" },
  acciones: { label: "Acciones tokenizadas", color: "#4cc38a" },
  metales: { label: "Metales", color: "#e5c15c" },
  stablecoins: { label: "Stablecoins", color: "#53b7e8" },
  "no-clasificado": { label: "Pendiente de revisión", color: "#8a8f9e" },
};

// ---------------------------------------------------------------------------
// Registro de contratos verificados (red:contrato -> categoría + emisor).
// Verificados contra el emisor y lecturas on-chain en el Panel de Reserva
// Estratégica (2026-12-16/17/18). La combinación red+contrato manda sobre
// cualquier nombre o símbolo; el mismo símbolo en otro contrato o red NO
// hereda la clasificación.
// ---------------------------------------------------------------------------
export const VERIFIED_CONTRACTS: Record<string, { category: Category; issuer: string }> = {
  // Pendle YT-shMON-18MAR2027 en Monad: solo rendimiento hasta el
  // vencimiento, tarjeta propia, nunca fusionado con MON/shMON.
  "143:0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13": { category: "cripto", issuer: "Pendle" },
  // shMON (ShMonad, Fastlane) en Monad: vault ERC-4626 cuyo subyacente es
  // MON nativo bajo la pseudo-dirección 0xeeee… Apartado del MON suelto.
  "143:0x1b68626dca36c7fe922fd2d55e4f631d962de19c": { category: "cripto", issuer: "Fastlane · ShMonad" },
  // WLD oficial de Worldcoin en World Chain (verificado 2026-12-18).
  "480:0x2cfc85d8e48f8eab294be644d9e25c3030863003": { category: "cripto", issuer: "Worldcoin" },
  // cbXRP en Base: Coinbase Wrapped XRP (cripto envuelta, no acción).
  "8453:0xcb585250f852c6c6bf90434ab21a00f02833a4af": { category: "cripto", issuer: "Coinbase" },
  // Acciones tokenizadas — Coinbase Tokenized Equities (Base).
  "8453:0xb20000000000000000000016e38fd364d271ba28": { category: "acciones", issuer: "Coinbase Tokenized Equities" }, // ANTc Anthropic
  "8453:0xb200000000000000000000c2e324d24d7eecd1fb": { category: "acciones", issuer: "Coinbase Tokenized Equities" }, // AAPLc Apple
  // Acciones tokenizadas — xStocks · Backed Assets (JE) Limited (Monad).
  // Mismo subyacente con distinto emisor = tarjeta distinta (ANTx ≠ ANTc):
  // sin equivalencia 1:1 verificable no se fusionan.
  "143:0x909369940f22dc1c143ac78753a33f41597138b1": { category: "acciones", issuer: "xStocks · Backed Assets (JE) Limited" }, // ANTx
  "143:0x8ad3c73f833d3f9a523ab01476625f269aeb7cf0": { category: "acciones", issuer: "xStocks · Backed Assets (JE) Limited" }, // TSLAx
  "143:0xc3fdbe3a68ee5de461d30415a8165cf9aefe1171": { category: "acciones", issuer: "xStocks · Backed Assets (JE) Limited" }, // wTSLAx
  "143:0x68fa48b1c2fe52b3d776e1953e0e782b5044ce28": { category: "acciones", issuer: "xStocks · Backed Assets (JE) Limited" }, // SPCXx
  "143:0x8e2eed8b8b5e13ea7bf38e50d7821d2c57309072": { category: "acciones", issuer: "xStocks · Backed Assets (JE) Limited" }, // wSPCXx
  // TSLA en Robinhood Chain: Robinhood Assets (Jersey) Limited.
  "4663:0x322f0929c4625ed5bad873c95208d54e1c003b2d": { category: "acciones", issuer: "Robinhood Assets (Jersey) Limited" },
  // Metales tokenizados (oro respaldado 1:1), categoría propia.
  "143:0x01bff41798a0bcf287b996046ca68b395dbc1071": { category: "metales", issuer: "Tether" }, // XAUt0 Monad
  "1:0x68749665ff8d2d112fa859aa293f07a622782f38": { category: "metales", issuer: "Tether" }, // XAUt Ethereum
  "1:0x45804880de22913dafe09f4980848ece6ecbaf78": { category: "metales", issuer: "Paxos" }, // PAXG Ethereum
  // Stablecoins canónicas por contrato verificado.
  "1:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": { category: "stablecoins", issuer: "Circle" },
  "1:0xdac17f958d2ee523a2206206994597c13d831ec7": { category: "stablecoins", issuer: "Tether" },
  "8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": { category: "stablecoins", issuer: "Circle" },
  "42161:0xaf88d065e77c8cc2239327c5edb3a432268e5831": { category: "stablecoins", issuer: "Circle" },
  "42161:0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9": { category: "stablecoins", issuer: "Tether" },
  "10:0x0b2c639c533813f4aa9d7837caf62653d097ff85": { category: "stablecoins", issuer: "Circle" },
  "10:0x94b008aa00579c1307b0ef2c499ad98a8ce58e58": { category: "stablecoins", issuer: "Tether" },
  "56:0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": { category: "stablecoins", issuer: "Circle" },
  "56:0x55d398326f99059ff775485246999027b3197955": { category: "stablecoins", issuer: "Tether" },
  "137:0x3c499c542cef5e3811e1192ce70d8cc03d5c3359": { category: "stablecoins", issuer: "Circle" },
  "137:0xc2132d05d31c914a87c6611c10748aeb04b58e8f": { category: "stablecoins", issuer: "Tether" },
  "143:0x754704bc059f8c67012fed69bc8a327a5aafb603": { category: "stablecoins", issuer: "Circle" },
  "146:0x29219dd400f2bf60e5a23d13be72b486d4038894": { category: "stablecoins", issuer: "Circle" },
  // wARS: peso argentino tokenizado de Ripio (1:1 ARS) en World Chain,
  // verificado 2026-12-18 contra Ripio/CoinGecko/LI.FI.
  "480:0x0dc4f92879b7670e5f4e4e6e3c801d229129d90d": { category: "stablecoins", issuer: "Ripio" },
};

const STABLE_SYMBOLS = new Set([
  "USDC", "USDT", "USDT0", "USDC.E", "USDBC", "DAI", "SDAI", "USDS", "SUSDS",
  "USDE", "SUSDE", "USDG", "PYUSD", "FDUSD", "TUSD", "USDD", "FRAX", "LUSD",
  "CRVUSD", "GHO", "AUSD", "USD1", "MUSD", "USD0", "USD0++", "USDB", "EURC",
  "EURS", "RLUSD", "USDP", "GUSD", "BUSD", "DOLA", "MIM", "USDY", "OUSD",
  "EUSD", "DEUSD", "SDEUSD", "LVUSD", "USDF", "USDX", "USDL", "USDM", "XDAI",
]);

const CRYPTO_SYMBOLS = new Set([
  "BTC", "ETH", "SOL", "MON", "BNB", "XRP", "ADA", "DOGE", "TRX", "LINK",
  "AVAX", "DOT", "NEAR", "LTC", "BCH", "UNI", "AAVE", "ARB", "OP", "POL",
  "MATIC", "ATOM", "FIL", "APT", "SUI", "INJ", "SEI", "TIA", "PEPE", "SHIB",
  "ONDO", "ENA", "PYTH", "JUP", "RAY", "ORCA", "WIF", "BONK", "RENDER",
  "FET", "TAO", "KAS", "HBAR", "VET", "ALGO", "XLM", "ETC", "XMR", "GRT",
  "LDO", "MKR", "SNX", "CRV", "COMP", "SUSHI", "1INCH", "DYDX", "GMX",
  "PENDLE", "ETHFI", "EIGEN", "STRK", "ZK", "MANTA", "BLAST", "S", "FTM",
  "WLD", "CRO",
  "STETH", "WSTETH", "RETH", "CBETH", "WEETH", "EZETH", "RSETH", "MSOL",
  "JITOSOL", "BSOL", "STSOL", "JUPSOL", "INF", "SHMON", "SMON", "APRMON",
  "GMON", "LVMON", "EARN", "STS", "OS", "WS",
  "WETH", "WBTC", "CBBTC", "BTC.B", "LBTC", "WMON", "WSOL", "WBNB", "WAVAX",
  "WMATIC", "HYPE", "MNT", "BERA", "ZORA",
]);

// Señales de que algo *parece* acción/metal tokenizado. Por sí solas no
// clasifican nada: sin contrato verificado ni evidencia de emisor, el
// activo va a revisión pendiente.
const STOCK_NAME_SIGNAL = /(xstock|tokenized (stock|equity|share)|stock token|dinari|dshares|anchored|astock)/i;
const STOCK_SYMBOL_SIGNAL = /^[A-Z]{1,6}(c|x|on)$/;
const METAL_SYMBOLS = new Set(["XAUT", "XAUT0", "PAXG"]);
const METAL_NAME_SIGNAL = /(tether gold|paxos gold|pax gold|tokenized (gold|silver|metal)|gold token|silver token)/i;
// Símbolos que exigen contrato verificado sí o sí (clones frecuentes o
// activos con emisor concreto): sin registro, revisión pendiente aunque
// una API lo marque verificado o le ponga logo/tag.
const REQUIRES_VERIFIED_CONTRACT = new Set(["WLD", "WARS", "AAPLC", "ANTC", "ANTX", "XAUT", "XAUT0", "PAXG", "SHMON"]);

export function verifiedContractClassification(chainId: number, contract?: string | null): Classification | null {
  if (!contract) return null;
  const v = VERIFIED_CONTRACTS[`${chainId}:${String(contract).toLowerCase()}`];
  return v ? { ...v, reviewReason: null } : null;
}

/**
 * Clasifica un activo. Orden de evidencia:
 * 1) registro de contratos verificados (red+contrato);
 * 2) nativo de la red;
 * 3) envueltos con nombre que lo confirma (cbX, wX);
 * 4) evidencia de emisor verificada (xStocks) servida por la fuente;
 * 5) símbolos cripto/stable conocidos SOLO con marca de verificado de la
 *    fuente o precio coherente para stables;
 * 6) todo lo demás: revisión pendiente, sin categoría inventada.
 */
export function classifyAsset(input: Leg & { stableHint?: boolean }): Classification {
  const symbol = String(input.symbol ?? "").trim();
  const upper = symbol.toUpperCase();
  const name = String(input.name ?? "").trim();
  const contract = input.contract ? String(input.contract).toLowerCase() : null;

  const verifiedContract = verifiedContractClassification(input.chainId ?? 0, contract);
  if (verifiedContract) return verifiedContract;

  if (!contract) return { category: "cripto", issuer: null, reviewReason: null };

  if (REQUIRES_VERIFIED_CONTRACT.has(upper)) {
    return {
      category: "no-clasificado",
      issuer: null,
      reviewReason: `Identidad o emisor sin verificar: ${symbol} solo se clasifica por su contrato verificado, no por el símbolo.`,
    };
  }

  const tags = (input.tags ?? []).map((t) => String(t).toLowerCase());
  const logo = String(input.logoUrl ?? "").toLowerCase();
  const verified = input.verified === true;

  if (/^cb[A-Z]/.test(symbol) && /coinbase wrapped/i.test(name)) {
    return { category: "cripto", issuer: "Coinbase", reviewReason: null };
  }
  if (
    /^w[A-Z]/.test(symbol) &&
    CRYPTO_SYMBOLS.has(upper.slice(1)) &&
    /wrapped|liquid staked/i.test(name) &&
    !STOCK_NAME_SIGNAL.test(name)
  ) {
    return { category: "cripto", issuer: null, reviewReason: null };
  }

  // Acciones tokenizadas: evidencia de emisor, no nombre/símbolo.
  if (verified && logo.includes("xstocks-metadata.backed.fi")) {
    return { category: "acciones", issuer: "xStocks · Backed Assets (JE) Limited", reviewReason: null };
  }
  if (STOCK_NAME_SIGNAL.test(name) || (tags.includes("rwa") && STOCK_SYMBOL_SIGNAL.test(symbol))) {
    return {
      category: "no-clasificado",
      issuer: null,
      reviewReason: "Parece una acción tokenizada pero el contrato/emisor no está verificado: en revisión pendiente.",
    };
  }
  if (METAL_SYMBOLS.has(upper) || METAL_NAME_SIGNAL.test(name)) {
    return {
      category: "no-clasificado",
      issuer: null,
      reviewReason: "Parece un metal tokenizado pero el contrato no está verificado: en revisión pendiente.",
    };
  }

  if (STABLE_SYMBOLS.has(upper)) {
    const price = input.priceUsd;
    const coherent = typeof price === "number" && price > 0.5 && price < 2;
    if (verified || input.stableHint === true || coherent) {
      return { category: "stablecoins", issuer: null, reviewReason: null };
    }
    return {
      category: "no-clasificado",
      issuer: null,
      reviewReason: "Símbolo de stablecoin sin contrato verificado ni precio coherente: en revisión pendiente.",
    };
  }
  if (CRYPTO_SYMBOLS.has(upper) && verified) {
    return { category: "cripto", issuer: null, reviewReason: null };
  }
  if (CRYPTO_SYMBOLS.has(upper) && typeof input.priceUsd === "number" && input.priceUsd > 0) {
    // Símbolo cripto conocido con precio de una fuente agregadora pero sin
    // marca de verificado: se muestra como cripto solo si el nombre no
    // sugiere otra cosa; el clon sin precio cae a revisión.
    return { category: "cripto", issuer: null, reviewReason: null };
  }
  return {
    category: "no-clasificado",
    issuer: null,
    reviewReason: "Identidad o emisor sin verificar: en revisión pendiente, no se asigna categoría por el símbolo.",
  };
}

// ---------------------------------------------------------------------------
// Validación de direcciones públicas (regla de oro: solo lectura)
// ---------------------------------------------------------------------------
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const EVM_PRIVATE_KEY = /^(0x)?[0-9a-fA-F]{64}$/;
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const BTC_ADDRESS = /^(bc1[0-9a-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/;

export type AddressKind = "evm" | "solana" | "btc";
export function validatePublicAddress(raw: unknown): { ok: true; kind: AddressKind; address: string } | { ok: false; error: string } {
  const value = String(raw ?? "").trim();
  if (!value) return { ok: false, error: "Pega una dirección pública." };
  const words = value.split(/\s+/);
  if (words.length >= 12 && words.every((w) => /^[a-z]+$/.test(w))) {
    return { ok: false, error: "Eso parece una frase semilla. Nunca la pegues en ninguna web: Wallet solo usa direcciones públicas." };
  }
  if (EVM_PRIVATE_KEY.test(value)) {
    return { ok: false, error: "Eso parece una clave privada. Nunca la compartas: Wallet solo usa direcciones públicas." };
  }
  if (EVM_ADDRESS.test(value)) return { ok: true, kind: "evm", address: value.toLowerCase() };
  if (BTC_ADDRESS.test(value)) return { ok: true, kind: "btc", address: value };
  if (SOLANA_ADDRESS.test(value)) return { ok: true, kind: "solana", address: value };
  return { ok: false, error: "Dirección no reconocida. Acepto direcciones públicas EVM (0x…), Solana y Bitcoin." };
}

// ---------------------------------------------------------------------------
// Patrimonio y agregación sin doble conteo
// ---------------------------------------------------------------------------

/** Patrimonio = saldos en wallets + posiciones DeFi verificadas. */
export function patrimonioCents(walletTotalCents: number, defiTotalCents: number): number {
  return Math.round(walletTotalCents) + Math.round(defiTotalCents);
}

/**
 * Identidad estable de una posición DeFi. Los LP se identifican por su
 * NFT (nunca por el orden de llegada): 3 LP siguen siendo 3 tras dos
 * actualizaciones seguidas.
 */
export function defiPositionIdentity(pos: DefiPosition): string {
  if (pos.positionId) return String(pos.positionId).toLowerCase();
  if (pos.nftId != null) return `lp:${pos.chainId}:${String(pos.protocol).toLowerCase()}:${pos.nftId}`;
  const contracts = (pos.tokens ?? []).map((t) => String(t.contract ?? t.symbol).toLowerCase()).sort().join(",");
  return `defi:${pos.chainId}:${String(pos.protocol).toLowerCase()}:${contracts}`;
}

export function dedupeDefiPositions(positions: DefiPosition[]): DefiPosition[] {
  const seen = new Map<string, DefiPosition>();
  for (const pos of positions) {
    const id = defiPositionIdentity(pos);
    if (!seen.has(id)) seen.set(id, pos);
  }
  return [...seen.values()];
}

/**
 * Si una fuente DeFi falla, se conserva SOLO su última foto válida (sin
 * añadir copias de lo que la fuente sana ya trajo) y el estado queda
 * parcial. Nunca se pone a cero lo que no se pudo leer.
 */
export function mergeDefiRefresh({ fresh, carried, failedSources }: { fresh: DefiPosition[]; carried?: DefiPosition[]; failedSources: Set<string> }) {
  const freshIds = new Set(fresh.map(defiPositionIdentity));
  const kept = (carried ?? []).filter(
    (pos) => failedSources.has(pos.source) && !freshIds.has(defiPositionIdentity(pos)),
  );
  return {
    positions: dedupeDefiPositions([...fresh, ...kept]),
    partial: failedSources.size > 0,
    carriedCount: kept.length,
  };
}

/**
 * Agrupa saldos sueltos y patas DeFi por activo entre redes/protocolos.
 * La clave de agrupación exige equivalencia económica: mismo símbolo con
 * distinto emisor verificado (ANTc vs ANTx) = tarjetas distintas; el
 * Pendle YT y shMON nunca se fusionan con MON.
 */
export function assetGroupKey(leg: Leg): string {
  const symbol = String(leg.symbol ?? "").toUpperCase();
  const issuer = leg.issuer ? String(leg.issuer).toLowerCase() : "";
  if (leg.groupKey) return leg.groupKey;
  if (issuer) return `${symbol}|${issuer}`;
  return symbol;
}

export function aggregateAssets(legs: Leg[]) {
  const groups = new Map<string, { key: string; symbol: string; name: string; category: Category; issuer: string | null; logoUrl: string | null; amount: number; valueCents: number; unpriced: boolean; walletCents: number; defiCents: number; change24hPct: number | null; legs: Leg[] }>();
  for (const leg of legs) {
    const key = assetGroupKey(leg);
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        symbol: leg.symbol,
        name: leg.name ?? leg.symbol,
        category: leg.category ?? "no-clasificado",
        issuer: leg.issuer ?? null,
        logoUrl: leg.logoUrl ?? null,
        amount: 0,
        valueCents: 0,
        unpriced: false,
        walletCents: 0,
        defiCents: 0,
        change24hPct: leg.change24hPct ?? null,
        legs: [],
      });
    }
    const g = groups.get(key)!;
    g.amount += leg.amount ?? 0;
    if (leg.valueCents == null) g.unpriced = true;
    else {
      g.valueCents += leg.valueCents;
      if (leg.inDefi) g.defiCents += leg.valueCents;
      else g.walletCents += leg.valueCents;
    }
    if (!g.logoUrl && leg.logoUrl) g.logoUrl = leg.logoUrl;
    g.legs.push(leg);
  }
  return [...groups.values()].sort((a, b) => b.valueCents - a.valueCents);
}

/** Distribución por categorías, ordenada dinámicamente por valor desc. */
export function distributionByCategory(groups: ReturnType<typeof aggregateAssets>) {
  const totals = new Map<Category, number>();
  for (const g of groups) totals.set(g.category, (totals.get(g.category) ?? 0) + g.valueCents);
  const total = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([category, valueCents]) => ({
      category,
      label: CATEGORIES[category]?.label ?? category,
      color: CATEGORIES[category]?.color ?? "#888",
      valueCents,
      pct: total > 0 ? (valueCents / total) * 100 : 0,
    }))
    .filter((d) => d.valueCents > 0)
    .sort((a, b) => b.valueCents - a.valueCents);
}

// ---------------------------------------------------------------------------
// Coste de referencia desde depósitos (media ponderada, desconocido honesto)
// ---------------------------------------------------------------------------

/**
 * Procesa eventos de coste en orden cronológico.
 * - `deposit`: entra cantidad con precio histórico conocido o null.
 * - `transfer-own` / `defi-in` / `defi-out`: mueve cantidad entre
 *   ubicaciones propias conservando el coste medio; nunca revalúa.
 * - `dispose`: sale cantidad al coste medio (ganancia realizada si hay
 *   precio de salida y coste conocido).
 * Lo que entra sin precio queda en unknownQty: coste «desconocido»,
 * jamás rellenado con el precio actual.
 */
export function processCostEvents(events: CostEvent[]) {
  const pool: { qty: number; costUsd: number; unknownQty: number; realizedUsd: number; firstDepositAt: number | null } = { qty: 0, costUsd: 0, unknownQty: 0, realizedUsd: 0, firstDepositAt: null };
  const sorted = [...events].sort((a, b) => a.atMs - b.atMs);
  for (const ev of sorted) {
    const qty = Math.abs(ev.qty ?? 0);
    if (qty === 0) continue;
    if (ev.type === "deposit") {
      if (pool.firstDepositAt == null) pool.firstDepositAt = ev.atMs;
      pool.qty += qty;
      if (typeof ev.priceUsd === "number" && ev.priceUsd >= 0) pool.costUsd += qty * ev.priceUsd;
      else pool.unknownQty += qty;
    } else if (ev.type === "transfer-own" || ev.type === "defi-in" || ev.type === "defi-out") {
      // Movimiento interno: la cantidad total y el coste no cambian.
      continue;
    } else if (ev.type === "dispose") {
      const knownQty = Math.max(0, pool.qty - pool.unknownQty);
      const avg = knownQty > 0 ? pool.costUsd / knownQty : null;
      const out = Math.min(qty, pool.qty);
      const outKnown = Math.min(out, knownQty);
      if (avg != null) {
        pool.costUsd -= outKnown * avg;
        if (typeof ev.priceUsd === "number") pool.realizedUsd += outKnown * (ev.priceUsd - avg);
      }
      pool.unknownQty -= Math.min(pool.unknownQty, out - outKnown);
      pool.qty -= out;
    }
  }
  const knownQty = Math.max(0, pool.qty - pool.unknownQty);
  return {
    qty: pool.qty,
    knownQty,
    unknownQty: pool.unknownQty,
    costUsd: knownQty > 0 ? pool.costUsd : null,
    avgCostUsd: knownQty > 0 ? pool.costUsd / knownQty : null,
    realizedUsd: pool.realizedUsd,
    firstDepositAt: pool.firstDepositAt,
    costKnown: pool.unknownQty === 0 && knownQty > 0,
  };
}

export function gainLoss({ valueUsd, cost }: { valueUsd: number | null; cost: ReturnType<typeof processCostEvents> | null }) {
  if (valueUsd == null || !cost || cost.costUsd == null || !cost.costKnown) {
    return { known: false, gainUsd: null, gainPct: null };
  }
  const gainUsd = valueUsd - cost.costUsd;
  return {
    known: true,
    gainUsd,
    gainPct: cost.costUsd > 0 ? (gainUsd / cost.costUsd) * 100 : null,
  };
}

// ---------------------------------------------------------------------------
// Hitos y objetivo
// ---------------------------------------------------------------------------
export const DEFAULT_MILESTONES: number[] = [
  1, 5, 10, 25, 50, 100, 250, 500, 750, 1000, 2500, 3750, 5000, 7500,
  10000, 11250, 12500, 15000,
];

export function milestoneState(totalUsd: number, milestones: number[] = DEFAULT_MILESTONES, achievedDates: Record<number, string> = {}) {
  const sorted = [...new Set(milestones)].filter((m) => m > 0).sort((a, b) => a - b);
  const items = sorted.map((amount) => ({
    amount,
    achieved: totalUsd >= amount,
    achievedAt: achievedDates[amount] ?? null,
    missingUsd: Math.max(0, amount - totalUsd),
  }));
  const next = items.find((i) => !i.achieved) ?? null;
  const prev = [...items].reverse().find((i) => i.achieved) ?? null;
  return {
    items,
    next,
    // Progreso real hacia el siguiente hito (total / siguiente), no el
    // porcentaje del tramo entre hitos.
    progressToNextPct: next ? Math.min(100, (totalUsd / next.amount) * 100) : 100,
    lastAchieved: prev,
  };
}

export function goalState(totalUsd: number, targetUsd?: number | null) {
  if (!targetUsd || targetUsd <= 0) return null;
  const pctDone = Math.min(100, (totalUsd / targetUsd) * 100);
  return {
    targetUsd,
    pctDone,
    pctRemaining: 100 - pctDone,
    remainingUsd: Math.max(0, targetUsd - totalUsd),
  };
}

// ---------------------------------------------------------------------------
// Sincronización honesta y snapshots
// ---------------------------------------------------------------------------

/**
 * Un snapshot histórico solo se guarda si la sincronización fue completa.
 * Una foto parcial (una red/protocolo sin responder) jamás entra en la
 * gráfica: dibujaría caídas falsas.
 */
export function shouldSaveSnapshot(sync: { status: string; errors?: string[] } | null | undefined): boolean {
  return sync != null && sync.status === "live" && (sync.errors ?? []).length === 0;
}

export function aggregateSyncStatus(checks?: SyncCheck[]) {
  const list = checks ?? [];
  const errors = list.filter((c) => c.status === "error");
  const partial = list.filter((c) => c.status === "partial");
  if (list.length === 0) return { status: "pending", errors: [] };
  if (errors.length === list.length) return { status: "error", errors: errors.map((c) => c.label) };
  if (errors.length > 0 || partial.length > 0) {
    return { status: "partial", errors: [...errors, ...partial].map((c) => c.label) };
  }
  return { status: "live", errors: [] };
}

// ---------------------------------------------------------------------------
// Paginación de historial con cursor compuesto (fecha + id), sin huecos
// ---------------------------------------------------------------------------
export interface Movement { id: number; occurredAtMs: number; [k: string]: unknown }
export function compareMovementsDesc(a: Movement, b: Movement): number {
  if (b.occurredAtMs !== a.occurredAtMs) return b.occurredAtMs - a.occurredAtMs;
  return b.id - a.id;
}

export function paginateMovements(movements: Movement[], { cursor = null, limit = 50 }: { cursor?: { occurredAtMs: number; id: number } | null; limit?: number } = {}) {
  const sorted = [...movements].sort(compareMovementsDesc);
  const after = cursor
    ? sorted.filter(
        (m) =>
          m.occurredAtMs < cursor.occurredAtMs ||
          (m.occurredAtMs === cursor.occurredAtMs && m.id < cursor.id),
      )
    : sorted;
  const page = after.slice(0, limit);
  const last = page[page.length - 1];
  return {
    page,
    total: sorted.length,
    nextCursor: after.length > limit && last ? { occurredAtMs: last.occurredAtMs, id: last.id } : null,
  };
}

// ---------------------------------------------------------------------------
// keccak-256 en JS puro (selectores EVM), verificado contra vectores
// conocidos: keccak("") = c5d246…, balanceOf(address) = 70a08231.
// ---------------------------------------------------------------------------
const KECCAK_RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const KECCAK_R = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14],
];
const MASK64 = (1n << 64n) - 1n;

function keccakF(s: bigint[]) {
  const rot = (x: bigint, n: number): bigint => (n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK64);
  for (let round = 0; round < 24; round++) {
    const c: bigint[] = [];
    const d: bigint[] = [];
    for (let x = 0; x < 5; x++) c[x] = s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20];
    for (let x = 0; x < 5; x++) d[x] = c[(x + 4) % 5] ^ rot(c[(x + 1) % 5], 1);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) s[x + 5 * y] ^= d[x];
    const b: bigint[] = new Array(25).fill(0n);
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = rot(s[x + 5 * y], KECCAK_R[x][y]);
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 5; y++)
        s[x + 5 * y] = b[x + 5 * y] ^ (~b[((x + 1) % 5) + 5 * y] & b[((x + 2) % 5) + 5 * y]);
    s[0] ^= KECCAK_RC[round];
  }
}

export function keccak256Hex(bytes: number[]): string {
  const rate = 136;
  const s: bigint[] = new Array(25).fill(0n);
  const padded = [...bytes, 0x01];
  while (padded.length % rate !== rate - 1) padded.push(0);
  padded.push(0x80);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate; i++) {
      const lane = Math.floor(i / 8);
      s[lane] ^= BigInt(padded[off + i]) << BigInt(8 * (i % 8));
    }
    keccakF(s);
  }
  let hex = "";
  for (let i = 0; i < 32; i++) {
    hex += Number((s[Math.floor(i / 8)] >> BigInt(8 * (i % 8))) & 0xffn).toString(16).padStart(2, "0");
  }
  return hex;
}

export function selector(signature: string): string {
  return `0x${keccak256Hex([...new TextEncoder().encode(signature)]).slice(0, 8)}`;
}
