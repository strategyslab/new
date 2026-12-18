// Wallet — fuentes de datos servidor (solo lectura).
// Ninguna fuente es única: cada lectura devuelve su estado honesto.
// Zerion (si hay ZERION_API_KEY en servidor) + LI.FI + RPC directo +
// Morpho + Aave v4 on-chain + Solana + Bitcoin. Un fallo nunca es cero.
import { classifyAsset, selector, VERIFIED_CONTRACTS, type DefiPosition, type Leg, type SyncCheck } from "@/lib/core";

export const CHAINS: Record<number, { name: string; symbol: string; rpcs: string[]; explorer: string; logo?: string }> = {
  1: { name: "Ethereum", symbol: "ETH", rpcs: ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com"], explorer: "https://etherscan.io" },
  8453: { name: "Base", symbol: "ETH", rpcs: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"], explorer: "https://basescan.org" },
  137: { name: "Polygon", symbol: "POL", rpcs: ["https://polygon-bor-rpc.publicnode.com"], explorer: "https://polygonscan.com" },
  42161: { name: "Arbitrum", symbol: "ETH", rpcs: ["https://arbitrum-one-rpc.publicnode.com"], explorer: "https://arbiscan.io" },
  10: { name: "Optimism", symbol: "ETH", rpcs: ["https://optimism-rpc.publicnode.com"], explorer: "https://optimistic.etherscan.io" },
  56: { name: "BNB Chain", symbol: "BNB", rpcs: ["https://bsc-rpc.publicnode.com"], explorer: "https://bscscan.com" },
  43114: { name: "Avalanche", symbol: "AVAX", rpcs: ["https://avalanche-c-chain-rpc.publicnode.com"], explorer: "https://snowtrace.io" },
  143: { name: "Monad", symbol: "MON", rpcs: ["https://rpc.monad.xyz", "https://monad.drpc.org"], explorer: "https://monadscan.com" },
  146: { name: "Sonic", symbol: "S", rpcs: ["https://rpc.soniclabs.com"], explorer: "https://sonicscan.org" },
  480: { name: "World Chain", symbol: "ETH", rpcs: ["https://480.rpc.thirdweb.com"], explorer: "https://worldscan.org" },
  25: { name: "Cronos", symbol: "CRO", rpcs: ["https://evm.cronos.org"], explorer: "https://cronoscan.com" },
  4663: { name: "Robinhood Chain", symbol: "ETH", rpcs: [], explorer: "" },
};
export const SOLANA_CHAIN_ID = 900001;
export const BTC_CHAIN_ID = 900002;

export const AAVE_V4_SPOKES = [
  { chainId: 8453, name: "MAG7", spoke: "0x17905db0e4a3514467539956c084180616ae7b8d" },
  { chainId: 1, name: "Main", spoke: "0x94e7a5dcbe816e498b89ab752661904e2f56c485" },
  { chainId: 43114, name: "Main", spoke: "0x435272ceff93a1e657e8abfdf0a13e95900a3a56" },
];

// Vaults/recibos conocidos leídos on-chain aunque el agregador los pierda.
const KNOWN_VAULTS = [
  { chainId: 143, contract: "0x1b68626dca36c7fe922fd2d55e4f631d962de19c", symbol: "shMON", name: "ShMonad", protocol: "Fastlane · ShMonad", detail: "Staking líquido de MON (ERC-4626, subyacente nativo 0xeeee…)" },
  { chainId: 143, contract: "0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13", symbol: "YT-shMON-18MAR2027", name: "Pendle YT shMON", protocol: "Pendle · YT shMON (18 mar 2027)", detail: "Solo rendimiento de shMON hasta el 18 mar 2027" },
];

async function fetchJson(url: string, options: RequestInit = {}, timeoutMs = 15000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function rpcCall(rpc: string, method: string, params: unknown[]): Promise<any> {
  const body = await fetchJson(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  if (body.error) throw new Error(body.error.message ?? "RPC error");
  return body.result;
}
async function rpcBatch(rpc: string, calls: { method: string; params: unknown[] }[]): Promise<(string | null)[]> {
  const body = await fetchJson(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(calls.map((c, i) => ({ jsonrpc: "2.0", id: i, method: c.method, params: c.params }))) });
  if (!Array.isArray(body)) throw new Error("Respuesta RPC no válida");
  const out: (string | null)[] = new Array(calls.length).fill(null);
  for (const item of body) if (item && typeof item.id === "number" && !item.error) out[item.id] = item.result ?? null;
  return out;
}
async function ethCall(chainId: number, to: string, data: string): Promise<string> {
  let lastError: unknown = null;
  for (const rpc of CHAINS[chainId]?.rpcs ?? []) {
    try { return await rpcCall(rpc, "eth_call", [{ to, data }, "latest"]); } catch (e) { lastError = e; }
  }
  throw lastError ?? new Error(`Sin RPC para la red ${chainId}`);
}
const word = (n: number | bigint) => BigInt(n).toString(16).padStart(64, "0");
const addressWord = (addr: string) => addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const resultWords = (hex: string | null) => {
  const clean = String(hex ?? "").replace(/^0x/, "");
  const words: string[] = [];
  for (let i = 0; i + 64 <= clean.length; i += 64) words.push(clean.slice(i, i + 64));
  return words;
};
const wordToBigInt = (w?: string) => (w ? BigInt(`0x${w}`) : 0n);
const wordToAddress = (w?: string) => (w ? `0x${w.slice(-40).toLowerCase()}` : null);

async function tokenMeta(chainId: number, contract: string): Promise<{ symbol: string; decimals: number }> {
  const [symRes, decRes] = await Promise.allSettled([
    ethCall(chainId, contract, selector("symbol()")),
    ethCall(chainId, contract, selector("decimals()")),
  ]);
  let symbol = "?";
  if (symRes.status === "fulfilled" && symRes.value) {
    const hex = symRes.value.replace(/^0x/, "");
    try {
      if (hex.length > 128) {
        const len = Number(BigInt(`0x${hex.slice(64, 128)}`));
        symbol = new TextDecoder().decode(Uint8Array.from((hex.slice(128, 128 + len * 2).match(/../g) ?? []).map((h) => parseInt(h, 16))));
      } else {
        symbol = new TextDecoder().decode(Uint8Array.from((hex.match(/../g) ?? []).map((h) => parseInt(h, 16)).filter((b) => b !== 0)));
      }
    } catch { /* símbolo desconocido */ }
  }
  const decimals = decRes.status === "fulfilled" && decRes.value ? Number(wordToBigInt(resultWords(decRes.value)[0])) : 18;
  return { symbol: symbol || "?", decimals: decimals >= 0 && decimals <= 36 ? decimals : 18 };
}

async function balanceOf(chainId: number, contract: string, address: string): Promise<bigint> {
  const res = await ethCall(chainId, contract, selector("balanceOf(address)") + addressWord(address));
  return wordToBigInt(resultWords(res)[0]);
}

// --- Precios DefiLlama por contrato -----------------------------------------
const LLAMA_CHAIN: Record<number, string> = { 1: "ethereum", 8453: "base", 137: "polygon", 42161: "arbitrum", 10: "optimism", 56: "bsc", 43114: "avax", 143: "monad", 146: "sonic", 480: "worldchain", 25: "cronos" };
function nativeCoingeckoId(symbol: string): string {
  return ({ ETH: "ethereum", POL: "polygon-ecosystem-token", BNB: "binancecoin", AVAX: "avalanche-2", MON: "monad", S: "sonic-3", CRO: "crypto-com-chain", SOL: "solana", BTC: "bitcoin" } as Record<string, string>)[symbol] ?? "ethereum";
}
async function fetchPrices(legs: Leg[]) {
  const keyOf = (leg: Leg): string | null => {
    if (leg.chainId === SOLANA_CHAIN_ID && leg.contract) return `solana:${leg.contract}`;
    if (leg.chainId === BTC_CHAIN_ID) return "coingecko:bitcoin";
    if (!leg.contract) return `coingecko:${nativeCoingeckoId(leg.symbol)}`;
    const chain = leg.chainId != null ? LLAMA_CHAIN[leg.chainId] : undefined;
    return chain ? `${chain}:${leg.contract.toLowerCase()}` : null;
  };
  const keys: string[] = [];
  for (const leg of legs) { const k = keyOf(leg); if (k && !keys.includes(k)) keys.push(k); }
  const prices = new Map<string, number>();
  for (let i = 0; i < keys.length; i += 50) {
    const data = await fetchJson(`https://coins.llama.fi/prices/current/${keys.slice(i, i + 50).join(",")}`);
    for (const [k, v] of Object.entries<any>(data.coins ?? {})) if (typeof v.price === "number") prices.set(k, v.price);
  }
  return { prices, keyOf };
}

// --- Zerion (opcional, clave solo en servidor) -------------------------------
const zerionCache = new Map<string, { at: number; data: any }>();
let zerionLastCall = 0;
export async function fetchZerionPositions(address: string): Promise<{ legs: Leg[]; defi: DefiPosition[] } | null> {
  const key = process.env.ZERION_API_KEY;
  if (!key) return null;
  const cached = zerionCache.get(address);
  if (cached && Date.now() - cached.at < 60_000) return cached.data;
  const wait = Math.max(0, 350 - (Date.now() - zerionLastCall));
  if (wait) await new Promise((r) => setTimeout(r, wait));
  zerionLastCall = Date.now();
  const url = `https://api.zerion.io/v1/wallets/${address}/positions/?currency=usd&filter[positions]=no_filter&filter[trash]=only_non_trash&sort=value`;
  const data = await fetchJson(url, { headers: { accept: "application/json", authorization: `Basic ${Buffer.from(key + ":").toString("base64")}` } }, 20000);
  const chainSlugToId: Record<string, number> = { ethereum: 1, base: 8453, polygon: 137, arbitrum: 42161, optimism: 10, "binance-smart-chain": 56, avalanche: 43114, monad: 143, sonic: 146, "world-chain": 480, cronos: 25, solana: SOLANA_CHAIN_ID };
  const legs: Leg[] = [];
  const defiByGroup = new Map<string, DefiPosition>();
  for (const p of data.data ?? []) {
    const a = p.attributes ?? {};
    const chainId = chainSlugToId[p.relationships?.chain?.data?.id] ?? 0;
    if (!chainId) continue;
    const impl = (a.fungible_info?.implementations ?? []).find((i: any) => chainSlugToId[i.chain_id] === chainId);
    const leg: Leg = {
      chainId, chainName: CHAINS[chainId]?.name ?? "Solana",
      contract: impl?.address?.toLowerCase() ?? null,
      symbol: a.fungible_info?.symbol ?? "?", name: a.fungible_info?.name ?? a.fungible_info?.symbol ?? "?",
      amount: a.quantity?.float ?? 0, decimals: impl?.decimals ?? 18,
      logoUrl: a.fungible_info?.icon?.url ?? null, verified: a.fungible_info?.flags?.verified === true,
      priceUsd: a.price ?? null, valueUsdHint: a.value ?? null,
      change24hPct: a.changes?.percent_1d ?? null,
      inDefi: a.position_type !== "wallet", protocol: a.protocol ?? null, source: "zerion",
    };
    if (!leg.amount) continue;
    if (leg.inDefi) {
      const gid = a.group_id ?? `${a.protocol}:${chainId}`;
      if (!defiByGroup.has(gid)) defiByGroup.set(gid, { positionId: `zerion:${gid}`, protocol: a.protocol ?? "DeFi", chainId, chainName: leg.chainName, detail: a.position_type, source: "zerion", tokens: [] });
      defiByGroup.get(gid)!.tokens.push(leg);
    } else legs.push(leg);
  }
  const out = { legs, defi: [...defiByGroup.values()] };
  zerionCache.set(address, { at: Date.now(), data: out });
  return out;
}

// --- Saldos LI.FI + nativos RPC + contratos verificados on-chain ------------
async function fetchEvmBalances(address: string): Promise<Leg[]> {
  const data = await fetchJson(`https://li.quest/v1/wallets/${address}/balances`);
  const legs: Leg[] = [];
  for (const [chainIdRaw, tokens] of Object.entries<any>(data.balances ?? {})) {
    const chainId = Number(chainIdRaw);
    for (const t of tokens ?? []) {
      const amount = Number(t.amount ?? 0) / 10 ** (t.decimals ?? 18);
      if (!amount) continue;
      legs.push({
        chainId, chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
        contract: t.address && t.address !== "0x0000000000000000000000000000000000000000" ? t.address.toLowerCase() : null,
        symbol: t.symbol ?? "?", name: t.name ?? t.symbol ?? "?", amount, decimals: t.decimals ?? 18,
        logoUrl: t.logoURI ?? null, verified: t.verified === true, tags: t.tags ?? [],
        priceUsd: typeof t.priceUSD === "number" ? t.priceUSD : null,
        inDefi: false, protocol: null, source: "lifi",
      });
    }
  }
  return legs;
}

async function fetchNativeAndKnown(address: string): Promise<{ legs: Leg[]; checks: SyncCheck[] }> {
  const legs: Leg[] = [];
  const checks: SyncCheck[] = [];
  const chainIds = Object.keys(CHAINS).map(Number).filter((id) => CHAINS[id].rpcs.length);
  await Promise.all(chainIds.map(async (chainId) => {
    const chain = CHAINS[chainId];
    try {
      let nativeHex: string | null = null;
      for (const rpc of chain.rpcs) { try { nativeHex = await rpcCall(rpc, "eth_getBalance", [address, "latest"]); break; } catch { /* siguiente */ } }
      if (nativeHex == null) throw new Error("sin respuesta");
      const native = Number(BigInt(nativeHex)) / 1e18;
      if (native > 0) legs.push({ chainId, chainName: chain.name, contract: null, symbol: chain.symbol, name: chain.name, amount: native, decimals: 18, inDefi: false, protocol: null, source: "rpc" });
      // Contratos verificados de esta red: balanceOf directo (Cronos, Monad,
      // World Chain y demás redes que el agregador pierde).
      const known = Object.keys(VERIFIED_CONTRACTS).filter((k) => k.startsWith(`${chainId}:`)).map((k) => k.split(":")[1]);
      await Promise.all(known.map(async (contract) => {
        try {
          const bal = await balanceOf(chainId, contract, address);
          if (bal === 0n) return;
          const meta = await tokenMeta(chainId, contract);
          legs.push({ chainId, chainName: chain.name, contract, symbol: meta.symbol, name: meta.symbol, amount: Number(bal) / 10 ** meta.decimals, decimals: meta.decimals, inDefi: false, protocol: null, source: "rpc-known" });
        } catch { /* contrato sin respuesta: no inventar */ }
      }));
      checks.push({ label: `RPC ${chain.name}`, status: "ok" });
    } catch (e: any) {
      checks.push({ label: `RPC ${chain.name}`, status: "error", error: String(e?.message ?? e) });
    }
  }));
  return { legs, checks };
}

async function fetchKnownVaults(address: string): Promise<{ positions: DefiPosition[]; checks: SyncCheck[] }> {
  const positions: DefiPosition[] = [];
  const checks: SyncCheck[] = [];
  for (const v of KNOWN_VAULTS) {
    try {
      const bal = await balanceOf(v.chainId, v.contract, address);
      if (bal > 0n) {
        const meta = await tokenMeta(v.chainId, v.contract);
        // Valoración: shMON por convertToAssets (subyacente MON); YT por
        // precio de mercado si existe, si no queda sin valorar con motivo.
        let valueUsdHint: number | null = null;
        let amount = Number(bal) / 10 ** meta.decimals;
        if (v.symbol === "shMON") {
          try {
            const assets = wordToBigInt(resultWords(await ethCall(v.chainId, v.contract, selector("convertToAssets(uint256)") + word(bal)))[0]);
            const monAmount = Number(assets) / 1e18;
            valueUsdHint = null; // se valora con precio MON en la fase de precios vía amount en MON
            amount = Number(bal) / 10 ** meta.decimals;
            positions.push({ positionId: `vault:${v.chainId}:${v.contract}`, protocol: v.protocol, chainId: v.chainId, chainName: CHAINS[v.chainId].name, detail: `${v.detail} · ${monAmount.toFixed(4)} MON subyacentes`, source: "vault", tokens: [{ chainId: v.chainId, chainName: CHAINS[v.chainId].name, contract: v.contract, symbol: v.symbol, name: v.name, amount, decimals: meta.decimals, inDefi: true, protocol: v.protocol, source: "vault", valueUsdHint }] });
            checks.push({ label: v.protocol, status: "ok" });
            continue;
          } catch { /* sigue como saldo sin subyacente */ }
        }
        positions.push({ positionId: `vault:${v.chainId}:${v.contract}`, protocol: v.protocol, chainId: v.chainId, chainName: CHAINS[v.chainId].name, detail: v.detail, source: "vault", tokens: [{ chainId: v.chainId, chainName: CHAINS[v.chainId].name, contract: v.contract, symbol: v.symbol, name: v.name, amount, decimals: meta.decimals, inDefi: true, protocol: v.protocol, source: "vault" }] });
      }
      checks.push({ label: v.protocol, status: "ok" });
    } catch (e: any) {
      checks.push({ label: v.protocol, status: "error", error: String(e?.message ?? e) });
    }
  }
  return { positions, checks };
}

// Staking nativo Monad: precompile 0x1000 (getDelegator / getValidator).
async function fetchMonadStaking(address: string): Promise<{ positions: DefiPosition[]; checks: SyncCheck[] }> {
  try {
    // getDelegator(address) en el precompile de staking de Monad.
    const res = await ethCall(143, "0x0000000000000000000000000000000000001000", selector("getDelegator(address)") + addressWord(address));
    const words = resultWords(res);
    const stake = words.length > 1 ? wordToBigInt(words[1]) : 0n;
    if (stake === 0n) return { positions: [], checks: [{ label: "Staking Monad", status: "ok" }] };
    return {
      positions: [{ positionId: "monad-staking", protocol: "Monad · Staking nativo", chainId: 143, chainName: "Monad", detail: "Delegado en validador (precompile 0x1000)", source: "staking", tokens: [{ chainId: 143, chainName: "Monad", contract: null, symbol: "MON", name: "Monad en staking", amount: Number(stake) / 1e18, decimals: 18, inDefi: true, protocol: "Monad · Staking nativo", source: "staking", groupKey: "MON|staking-monad" }] }],
      checks: [{ label: "Staking Monad", status: "ok" }],
    };
  } catch (e: any) {
    return { positions: [], checks: [{ label: "Staking Monad", status: "partial", error: String(e?.message ?? e) }] };
  }
}

async function fetchAaveV4Positions(address: string): Promise<{ positions: DefiPosition[]; checks: SyncCheck[] }> {
  const positions: DefiPosition[] = [];
  const checks: SyncCheck[] = [];
  for (const spoke of AAVE_V4_SPOKES) {
    const label = `Aave v4 ${spoke.name} (${CHAINS[spoke.chainId]?.name})`;
    try {
      const reserveCount = Number(wordToBigInt(resultWords(await ethCall(spoke.chainId, spoke.spoke, selector("getReserveCount()")))[0]));
      if (!Number.isFinite(reserveCount) || reserveCount < 0 || reserveCount > 200) throw new Error("número de reservas no válido");
      const calls: { method: string; params: unknown[] }[] = [];
      for (let id = 0; id < reserveCount; id++) {
        calls.push(
          { method: "eth_call", params: [{ to: spoke.spoke, data: selector("getReserve(uint256)") + word(id) }, "latest"] },
          { method: "eth_call", params: [{ to: spoke.spoke, data: selector("getUserSuppliedAssets(uint256,address)") + word(id) + addressWord(address) }, "latest"] },
          { method: "eth_call", params: [{ to: spoke.spoke, data: selector("getUserTotalDebt(uint256,address)") + word(id) + addressWord(address) }, "latest"] },
        );
      }
      let results: (string | null)[] | null = null;
      for (const rpc of CHAINS[spoke.chainId].rpcs) {
        try {
          const attempt: (string | null)[] = [];
          for (let i = 0; i < calls.length; i += 24) attempt.push(...(await rpcBatch(rpc, calls.slice(i, i + 24))));
          if (attempt.every((r) => r !== null)) { results = attempt; break; }
        } catch { /* siguiente RPC */ }
      }
      if (!results) throw new Error("reservas sin respuesta");
      const legs: Leg[] = [];
      for (let id = 0; id < reserveCount; id++) {
        const reserveWords = resultWords(results[id * 3]);
        const underlying = wordToAddress(reserveWords[0]);
        const reserveDecimals = Number(wordToBigInt(reserveWords[3]));
        const supplied = wordToBigInt(resultWords(results[id * 3 + 1])[0]);
        const debt = wordToBigInt(resultWords(results[id * 3 + 2])[0]);
        if (!underlying || /^0x0+$/.test(underlying) || (supplied === 0n && debt === 0n)) continue;
        const meta = await tokenMeta(spoke.chainId, underlying);
        const decimals = reserveDecimals >= 0 && reserveDecimals <= 36 ? reserveDecimals : meta.decimals;
        if (supplied > 0n) legs.push({ chainId: spoke.chainId, chainName: CHAINS[spoke.chainId].name, contract: underlying, symbol: meta.symbol, name: meta.symbol, amount: Number(supplied) / 10 ** decimals, decimals, inDefi: true, protocol: "Aave v4", source: "aave-v4" });
        if (debt > 0n) legs.push({ chainId: spoke.chainId, chainName: CHAINS[spoke.chainId].name, contract: underlying, symbol: meta.symbol, name: meta.symbol, amount: -Number(debt) / 10 ** decimals, decimals, inDefi: true, protocol: "Aave v4", source: "aave-v4" });
      }
      if (legs.length) positions.push({ positionId: `aave-v4:${spoke.spoke.toLowerCase()}`, protocol: "Aave v4", chainId: spoke.chainId, chainName: CHAINS[spoke.chainId].name, detail: `Spoke ${spoke.name} · leído on-chain (sin token recibo)`, source: "aave-v4", tokens: legs });
      checks.push({ label, status: "ok" });
    } catch (e: any) {
      checks.push({ label, status: "error", error: String(e?.message ?? e) });
    }
  }
  return { positions, checks };
}

async function fetchMorphoPositions(address: string): Promise<DefiPosition[]> {
  // API v0 de Morpho (vaults v1+v2) para descubrir vaults + verificación
  // on-chain ERC-4626: shares -> convertToAssets -> subyacente. La API
  // GraphQL antigua devuelve vacío (deprecada), no se usa.
  const positions: DefiPosition[] = [];
  const seen = new Set<string>();
  for (const ver of ["v2", "v1"]) {
    const data = await fetchJson(`https://api.morpho.org/v0/vaults-${ver}/users/${address}/positions?active_only=true&limit=100`);
    for (const row of data.data ?? []) {
      const chainId = Number(row.chain_id);
      const vault = String(row.vault_address).toLowerCase();
      const key = `${chainId}:${vault}`;
      if (seen.has(key) || !CHAINS[chainId]?.rpcs.length) continue;
      seen.add(key);
      try {
        const shares = await balanceOf(chainId, vault, address);
        if (shares === 0n) continue;
        const assetHex = await ethCall(chainId, vault, selector("asset()"));
        const asset = wordToAddress(resultWords(assetHex)[0]);
        if (!asset) continue;
        const assetsRaw = wordToBigInt(resultWords(await ethCall(chainId, vault, selector("convertToAssets(uint256)") + word(shares)))[0]);
        const meta = await tokenMeta(chainId, asset);
        const vaultMeta = await tokenMeta(chainId, vault);
        const amount = Number(assetsRaw) / 10 ** meta.decimals;
        if (!amount) continue;
        positions.push({
          positionId: `morpho-vault:${chainId}:${vault}`,
          protocol: `Morpho · ${vaultMeta.symbol}`, chainId,
          chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
          detail: "Vault ERC-4626 · subyacente canjeable verificado on-chain",
          source: "morpho",
          tokens: [{ chainId, chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`, contract: asset, symbol: meta.symbol, name: meta.symbol, amount, decimals: meta.decimals, inDefi: true, protocol: "Morpho", source: "morpho" }],
        });
      } catch { /* vault sin respuesta: no inventar posición */ }
    }
  }
  return positions;
}

async function fetchSolanaBalances(address: string): Promise<Leg[]> {
  const rpc = "https://solana-rpc.publicnode.com";
  const legs: Leg[] = [];
  const balance = await rpcCall(rpc, "getBalance", [address]);
  const sol = (balance?.value ?? 0) / 1e9;
  if (sol > 0) legs.push({ chainId: SOLANA_CHAIN_ID, chainName: "Solana", contract: null, symbol: "SOL", name: "Solana", amount: sol, decimals: 9, inDefi: false, protocol: null, source: "solana" });
  for (const programId of ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]) {
    try {
      const tokenAccounts = await rpcCall(rpc, "getTokenAccountsByOwner", [address, { programId }, { encoding: "jsonParsed" }]);
      for (const acc of tokenAccounts?.value ?? []) {
        const info = acc.account?.data?.parsed?.info;
        const amount = info?.tokenAmount?.uiAmount ?? 0;
        if (!amount) continue;
        const knownSol: Record<string, string> = { DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: "Bonk", EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: "USDC", Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: "USDT" };
        legs.push({ chainId: SOLANA_CHAIN_ID, chainName: "Solana", contract: info.mint, symbol: knownSol[info.mint] ?? info.mint.slice(0, 4) + "…", name: knownSol[info.mint] ?? "Token SPL", amount, decimals: info.tokenAmount.decimals, inDefi: false, protocol: null, source: "solana", verified: Boolean(knownSol[info.mint]) });
      }
    } catch { /* programa sin respuesta */ }
  }
  return legs;
}

async function fetchBtcBalance(address: string): Promise<Leg[]> {
  const data = await fetchJson(`https://mempool.space/api/address/${address}`);
  const sats = (data.chain_stats?.funded_txo_sum ?? 0) - (data.chain_stats?.spent_txo_sum ?? 0);
  if (!sats) return [];
  return [{ chainId: BTC_CHAIN_ID, chainName: "Bitcoin", contract: null, symbol: "BTC", name: "Bitcoin", amount: sats / 1e8, decimals: 8, inDefi: false, protocol: null, source: "bitcoin" }];
}

export interface WalletRef { label: string; kind: "evm" | "solana" | "btc"; address: string }

export async function readWallet(wallet: WalletRef) {
  const checks: SyncCheck[] = [];
  let balanceLegs: Leg[] = [];
  let defiPositions: DefiPosition[] = [];

  if (wallet.kind === "evm") {
    const [zerion, balances, nativeKnown, aave, morpho, vaults, staking] = await Promise.allSettled([
      fetchZerionPositions(wallet.address),
      fetchEvmBalances(wallet.address),
      fetchNativeAndKnown(wallet.address),
      fetchAaveV4Positions(wallet.address),
      fetchMorphoPositions(wallet.address),
      fetchKnownVaults(wallet.address),
      fetchMonadStaking(wallet.address),
    ]);
    if (zerion.status === "fulfilled" && zerion.value) {
      balanceLegs.push(...zerion.value.legs);
      defiPositions.push(...zerion.value.defi);
      checks.push({ label: "Zerion", status: "ok" });
    } else if (zerion.status === "rejected") {
      checks.push({ label: "Zerion", status: "error", error: String(zerion.reason?.message ?? zerion.reason) });
    } else {
      checks.push({ label: "Zerion (sin clave: fallback on-chain/LI.FI)", status: "partial" });
    }
    if (balances.status === "fulfilled") { balanceLegs.push(...balances.value); checks.push({ label: "Saldos multichain (LI.FI)", status: "ok" }); }
    else checks.push({ label: "Saldos multichain (LI.FI)", status: "error", error: String(balances.reason?.message ?? balances.reason) });
    if (nativeKnown.status === "fulfilled") { balanceLegs.push(...nativeKnown.value.legs); checks.push(...nativeKnown.value.checks); }
    else checks.push({ label: "RPC nativos/conocidos", status: "error", error: String(nativeKnown.reason?.message ?? nativeKnown.reason) });
    if (aave.status === "fulfilled") { defiPositions.push(...aave.value.positions); checks.push(...aave.value.checks); }
    else checks.push({ label: "Aave v4", status: "error", error: String(aave.reason?.message ?? aave.reason) });
    if (morpho.status === "fulfilled") { defiPositions.push(...morpho.value); checks.push({ label: "Morpho", status: "ok" }); }
    else checks.push({ label: "Morpho", status: "error", error: String(morpho.reason?.message ?? morpho.reason) });
    if (vaults.status === "fulfilled") { defiPositions.push(...vaults.value.positions); checks.push(...vaults.value.checks); }
    if (staking.status === "fulfilled") { defiPositions.push(...staking.value.positions); checks.push(...staking.value.checks); }

    // Dedupe saldos: mismo red+contrato (o nativo) de varias fuentes =
    // una sola pata, la de mayor evidencia (rpc-known > zerion > lifi > rpc).
    const rank = (s?: string) => ({ "rpc-known": 4, zerion: 3, lifi: 2, rpc: 1 } as Record<string, number>)[s ?? ""] ?? 0;
    const byKey = new Map<string, Leg>();
    for (const leg of balanceLegs) {
      const k = `${leg.chainId}:${leg.contract ?? "native"}`;
      const prev = byKey.get(k);
      if (!prev || rank(leg.source) > rank(prev.source)) byKey.set(k, { ...prev, ...leg, logoUrl: leg.logoUrl ?? prev?.logoUrl ?? null, priceUsd: leg.priceUsd ?? prev?.priceUsd ?? null, name: leg.name !== leg.symbol ? leg.name : prev?.name ?? leg.name });
    }
    balanceLegs = [...byKey.values()];
    // Los vaults conocidos no deben contar también como saldo suelto.
    const vaultContracts = new Set(defiPositions.filter((p) => p.source === "vault").flatMap((p) => p.tokens.map((t) => `${t.chainId}:${t.contract}`)));
    balanceLegs = balanceLegs.filter((l) => !vaultContracts.has(`${l.chainId}:${l.contract}`));
  } else if (wallet.kind === "solana") {
    try { balanceLegs = await fetchSolanaBalances(wallet.address); checks.push({ label: "Solana", status: "ok" }); }
    catch (e: any) { checks.push({ label: "Solana", status: "error", error: String(e?.message ?? e) }); }
  } else {
    try { balanceLegs = await fetchBtcBalance(wallet.address); checks.push({ label: "Bitcoin", status: "ok" }); }
    catch (e: any) { checks.push({ label: "Bitcoin", status: "error", error: String(e?.message ?? e) }); }
  }

  const defiLegs = defiPositions.flatMap((p) => p.tokens);
  let priceMap = new Map<string, number>();
  let keyOf: (leg: Leg) => string | null = () => null;
  try {
    ({ prices: priceMap, keyOf } = await fetchPrices([...balanceLegs, ...defiLegs]));
    checks.push({ label: "Precios (DefiLlama)", status: "ok" });
  } catch (e: any) {
    checks.push({ label: "Precios (DefiLlama)", status: "partial", error: String(e?.message ?? e) });
  }

  const valueLeg = (leg: Leg): Leg => {
    const key = keyOf(leg);
    const priceUsd = (key ? priceMap.get(key) : undefined) ?? leg.priceUsd ?? (leg.valueUsdHint != null && leg.amount ? leg.valueUsdHint / leg.amount : null);
    const classification = classifyAsset({ ...leg, priceUsd });
    return {
      ...leg, priceUsd: priceUsd ?? null,
      valueCents: priceUsd == null ? null : Math.round((leg.amount ?? 0) * priceUsd * 100),
      category: classification.category, issuer: classification.issuer,
      reviewReason: priceUsd == null ? "Activo detectado pendiente de valoración: sin precio verificable." : classification.reviewReason,
      walletLabel: wallet.label,
    };
  };

  return {
    wallet,
    balanceLegs: balanceLegs.map(valueLeg),
    defiPositions: defiPositions.map((p) => ({ ...p, tokens: p.tokens.map(valueLeg) })),
    checks,
    readAt: new Date().toISOString(),
  };
}
