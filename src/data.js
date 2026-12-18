// Wallet — fuentes de datos públicas (solo lectura).
//
// Ninguna fuente es única ni se da por buena sin comprobar: cada lectura
// devuelve su estado (ok / parcial / error) y la interfaz lo muestra tal
// cual. Si una red o protocolo no responde, se conserva la última foto
// válida de esa fuente; nunca se convierte un fallo en cero.
//
// Fuentes (todas públicas, sin claves):
//  - LI.FI: descubrimiento de saldos ERC-20 multichain (como «billetera»).
//  - RPC públicos: nativos, Aave v4 (spokes, sin token recibo), Solana.
//  - DefiLlama coins: precios por contrato.
//  - Morpho Blue API: posiciones en vaults/mercados Morpho.
//  - mempool.space: saldo Bitcoin.

import { classifyAsset, selector } from "./core.js";

export const CHAINS = {
  1: { name: "Ethereum", symbol: "ETH", rpcs: ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com"], explorer: "https://etherscan.io" },
  8453: { name: "Base", symbol: "ETH", rpcs: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"], explorer: "https://basescan.org" },
  137: { name: "Polygon", symbol: "POL", rpcs: ["https://polygon-bor-rpc.publicnode.com"], explorer: "https://polygonscan.com" },
  42161: { name: "Arbitrum", symbol: "ETH", rpcs: ["https://arbitrum-one-rpc.publicnode.com"], explorer: "https://arbiscan.io" },
  10: { name: "Optimism", symbol: "ETH", rpcs: ["https://optimism-rpc.publicnode.com"], explorer: "https://optimistic.etherscan.io" },
  56: { name: "BNB Chain", symbol: "BNB", rpcs: ["https://bsc-rpc.publicnode.com"], explorer: "https://bscscan.com" },
  43114: { name: "Avalanche", symbol: "AVAX", rpcs: ["https://avalanche-c-chain-rpc.publicnode.com"], explorer: "https://snowtrace.io" },
  143: { name: "Monad", symbol: "MON", rpcs: ["https://rpc.monad.xyz", "https://monad.drpc.org"], explorer: "https://monadscan.com" },
  146: { name: "Sonic", symbol: "S", rpcs: ["https://rpc.soniclabs.com"], explorer: "https://sonicscan.org" },
  480: { name: "World Chain", symbol: "ETH", rpcs: ["https://worldchain-mainnet.g.alchemy.com/public", "https://480.rpc.thirdweb.com"], explorer: "https://worldscan.org" },
  25: { name: "Cronos", symbol: "CRO", rpcs: ["https://evm.cronos.org"], explorer: "https://cronoscan.com" },
  4663: { name: "Robinhood Chain", symbol: "ETH", rpcs: [], explorer: "" },
};

export const SOLANA_CHAIN_ID = 900001;
export const BTC_CHAIN_ID = 900002;

// Spokes registrados de Aave v4 (address book oficial de Aave, verificados
// on-chain en el panel el 2026-12-17). Un depósito en un spoke NO genera
// token recibo ERC-20: hay que leer el spoke reserva a reserva.
export const AAVE_V4_SPOKES = [
  { chainId: 8453, name: "MAG7", spoke: "0x17905db0e4a3514467539956c084180616ae7b8d" },
  { chainId: 1, name: "Main", spoke: "0x94e7a5dcbe816e498b89ab752661904e2f56c485" },
  { chainId: 43114, name: "Main", spoke: "0x435272ceff93a1e657e8abfdf0a13e95900a3a56" },
];

async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// --- RPC EVM ---------------------------------------------------------------
async function rpcCall(rpc, method, params) {
  const body = await fetchJson(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (body.error) throw new Error(body.error.message ?? "RPC error");
  return body.result;
}

async function rpcBatch(rpc, calls) {
  const body = await fetchJson(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(calls.map((c, i) => ({ jsonrpc: "2.0", id: i, method: c.method, params: c.params }))),
  });
  if (!Array.isArray(body)) throw new Error("Respuesta RPC no válida");
  const out = new Array(calls.length).fill(null);
  for (const item of body) {
    if (item && typeof item.id === "number" && !item.error) out[item.id] = item.result ?? null;
  }
  return out;
}

async function ethCall(chainId, to, data) {
  const rpcs = CHAINS[chainId]?.rpcs ?? [];
  let lastError = null;
  for (const rpc of rpcs) {
    try {
      return await rpcCall(rpc, "eth_call", [{ to, data }, "latest"]);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError ?? new Error(`Sin RPC para la red ${chainId}`);
}

const word = (n) => BigInt(n).toString(16).padStart(64, "0");
const addressWord = (addr) => addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const resultWords = (hex) => {
  const clean = String(hex ?? "").replace(/^0x/, "");
  const words = [];
  for (let i = 0; i + 64 <= clean.length; i += 64) words.push(clean.slice(i, i + 64));
  return words;
};
const wordToBigInt = (w) => (w ? BigInt(`0x${w}`) : 0n);
const wordToAddress = (w) => (w ? `0x${w.slice(-40).toLowerCase()}` : null);

async function tokenMeta(chainId, contract) {
  // symbol() / decimals() on-chain; si symbol devuelve bytes32 se decodifica.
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
        const bytes = hex.slice(128, 128 + len * 2);
        symbol = new TextDecoder().decode(Uint8Array.from(bytes.match(/../g).map((h) => parseInt(h, 16))));
      } else {
        symbol = new TextDecoder().decode(
          Uint8Array.from((hex.match(/../g) ?? []).map((h) => parseInt(h, 16)).filter((b) => b !== 0)),
        );
      }
    } catch { /* símbolo desconocido: se muestra ? y clasifica por contrato */ }
  }
  const decimals = decRes.status === "fulfilled" && decRes.value
    ? Number(wordToBigInt(resultWords(decRes.value)[0]))
    : 18;
  return { symbol: symbol || "?", decimals: decimals >= 0 && decimals <= 36 ? decimals : 18 };
}

// --- Precios (DefiLlama por contrato) --------------------------------------
const LLAMA_CHAIN = {
  1: "ethereum", 8453: "base", 137: "polygon", 42161: "arbitrum", 10: "optimism",
  56: "bsc", 43114: "avax", 143: "monad", 146: "sonic", 480: "worldchain", 25: "cronos",
};

export async function fetchPrices(legs) {
  const keys = [];
  const keyOf = (leg) => {
    if (leg.chainId === SOLANA_CHAIN_ID && leg.contract) return `solana:${leg.contract}`;
    if (leg.chainId === BTC_CHAIN_ID) return "coingecko:bitcoin";
    if (!leg.contract) return `coingecko:${nativeCoingeckoId(leg.symbol)}`;
    const chain = LLAMA_CHAIN[leg.chainId];
    return chain ? `${chain}:${leg.contract.toLowerCase()}` : null;
  };
  for (const leg of legs) {
    const k = keyOf(leg);
    if (k && !keys.includes(k)) keys.push(k);
  }
  const prices = new Map();
  for (let i = 0; i < keys.length; i += 50) {
    const chunk = keys.slice(i, i + 50);
    const data = await fetchJson(`https://coins.llama.fi/prices/current/${chunk.join(",")}`);
    for (const [k, v] of Object.entries(data.coins ?? {})) {
      if (typeof v.price === "number") prices.set(k, { price: v.price, change24hPct: null });
    }
  }
  return { prices, keyOf };
}

function nativeCoingeckoId(symbol) {
  return { ETH: "ethereum", POL: "polygon-ecosystem-token", BNB: "binancecoin", AVAX: "avalanche-2", MON: "monad", S: "sonic-3", CRO: "crypto-com-chain", SOL: "solana", BTC: "bitcoin" }[symbol] ?? "ethereum";
}

// --- Saldos EVM vía LI.FI ---------------------------------------------------
export async function fetchEvmBalances(address) {
  const data = await fetchJson(`https://li.quest/v1/wallets/${address}/balances`);
  const legs = [];
  for (const [chainIdRaw, tokens] of Object.entries(data.balances ?? {})) {
    const chainId = Number(chainIdRaw);
    for (const t of tokens ?? []) {
      const amount = Number(t.amount ?? 0) / 10 ** (t.decimals ?? 18);
      if (!amount) continue;
      const contract = t.address && t.address !== "0x0000000000000000000000000000000000000000"
        ? t.address.toLowerCase()
        : null;
      legs.push({
        chainId,
        chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
        contract,
        symbol: t.symbol ?? "?",
        name: t.name ?? t.symbol ?? "?",
        amount,
        decimals: t.decimals ?? 18,
        logoUrl: t.logoURI ?? null,
        verified: t.verified === true,
        tags: t.tags ?? [],
        priceUsd: typeof t.priceUSD === "number" ? t.priceUSD : null,
        inDefi: false,
        protocol: null,
        source: "lifi",
      });
    }
  }
  return legs;
}

// --- Aave v4 on-chain (sin token recibo) ------------------------------------
export async function fetchAaveV4Positions(address) {
  const positions = [];
  const checks = [];
  for (const spoke of AAVE_V4_SPOKES) {
    const label = `Aave v4 ${spoke.name} (${CHAINS[spoke.chainId]?.name})`;
    try {
      const countHex = await ethCall(spoke.chainId, spoke.spoke, selector("getReserveCount()"));
      const reserveCount = Number(wordToBigInt(resultWords(countHex)[0]));
      if (!Number.isFinite(reserveCount) || reserveCount < 0 || reserveCount > 200) {
        throw new Error("número de reservas no válido");
      }
      const calls = [];
      for (let id = 0; id < reserveCount; id++) {
        calls.push(
          { method: "eth_call", params: [{ to: spoke.spoke, data: selector("getReserve(uint256)") + word(id) }, "latest"] },
          { method: "eth_call", params: [{ to: spoke.spoke, data: selector("getUserSuppliedAssets(uint256,address)") + word(id) + addressWord(address) }, "latest"] },
          { method: "eth_call", params: [{ to: spoke.spoke, data: selector("getUserTotalDebt(uint256,address)") + word(id) + addressWord(address) }, "latest"] },
        );
      }
      let results = null;
      for (const rpc of CHAINS[spoke.chainId].rpcs) {
        try {
          const attempt = [];
          for (let i = 0; i < calls.length; i += 24) attempt.push(...(await rpcBatch(rpc, calls.slice(i, i + 24))));
          if (attempt.every((r) => r !== null)) { results = attempt; break; }
        } catch { /* siguiente RPC */ }
      }
      if (!results) throw new Error("reservas sin respuesta");
      const legs = [];
      for (let id = 0; id < reserveCount; id++) {
        const reserveWords = resultWords(results[id * 3]);
        const underlying = wordToAddress(reserveWords[0]);
        const reserveDecimals = Number(wordToBigInt(reserveWords[3]));
        const supplied = wordToBigInt(resultWords(results[id * 3 + 1])[0]);
        const debt = wordToBigInt(resultWords(results[id * 3 + 2])[0]);
        if (!underlying || /^0x0+$/.test(underlying)) continue;
        if (supplied === 0n && debt === 0n) continue;
        const meta = await tokenMeta(spoke.chainId, underlying);
        const decimals = reserveDecimals >= 0 && reserveDecimals <= 36 ? reserveDecimals : meta.decimals;
        const scale = 10 ** decimals;
        if (supplied > 0n) legs.push({ contract: underlying, symbol: meta.symbol, amount: Number(supplied) / scale, decimals });
        if (debt > 0n) legs.push({ contract: underlying, symbol: meta.symbol, amount: -Number(debt) / scale, decimals });
      }
      if (legs.length) {
        positions.push({
          positionId: `aave-v4:${spoke.spoke.toLowerCase()}`,
          protocol: "Aave v4",
          chainId: spoke.chainId,
          chainName: CHAINS[spoke.chainId].name,
          detail: `Spoke ${spoke.name} · leído on-chain (sin token recibo)`,
          source: "aave-v4",
          tokens: legs.map((l) => ({ ...l, chainId: spoke.chainId, chainName: CHAINS[spoke.chainId].name, inDefi: true, protocol: "Aave v4", source: "aave-v4" })),
        });
      }
      checks.push({ label, status: "ok" });
    } catch (e) {
      checks.push({ label, status: "error", error: String(e.message ?? e) });
    }
  }
  return { positions, checks };
}

// --- Morpho (vaults y mercados) ---------------------------------------------
export async function fetchMorphoPositions(address) {
  // Esquema verificado contra blue-api.morpho.org el 2026-12-18:
  // las cantidades viven en state{} y el mercado se identifica por marketId.
  const query = `query($address:String!){userByAddress(address:$address){
    vaultPositions{state{shares assets assetsUsd} vault{name symbol chain{id} asset{symbol address decimals}}}
    marketPositions{state{supplyAssets supplyAssetsUsd} market{marketId loanAsset{symbol address decimals} collateralAsset{symbol} morphoBlue{chain{id}}}}
  }}`;
  const data = await fetchJson("https://blue-api.morpho.org/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables: { address } }),
  });
  const user = data.data?.userByAddress;
  if (!user) return [];
  const positions = [];
  for (const vp of user.vaultPositions ?? []) {
    const chainId = Number(vp.vault?.chain?.id);
    const asset = vp.vault?.asset;
    if (!asset || !vp.state?.assets) continue;
    const amount = Number(vp.state.assets) / 10 ** (asset.decimals ?? 18);
    if (!amount) continue;
    positions.push({
      positionId: `morpho-vault:${chainId}:${vp.vault.symbol}:${asset.address}`,
      protocol: `Morpho · ${vp.vault.name ?? vp.vault.symbol}`,
      chainId,
      chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
      detail: "Vault ERC-4626 · subyacente canjeable",
      source: "morpho",
      tokens: [{
        chainId, chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
        contract: asset.address?.toLowerCase() ?? null, symbol: asset.symbol,
        name: asset.symbol, amount, decimals: asset.decimals ?? 18,
        valueUsdHint: typeof vp.state.assetsUsd === "number" ? vp.state.assetsUsd : null,
        inDefi: true, protocol: "Morpho", source: "morpho",
      }],
    });
  }
  for (const mp of user.marketPositions ?? []) {
    const chainId = Number(mp.market?.morphoBlue?.chain?.id);
    const asset = mp.market?.loanAsset;
    if (!asset || !mp.state?.supplyAssets) continue;
    const amount = Number(mp.state.supplyAssets) / 10 ** (asset.decimals ?? 18);
    if (!amount) continue;
    positions.push({
      positionId: `morpho-market:${mp.market.marketId}`,
      protocol: "Morpho Blue",
      chainId,
      chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
      detail: `Mercado ${asset.symbol}/${mp.market?.collateralAsset?.symbol ?? "?"}`,
      source: "morpho",
      tokens: [{
        chainId, chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
        contract: asset.address?.toLowerCase() ?? null, symbol: asset.symbol,
        name: asset.symbol, amount, decimals: asset.decimals ?? 18,
        valueUsdHint: typeof mp.state.supplyAssetsUsd === "number" ? mp.state.supplyAssetsUsd : null,
        inDefi: true, protocol: "Morpho Blue", source: "morpho",
      }],
    });
  }
  return positions;
}

// --- Solana y Bitcoin --------------------------------------------------------
export async function fetchSolanaBalances(address) {
  const rpc = "https://solana-rpc.publicnode.com";
  const legs = [];
  const balance = await rpcCall(rpc, "getBalance", [address]);
  const sol = (balance?.value ?? 0) / 1e9;
  if (sol > 0) {
    legs.push({
      chainId: SOLANA_CHAIN_ID, chainName: "Solana", contract: null,
      symbol: "SOL", name: "Solana", amount: sol, decimals: 9,
      inDefi: false, protocol: null, source: "solana",
    });
  }
  const tokenAccounts = await rpcCall(rpc, "getTokenAccountsByOwner", [
    address,
    { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" },
    { encoding: "jsonParsed" },
  ]);
  for (const acc of tokenAccounts?.value ?? []) {
    const info = acc.account?.data?.parsed?.info;
    const amount = info?.tokenAmount?.uiAmount ?? 0;
    if (!amount) continue;
    legs.push({
      chainId: SOLANA_CHAIN_ID, chainName: "Solana", contract: info.mint,
      symbol: info.mint.slice(0, 4) + "…", name: "Token SPL", amount,
      decimals: info.tokenAmount.decimals, inDefi: false, protocol: null, source: "solana",
    });
  }
  return legs;
}

export async function fetchBtcBalance(address) {
  const data = await fetchJson(`https://mempool.space/api/address/${address}`);
  const sats = (data.chain_stats?.funded_txo_sum ?? 0) - (data.chain_stats?.spent_txo_sum ?? 0);
  if (!sats) return [];
  return [{
    chainId: BTC_CHAIN_ID, chainName: "Bitcoin", contract: null,
    symbol: "BTC", name: "Bitcoin", amount: sats / 1e8, decimals: 8,
    inDefi: false, protocol: null, source: "bitcoin",
  }];
}

// --- Orquestación de una wallet ----------------------------------------------
/**
 * Lee una wallet completa. Devuelve patas valoradas y clasificadas,
 * posiciones DeFi y el estado honesto de cada fuente. Lo que no se pudo
 * leer queda en checks como error/parcial; el llamante conserva la foto
 * anterior de esa fuente (mergeDefiRefresh en core.js).
 */
export async function readWallet(wallet) {
  const checks = [];
  let balanceLegs = [];
  let defiPositions = [];

  if (wallet.kind === "evm") {
    const [balances, aave, morpho] = await Promise.allSettled([
      fetchEvmBalances(wallet.address),
      fetchAaveV4Positions(wallet.address),
      fetchMorphoPositions(wallet.address),
    ]);
    if (balances.status === "fulfilled") {
      balanceLegs = balances.value;
      checks.push({ label: "Saldos multichain (LI.FI)", status: "ok" });
    } else {
      checks.push({ label: "Saldos multichain (LI.FI)", status: "error", error: String(balances.reason?.message ?? balances.reason) });
    }
    if (aave.status === "fulfilled") {
      defiPositions.push(...aave.value.positions);
      checks.push(...aave.value.checks);
    } else {
      checks.push({ label: "Aave v4", status: "error", error: String(aave.reason?.message ?? aave.reason) });
    }
    if (morpho.status === "fulfilled") {
      defiPositions.push(...morpho.value);
      checks.push({ label: "Morpho", status: "ok" });
    } else {
      checks.push({ label: "Morpho", status: "error", error: String(morpho.reason?.message ?? morpho.reason) });
    }
  } else if (wallet.kind === "solana") {
    try {
      balanceLegs = await fetchSolanaBalances(wallet.address);
      checks.push({ label: "Solana", status: "ok" });
    } catch (e) {
      checks.push({ label: "Solana", status: "error", error: String(e.message ?? e) });
    }
  } else if (wallet.kind === "btc") {
    try {
      balanceLegs = await fetchBtcBalance(wallet.address);
      checks.push({ label: "Bitcoin", status: "ok" });
    } catch (e) {
      checks.push({ label: "Bitcoin", status: "error", error: String(e.message ?? e) });
    }
  }

  // Precios y clasificación de todas las patas (saldos + DeFi).
  const defiLegs = defiPositions.flatMap((p) => p.tokens);
  let priceMap = new Map();
  let keyOf = () => null;
  try {
    ({ prices: priceMap, keyOf } = await fetchPrices([...balanceLegs, ...defiLegs]));
    checks.push({ label: "Precios (DefiLlama)", status: "ok" });
  } catch (e) {
    checks.push({ label: "Precios (DefiLlama)", status: "partial", error: String(e.message ?? e) });
  }

  const valueLeg = (leg) => {
    const key = keyOf(leg);
    const fromLlama = key ? priceMap.get(key)?.price : null;
    const priceUsd = fromLlama ?? leg.priceUsd ?? (leg.valueUsdHint != null && leg.amount ? leg.valueUsdHint / leg.amount : null);
    const classification = classifyAsset({
      chainId: leg.chainId, contract: leg.contract, symbol: leg.symbol,
      name: leg.name, priceUsd, tags: leg.tags, verified: leg.verified,
      logoUrl: leg.logoUrl,
    });
    return {
      ...leg,
      priceUsd: priceUsd ?? null,
      valueCents: priceUsd == null ? null : Math.round(leg.amount * priceUsd * 100),
      category: classification.category,
      issuer: classification.issuer,
      reviewReason: priceUsd == null
        ? "Activo detectado pendiente de valoración: sin precio verificable."
        : classification.reviewReason,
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
