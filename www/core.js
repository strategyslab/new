// Núcleo puro de integridad (reconstruido desde cero con la cara de billetera
// y las reglas de datos del Panel Reserva Estratégica por debajo).
export const ZERO = '0x0000000000000000000000000000000000000000';
export const NATIVE_PSEUDO = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';
export const SOL = 1151111081099710;
export const BTC_CHAIN = 20000000000001;
export const DEFAULT_MILESTONES = [1,5,10,25,50,100,250,500,750,1000,2500,3750,5000,7500,10000,11250,12500,15000];

// Registro verificado: clave "chainId:contrato" -> categoría + emisor.
// Clasificar SOLO por contrato+red+emisor; nunca por símbolo.
const V = (cat, issuer, list) => list.trim().split(/\s+/).map(k => [k.toLowerCase(), { cat, issuer }]);
export const VERIFIED = Object.fromEntries([
  ...V('Stablecoins','Circle', `${SOL}:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v 1:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48 8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913 42161:0xaf88d065e77c8cc2239327c5edb3a432268e5831 10:0x0b2c639c533813f4aa9d7837caf62653d097ff85 137:0x3c499c542cef5e3811e1192ce70d8cc03d5c3359 56:0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d 143:0x754704bc059f8c67012fed69bc8a327a5aafb603 146:0x29219dd400f2bf60e5a23d13be72b486d4038894 25:0x3d7f2c478aafdb65542bcb44bceec05849999d2d`),
  ...V('Stablecoins','Tether', `1:0xdac17f958d2ee523a2206206994597c13d831ec7 42161:0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9 10:0x94b008aa00579c1307b0ef2c499ad98a8ce58e58 56:0x55d398326f99059ff775485246999027b3197955 137:0xc2132d05d31c914a87c6611c10748aeb04b58e8f`),
  ...V('Stablecoins','Circle EURC', '480:0x1c60ba0a0ed1019e8eb035e6daf4155a5ce2380b'),
  ...V('Stablecoins','Ripio', '480:0x0dc4f92879b7670e5f4e4e6e3c801d229129d90d'),
  ...V('Criptomonedas','Worldcoin', '480:0x2cfc85d8e48f8eab294be644d9e25c3030863003'),
  // Memecoins verificadas por contrato+red (plataformas oficiales vía CoinGecko).
  ...V('Memecoins','Bonk', `${SOL}:DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 1:0x1151cb3d861920e07a38e03eead12c32178567f6 56:0xa697e272a73744b343528c3bc4702f2565b2f422`),
  ...V('Memecoins','Pepe', '1:0x6982508145454ce325ddbe47a25d4ec3d2311933 56:0x25d887ce7a35172c62febfd67a1856f20faebb00'),
  ...V('Memecoins','Shiba Inu', '1:0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce'),
  ...V('Memecoins','Floki', '1:0xcf0c122c6b73ff809c693db761e7baebe62b6a2e 56:0xfb5b838b6cfeedc2873ab27866079ac55363d37e'),
  ...V('Memecoins','dogwifhat', `${SOL}:EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm`),
  ...V('Memecoins','Popcat', `${SOL}:7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr`),
  ...V('Criptomonedas','Coinbase', '8453:0xcb585250f852c6c6bf90434ab21a00f02833a4af'),
  ...V('Criptomonedas','Fastlane', '143:0x1b68626dca36c7fe922fd2d55e4f631d962de19c'),
  ...V('Criptomonedas','Pendle', '143:0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13'),
  ...V('Metales','Tether Gold', '143:0x01bff41798a0bcf287b996046ca68b395dbc1071 1:0x68749665ff8d2d112fa859aa293f07a622782f38'),
  ...V('Metales','Paxos Gold', '1:0x45804880de22913dafe09f4980848ece6ecbaf78'),
  ...V('Acciones tokenizadas','xStocks', '143:0x8ad3c73f833d3f9a523ab01476625f269aeb7cf0 143:0x68fa48b1c2fe52b3d776e1953e0e782b5044ce28 143:0x909369940f22dc1c143ac78753a33f41597138b1 143:0xc845b2894dbddd03858fd2d643b4ef725fe0849d 143:0xa8ddb5cd96b5222afe198316e9a57caa642850d5 1:0xc845b2894dbddd03858fd2d643b4ef725fe0849d'),
  ...V('Acciones tokenizadas','Coinbase Tokenized Equities', '8453:0xb20000000000000000000016e38fd364d271ba28 8453:0xb200000000000000000000c2e324d24d7eecd1fb'),
  // Cronos: Earn/staking líquido y DeFi verificados on-chain (Blockscout + RPC).
  ...V('Criptomonedas','Veno Finance', '25:0x9fae23a2700feecd5b93e43fdbc03c76aa7c08a6 25:0x21179329c1dcfd36ffE0862cca2c7e85538cca07 25:0xb4be51216f4926ab09ddf4e64bc20f499fd6ca95'),
  ...V('Criptomonedas','VVS Finance', '25:0x2d03bece6747adc00e1a131bba1469c15fd11e03'),
  // Liquid staking verificado: se desenvuelve a su subyacente (POL/ETH);
  // si la lectura falla, al menos clasifica en Cripto, nunca en revisión.
  ...V('Criptomonedas','Stader', '137:0xfa68fb4628dff1028cfec22b4162fccd0d45efb6 1:0xf03a7eb46d01d9ecaa104558c732cf82f6b6b645'),
  ...V('Criptomonedas','Lido', '1:0xae7ab96520de3a18e5e111b5eaab095312d7fe84 1:0x7f39c581f595b34c974185706c954d2c7a57ab9'),
  ...V('Criptomonedas','Rocket Pool', '1:0xae78736cd615f374d3085123a210448e74fc6393'),
  ...V('Criptomonedas','Coinbase', '1:0xbe9895146f7af43049ca1c1ae358b0541ea49704'),
]);

// Equivalencia económica verificada (mismo activo, otra red/forma).
export const SAME = {
  '8453:0x311935cd80b76769bf2ecc9d8ab7635b2139cf82': 'SOL',
  '143:0xee8c0e9f1bffb4eb878d8f15f368a02a35481242': 'ETH',
  '8453:0x4200000000000000000000000000000000000006': 'ETH',
  '1:0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2': 'ETH',
  '8453:0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf': 'BTC',
  '143:0xd18b7ec58cdf4876f6afebd3ed1730e4ce10414b': 'BTC',
  '143:0x3bd359c1119da7da1d913d1c4d2b7c461115433a': 'MON',
  '143:0xea17e5a9efebf1477db45082d67010e2245217f1': 'SOL',
};

export function checkInput(s) {
  s = String(s ?? '').trim();
  const words = s.split(/\s+/).filter(Boolean).length;
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(s) || /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(s) ||
      /^[5KL][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(s) || /^[xyzt]prv[1-9A-HJ-NP-Za-km-z]{100,}/.test(s) ||
      [12,15,18,21,24].includes(words))
    return { ok:false, secret:true, error:'Esto parece una clave privada o frase semilla. No la compartas nunca. No se ha guardado.' };
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) return { ok:true, address:s.toLowerCase(), kind:'evm' };
  if (/^bc1[ac-hj-np-z02-9]{11,71}$/i.test(s)) return { ok:true, address:s.toLowerCase(), kind:'btc' };
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return { ok:true, address:s, kind:'sol' };
  return { ok:false, error:'Introduce una dirección pública EVM, Solana o Bitcoin (bc1…).' };
}

// Identidad estable de posición: LP por NFT, resto por red+contrato+vía.
export function positionId(t) {
  if (t.nftId != null) return `lp:${t.chainId}:${String(t.contract).toLowerCase()}:${t.nftId}`;
  return `${t.chainId}:${String(t.contract).toLowerCase()}:${t.via || ''}`;
}

// ---------- Integridad v33: duplicados, falsos e infinito ----------
// Una misma posición económica puede llegar por varias fuentes (agregador,
// descubrimiento on-chain, lector de protocolo, shares desenvueltas). Antes
// solo se deduplicaba si la cantidad era idéntica al wei: dos lecturas del
// mismo saldo con cantidades ligeramente distintas (o la misma posición
// Morpho vista como subyacente y como share desenvuelta) sumaban dos veces.
// Ahora la identidad es económica: wallet + share/vault/NFT/reserva/validador
// o, para tokens en wallet, wallet+red+contrato. Posiciones realmente
// distintas (dos vaults del mismo subyacente, dos validadores, LP y wallet)
// tienen identidad distinta y siguen sumando.
const PROTECTED_SYMBOLS = new Set(['BTC','WBTC','CBBTC','ETH','WETH','SOL','WSOL','USDC','USDT','DAI','EURC','WLD','MON','WMON','POL','MATIC','BNB','AVAX','XRP','ADA','DOGE','LINK','TRX','LTC','NEAR','SUI','CRO','LCRO','SHIB','PEPE','BONK','FLOKI','WIF','POPCAT','XAUt','XAUT0','PAXG','NVDAX','TSLAX','SPCXX','ANTX','ANTC','AAPLC','SHMON','MATICX','STETH','WSTETH','RETH','CBETH']);
export function finiteQty(t) {
  const dec = Number(t?.decimals);
  if (!Number.isInteger(dec) || dec < 0 || dec > 36) return null;
  const raw = String(t?.amount ?? '');
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const qty = Number(raw) / 10 ** dec;
  return isFinite(qty) && qty > 0 && qty <= 1e21 ? qty : null;
}
export function finitePrice(v) {
  const p = Number(v);
  return isFinite(p) && p > 0 && p <= 1e9 ? p : null;
}
export function isFakeToken(t) {
  const contract = String(t?.contract || '').toLowerCase();
  const key = t?.chainId + ':' + contract;
  const known = contract === ZERO || !!SAME[key] || !!VERIFIED[key] || !!t?.shareContract || !!t?.vault;
  if (known) return false;
  const status = String(t?.verificationStatus || '').toLowerCase();
  const rep = String(t?.reputation || '').toLowerCase();
  if (['flagged','deny','denied','scam','spam','malicious'].includes(status)) return true;
  if (['scam','spam','malicious'].includes(rep)) return true;
  // Clon de símbolo conocido en contrato no verificado: fuera, aunque una
  // fuente le ponga precio. La identidad manda el contrato+red+emisor.
  const sym = String(t?.symbol || '').trim().toUpperCase();
  if (PROTECTED_SYMBOLS.has(sym) && status !== 'verified' && rep !== 'ok') return true;
  return false;
}
export function economicId(w, t) {
  const wallet = String(w?.address || w?.label || '').toLowerCase();
  const contract = t.chainId === SOL ? String(t.contract) : String(t.contract).toLowerCase();
  if (t.nftId != null) return `${wallet}|lp:${t.chainId}:${contract}:${t.nftId}`;
  if (t.shareContract) return `${wallet}|share:${t.chainId}:${String(t.shareContract).toLowerCase()}`;
  if (t.vault) return `${wallet}|share:${t.chainId}:${String(t.vault).toLowerCase()}`;
  if (t.reserve != null) return `${wallet}|aave:${t.chainId}:${contract}:${t.reserve}`;
  if (/Staking, validador|Recompensas/.test(t.via || ''))
    return `${wallet}|stake:${t.chainId}:${contract}:${t.via}`;
  return `${wallet}|wallet:${t.chainId}:${contract}`;
}
const sourceRank = t => t.vault || t.reserve != null || t.nftId != null ? 5
  : t.shareContract ? 4 : t.source === 'direct' ? 3 : t.listed ? 2 : 1;
export function dedupePositions(wallets) {
  const byId = new Map();
  for (const w of wallets || []) {
    if (w.counting === false) continue;
    // Origen explícito: Resumen separa En wallet / En DeFi por la posición
    // real, no solo por el texto `via` (una posición de protocolo sin via
    // caía en wallet y el desglose no cuadraba con Activos+DeFi).
    const defiExtra = new Set(['monad','sonic','aave','vaults','uniswap']);
    const all = [
      ...(w.tokens || []).map(t => [t, false]),
      ...(w.defi || []).map(t => [t, true]),
      ...Object.entries(w.extra || {}).flatMap(([k, list]) =>
        (list || []).map(t => [t, defiExtra.has(k)])),
    ];
    for (const [t, originDefi] of all) {
      if (!t || isFakeToken(t) || finiteQty(t) == null) continue;
      const defi = originDefi || !!(t.via || t.shareContract || t.vault
        || t.reserve != null || t.nftId != null || t.reward);
      const id = economicId(w, t), prev = byId.get(id);
      if (!prev || sourceRank(t) > sourceRank(prev.t)
          || (sourceRank(t) === sourceRank(prev.t) && finiteQty(t) > finiteQty(prev.t)))
        byId.set(id, { w, t, defi });
    }
  }
  let list = [...byId.values()];
  // Aave directo (reserva) vs aToken desenvuelto (share): misma posición si
  // red+contrato coinciden y la cantidad es la misma salvo redondeo/tiempo.
  list = list.filter(({ w, t }) => {
    if (!t.shareContract || !/Aave/i.test(t.via || '')) return true;
    return !list.some(({ w: w2, t: o }) => o !== t && o.reserve != null
      && String(w2.address || w2.label) === String(w.address || w.label)
      && o.chainId === t.chainId
      && String(o.contract).toLowerCase() === String(t.contract).toLowerCase()
      && Math.abs(finiteQty(o) - finiteQty(t)) <= Math.max(finiteQty(o), finiteQty(t)) * 0.05);
  });
  return list;
}

// wallets: [{label,counting,tokens:[],defi:[],extra:{fuente:[]}}]
// prices: {"chainId:contrato": precioUSD}
export function aggregate(wallets, prices = {}) {
  const map = new Map(); let missing = 0;
  for (const { w, t, defi } of dedupePositions(wallets)) {
      const contract = t.chainId === SOL ? String(t.contract) : String(t.contract).toLowerCase();
      const key = t.chainId + ':' + contract.toLowerCase();
      const native = contract.toLowerCase() === ZERO;
      const same = SAME[key];
      const verified = VERIFIED[key];
      const qty = finiteQty(t);
      if (qty == null) continue;
      // shMON y Pendle YT: tarjetas propias, nunca fusionadas con MON.
      const ownCard = contract.toLowerCase() === '0x1b68626dca36c7fe922fd2d55e4f631d962de19c' || /YT/i.test(t.symbol || '');
      const id = ownCard ? key : same ? 'native:' + same : native ? 'native:' + t.symbol
        : verified ? verified.issuer + ':' + t.symbol : key;
      const known = native || !!same || !!verified;
      const price = finitePrice(prices[key]);
      // Solo suma con precio finito y fuente de confianza: activo verificado
      // por contrato, posición DeFi verificada on-chain (share/vault/reserva/
      // NFT) o token listado verificado. Un falso/clon ya salió en
      // dedupePositions; lo legítimo sin verificar queda en revisión sin
      // inflar el patrimonio.
      const trusted = known || t.listed || t.shareContract || t.vault || t.reserve != null || t.nftId != null;
      const rawValue = price != null && trusted ? qty * price : 0;
      const priced = isFinite(rawValue) && rawValue > 0 && rawValue <= 1e12;
      const value = priced ? rawValue : 0;
      const a = map.get(id) || {
        id, symbol: same || t.symbol, name: t.name || '', logo: t.logo || '',
        cat: native || same ? 'Criptomonedas' : verified ? verified.cat : trusted ? 'Criptomonedas' : 'Pendiente de revisión',
        issuer: verified?.issuer || '', qty: 0, value: 0, unpriced: false, places: [],
        cost: t.cost ?? null,
      };
      if (!a.logo && t.logo) a.logo = t.logo;
      a.qty += qty;
      const earnedRaw = t.earned && priced ? Number(t.earned) / 10 ** t.decimals * price : 0;
      a.places.push({ wallet: w.label, chainId: t.chainId, contract, via: t.via || '', qty, defi: !!defi,
        value, reward: !!t.reward, since: t.since,
        earned: isFinite(earnedRaw) && earnedRaw > 0 ? earnedRaw : 0,
        cost: t.cost ?? null });
      if (priced) a.value += value;
      else { a.unpriced = true; if (known || t.listed) missing++; }
      map.set(id, a);
  }
  const assets = [...map.values()]
    .filter(a => isFinite(a.qty) && isFinite(a.value))
    .sort((a, b) => b.value - a.value);
  const places = assets.flatMap(a => a.places);
  const totalRaw = assets.reduce((s, a) => s + a.value, 0);
  const total = isFinite(totalRaw) && totalRaw <= 1e12 ? totalRaw : 0;
  const cats = {};
  for (const a of assets) if (a.value) cats[a.cat] = (cats[a.cat] || 0) + a.value;
  const finiteSum = list => { const v = list.reduce((n, p) => n + p, 0); return isFinite(v) ? v : 0; };
  const defiTotal = finiteSum(places.filter(p => p.defi).map(p => p.value));
  const walletTotal = finiteSum(places.filter(p => !p.defi).map(p => p.value));
  return {
    assets, total, walletTotal, defiTotal, missing,
    earned: finiteSum(places.map(p => p.earned)),
    pending: finiteSum(places.filter(p => p.reward).map(p => p.value)),
    categories: Object.entries(cats).filter(([,v]) => isFinite(v)).sort((a, b) => b[1] - a[1]),
  };
}

export function milestones(total, list = DEFAULT_MILESTONES, done = {}, now = new Date().toISOString()) {
  const sorted = [...list].sort((a, b) => a - b);
  const d = { ...done };
  for (const m of sorted) if (total >= m && !d[m]) d[m] = now;
  const next = sorted.find(m => m > total);
  return { done: d, next, progress: next ? total / next : 1 };
}

// Coste de referencia: media ponderada por depósito; desconocido si falta algún precio.
export function referenceCost(deposits) {
  let qty = 0, cost = 0;
  for (const d of deposits || []) {
    if (!(d.qty > 0) || !(d.priceUsd > 0)) return { known: false, label: 'desconocido' };
    qty += d.qty; cost += d.qty * d.priceUsd;
  }
  if (!qty) return { known: false, label: 'desconocido' };
  return { known: true, qty, totalCost: cost, avgPrice: cost / qty };
}

// Snapshot solo con sincronización completa y live.
export function shouldSnapshot(diag) {
  const entries = Object.values(diag || {});
  return entries.length > 0 && entries.every(v => v.ok);
}

// Rendimiento de vault: solo crece si las shares no cambian.
export function trackYield(prev, shares, assets, now) {
  const a = BigInt(assets);
  if (!prev) return { sh: shares, as: String(a), earned: '0', since: now };
  if (prev.sh === shares) {
    const d = a - BigInt(prev.as);
    return { ...prev, as: String(a), earned: String(BigInt(prev.earned) + (d > 0n ? d : 0n)) };
  }
  return { ...prev, sh: shares, as: String(a) };
}

// Orden de bloques: respeta el orden guardado, añade los nuevos al final
// según el orden por defecto y descarta ids que ya no existen.
export function applyOrder(saved, defaults, available) {
  const ok = new Set(available);
  return [...(saved || []).filter(id => ok.has(id)),
    ...defaults.filter(id => ok.has(id) && !(saved || []).includes(id))];
}
export function moveItem(list, from, to) {
  const out = [...list];
  if (from < 0 || to < 0 || from >= out.length || to >= out.length) return out;
  out.splice(to, 0, out.splice(from, 1)[0]);
  return out;
}

// Gráfica desde la creación: serie de snapshots completos ordenada y sin
// duplicados de tiempo, desde el primero, terminando en el total actual.
// Sin ceros artificiales ni puntos inventados; variación desde el inicio.
export function chartSeries(snaps, current, now = Date.now(), acceptDrop = false) {
  // Serie por minutos desde la creación: un punto por minuto (el último de
  // cada minuto), sin futuros, sin ceros artificiales, terminando en el
  // total actual. Los huecos de lectura quedan como huecos, no se rellenan.
  const byMin = new Map();
  for (const x of snaps || []) {
    if (!x || !(x.t > 0) || !isFinite(x.v) || !(x.v >= 0) || x.v > 1e12 || x.t > now + 60000) continue;
    const m = Math.floor(x.t / 60000) * 60000, prev = byMin.get(m);
    if (!prev || x.t >= prev.t) byMin.set(m, { t: x.t, v: x.v });
  }
  const pts = [...byMin.values()].sort((a,b) => a.t - b.t);
  if (isFinite(current) && current > 0 && current <= 1e12) { // el último punto es SIEMPRE el patrimonio real leído ahora
    const m = Math.floor(now / 60000) * 60000, last = pts.at(-1);
    if (last && Math.floor(last.t / 60000) * 60000 === m) last.v = current, last.t = now, last.live = true;
    else if (!last || Math.abs(last.v - current) > 1e-9 || now - last.t >= 60000)
      pts.push({ t: now, v: current, live: true });
  }
  if (!pts.length) return { pts, change: 0, pct: 0, since: null };
  const d = pts.at(-1).v - pts[0].v;
  const pct = pts[0].v > 0 ? d / pts[0].v * 100 : 0;
  return { pts, change: isFinite(d) ? d : 0, pct: isFinite(pct) ? pct : 0, since: pts[0].t };
}
// Lectura por minuto para la gráfica: se guarda cada refresco con total
// válido, salvo caídas bruscas por fuente caída (foto parcial que
// infravalora), que se descartan para no dibujar un desplome falso.
export function recordReading(readings, total, now, sig, complete) {
  const list = (readings || []).filter(x => x && x.sig === sig);
  if (!isFinite(total) || !(total > 0) || total > 1e12) return list.filter(x => isFinite(x.v) && x.v <= 1e12);
  const last = list.at(-1);
  if (!complete && last && total < last.v * 0.5) return list;
  const m = Math.floor(now / 60000) * 60000;
  const out = list.filter(x => Math.floor(x.t / 60000) * 60000 !== m);
  out.push({ t: now, v: total, sig, complete: !!complete });
  return out.slice(-43200);
}
// Widget BTC/ETH: completo y lo que falta, en activo y en dólares.
export function widgetInfo(qty, goal, price) {
  const left = Math.max(0, goal - qty);
  return { qty, goal, left, done: left === 0, pct: goal ? Math.min(100, qty / goal * 100) : 0,
    value: price > 0 ? qty * price : null, leftUsd: price > 0 ? left * price : null };
}

// ---------- Historial blockchain ----------
// Normaliza movimientos de exploradores (Blockscout) y RPC a una forma única,
// deduplicada por red+hash+índice. Nunca inventa importes: sin dato, null.
export function classifyMove(m, me) {
  const a = String(me || '').toLowerCase();
  const from = String(m.from || '').toLowerCase(), to = String(m.to || '').toLowerCase();
  if (m.kind === 'fee') return 'Comisión';
  if (from === a && to === a) return 'Propio';
  if (m.contract && from === a) return 'Salida DeFi/token';
  if (m.contract && to === a) return 'Entrada DeFi/token';
  if (to === a) return 'Depósito';
  if (from === a) return 'Retiro';
  return 'Movimiento';
}
export function dedupeHistory(list) {
  const seen = new Map();
  for (const m of list || []) {
    if (!m || !m.hash) continue;
    const k = m.chainId + ':' + String(m.hash).toLowerCase() + ':' + (m.logIndex ?? m.kind ?? '');
    if (!seen.has(k)) seen.set(k, m);
  }
  return [...seen.values()].sort((a, b) => (b.t || 0) - (a.t || 0));
}
// Precio de Cronos desde Blockscout (exchange_rate) cuando DefiLlama/LI.FI no
// lo dan (p. ej. VVS): solo si es un número positivo verificable.
export function blockscoutPrice(token) {
  const p = Number(token?.exchange_rate);
  return p > 0 ? p : null;
}

// ---------- Precios / Mercado (CoinGecko) ----------
// Activos más conocidos e importantes, por id de CoinGecko. Solo se
// normaliza lo que la fuente da: dato ausente = null, nunca inventado.
export const MARKET_IDS = ['bitcoin','ethereum','tether','binancecoin','solana','ripple',
  'usd-coin','dogecoin','cardano','tron','chainlink','avalanche-2','sui','near','litecoin',
  'uniswap','aave','crypto-com-chain','monad','tether-gold'];
// v21: Precios pagina el top de CoinGecko (100 por página, cargar más);
// normalizeMarket acepta cualquier activo que la fuente devuelva con precio.
const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
export function normalizeMarket(rows) {
  if (!Array.isArray(rows)) return [];
  const seen = new Set(), out = [];
  for (const r of rows) {
    if (!r || !r.id || seen.has(r.id)) continue;
    const price = num(r.current_price);
    if (!(price > 0)) continue;
    seen.add(r.id);
    out.push({ id:r.id, symbol:String(r.symbol || '').toUpperCase(), name:String(r.name || r.id),
      image: /^https:\/\//.test(r.image || '') ? r.image : '',
      price, rank: num(r.market_cap_rank), mcap: num(r.market_cap), volume: num(r.total_volume),
      chg24: num(r.price_change_percentage_24h_in_currency ?? r.price_change_percentage_24h),
      chg7: num(r.price_change_percentage_7d_in_currency),
      high24: num(r.high_24h), low24: num(r.low_24h),
      ath: num(r.ath), spark: Array.isArray(r.sparkline_in_7d?.price)
        ? r.sparkline_in_7d.price.filter(v => v > 0) : [] });
  }
  return out.sort((a,b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
}
export function sortMarket(rows, key) {
  const k = { cap:'mcap', precio:'price', '24h':'chg24', '7d':'chg7', volumen:'volume' }[key] || 'mcap';
  return [...(rows || [])].sort((a,b) => (b[k] ?? -Infinity) - (a[k] ?? -Infinity)
    || (a.rank ?? 1e9) - (b.rank ?? 1e9));
}

// Detalle de activo: serie de precios (market_chart) y velas OHLC de
// CoinGecko, normalizadas sin inventar: punto inválido fuera, ordenadas.
export function normalizeChart(d) {
  const pts = (Array.isArray(d?.prices) ? d.prices : [])
    .filter(p => Array.isArray(p) && p[0] > 0 && p[1] > 0)
    .map(p => ({ t: p[0], v: p[1] })).sort((a,b) => a.t - b.t);
  const vol = (Array.isArray(d?.total_volumes) ? d.total_volumes : [])
    .filter(p => Array.isArray(p) && p[0] > 0 && p[1] >= 0)
    .map(p => ({ t: p[0], v: p[1] })).sort((a,b) => a.t - b.t);
  return { pts, vol };
}
export function normalizeOhlc(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(r => Array.isArray(r) && r.length >= 5 && r[0] > 0 && r.slice(1,5).every(v => v > 0))
    .map(r => ({ t:r[0], o:r[1], h:r[2], l:r[3], c:r[4] }))
    .sort((a,b) => a.t - b.t);
}
// Composición objetivo v21: sin Altcoins, con Memecoins. Migra el objetivo
// guardado (alt -> meme) sin perder lo que el usuario ya ajustó.
export const TARGET_KEYS = ['BTC','oro','acciones','stable','meme'];
export function migrateTarget(t) {
  const out = { BTC:20, oro:20, acciones:20, stable:20, meme:20 };
  if (t && typeof t === 'object') {
    for (const k of TARGET_KEYS) if (t[k] != null && isFinite(+t[k])) out[k] = +t[k];
    if (t.meme == null && t.alt != null && isFinite(+t.alt)) out.meme = +t.alt;
  }
  return out;
}

// Rangos de la gráfica principal. filterRange no inventa puntos: recorta la
// serie real al rango y conserva el último punto anterior como ancla solo si
// ya había lecturas antes del rango (para que la línea arranque en el borde
// con un valor real, no interpolado).
export const CHART_RANGES = [['1h','1H',3600e3],['1d','1D',86400e3],['1s','1S',604800e3],
  ['1m','1M',2592000e3],['1a','1A',31536000e3],['max','Máx',Infinity]];
export function filterRange(pts, range, now = Date.now()) {
  const ms = (CHART_RANGES.find(r => r[0] === range) || CHART_RANGES.at(-1))[2];
  const list = [...(pts || [])].filter(p => p && p.t > 0 && isFinite(p.v) && p.v >= 0 && p.v <= 1e12).sort((a,b) => a.t - b.t);
  if (!isFinite(ms)) return list;
  const from = now - ms, inside = list.filter(p => p.t >= from);
  const before = list.filter(p => p.t < from).at(-1);
  return before && inside.length ? [{ ...before, t: from, anchor: true }, ...inside] : inside;
}
export function rangeChange(pts) {
  if (!pts || pts.length < 2) return { change: 0, pct: 0 };
  const d = pts.at(-1).v - pts[0].v;
  const pct = pts[0].v > 0 ? d / pts[0].v * 100 : 0;
  return { change: isFinite(d) ? d : 0, pct: isFinite(pct) ? pct : 0 };
}

// Datos para Lightweight Charts: la librería exige tiempos en segundos,
// estrictamente ascendentes y sin duplicados, y valores finitos. Una sola
// lectura corrupta (NaN, duplicada, futura) hacía fallar setData y dejaba
// la gráfica en blanco. Se sanea aquí, testeable, sin inventar puntos.
export function lwData(pts, now = Date.now()) {
  const seen = new Map();
  for (const x of pts || []) {
    if (!x) continue;
    const t = Math.floor(+x.t / 1000), v = +x.v;
    if (!(t > 0) || !isFinite(v) || v < 0 || v > 1e12 || t * 1000 > now + 120000) continue;
    seen.set(t, v);
  }
  let out = [...seen.entries()].sort((a, b) => a[0] - b[0])
    .map(([time, value]) => ({ time, value }));
  if (out.length > 2000) { // muestreo uniforme conservando primero/último
    const step = (out.length - 1) / 1999, keep = [];
    for (let i = 0; i < 2000; i++) keep.push(out[Math.round(i * step)]);
    out = [...new Map(keep.map(p => [p.time, p])).values()];
  }
  return out;
}
export function lwCandles(list, now = Date.now()) {
  const seen = new Map();
  for (const c of list || []) {
    if (!c) continue;
    const time = Math.floor(+c.t / 1000);
    const [open, high, low, close] = [+c.o, +c.h, +c.l, +c.c];
    if (!(time > 0) || time * 1000 > now + 120000) continue;
    if (![open, high, low, close].every(v => isFinite(v) && v > 0)) continue;
    seen.set(time, { time, open, high: Math.max(high, open, close),
      low: Math.min(low, open, close), close });
  }
  return [...seen.values()].sort((a, b) => a.time - b.time);
}

// ---------- Gráfica desde la blockchain (v27) ----------
// La gráfica principal ya no nace con la app: se reconstruye el patrimonio
// en instantes pasados con saldos históricos on-chain (archivo RPC por
// bloque, transacciones Solana/Bitcoin) y precios históricos verificables
// (DefiLlama). Aquí va la matemática pura y testeable; la red vive en la
// interfaz. Nunca se inventa un punto: saldo o precio sin fuente = hueco
// declarado en la cobertura, no un cero ni un relleno.
export const HIST_SPEC = {
  '1h': { step: 300e3, points: 13, period: '5m' },
  '1d': { step: 3600e3, points: 25, period: '1h' },
  '1s': { step: 21600e3, points: 29, period: '6h' },
  '1m': { step: 86400e3, points: 31, period: '1d' },
  '1a': { step: 604800e3, points: 53, period: '1w' },
  // Máx: semanal el último año y mensual hasta 10 años atrás; precios
  // semanales de DefiLlama para todo el tramo.
  max: { step: 604800e3, points: 53, period: '1w', span: 530 },
};
export function histGrid(range, now = Date.now()) {
  const spec = HIST_SPEC[range] || HIST_SPEC.max;
  const times = [];
  for (let i = spec.points - 1; i >= 0; i--) times.push(now - i * spec.step);
  if (range === 'max') {
    for (let m = 13; m <= 120; m++) times.push(now - m * 2592000e3);
  }
  return [...new Set(times)].sort((a, b) => a - b);
}
// Precio histórico más cercano sin pasarse de tolerancia: el último precio
// conocido en o antes de t (o el primero posterior si está muy cerca).
export function priceAt(series, t, tol) {
  const list = (series || []).filter(p => p && p.t > 0 && finitePrice(p.p) != null).sort((a, b) => a.t - b.t);
  if (!list.length) return null;
  let prev = null;
  for (const p of list) { if (p.t <= t) prev = p; else break; }
  if (prev && t - prev.t <= tol) return prev.p;
  const next = list.find(p => p.t > t);
  if (next && next.t - t <= tol / 2) return next.p;
  return null;
}
// Línea de tiempo de cantidad desde deltas de transacciones: se parte del
// saldo actual y se camina hacia atrás restando cada movimiento, así la
// cantidad en cualquier instante pasado sale de la blockchain.
export function qtyTimeline(currentQty, deltas) {
  const list = [...(deltas || [])].filter(d => d && d.t > 0 && isFinite(d.delta))
    .sort((a, b) => b.t - a.t);
  const changes = []; let q = currentQty;
  for (const d of list) { changes.push({ t: d.t, before: q - d.delta, after: q }); q -= d.delta; }
  return { startQty: q, changes: changes.reverse() };
}
export function qtyAt(timeline, t) {
  if (!timeline) return null;
  let q = timeline.startQty;
  for (const c of timeline.changes) { if (c.t <= t) q = c.after; else break; }
  return q;
}
// Serie reconstruida: times × holdings. balances: Map clave -> [cantidad|null]
// alineado con times; prices: Map clave -> [{t,p}]. Un holding sin saldo o
// sin precio en un instante no aporta ese instante (no se inventa) y baja
// la cobertura. El último punto es el patrimonio real leído ahora.
export function buildHistSeries(times, holdings, balances, prices, currentTotal, now = Date.now()) {
  const list = [...(times || [])].filter(t => isFinite(t) && t > 0 && t <= now).sort((a, b) => a - b);
  const step = list.length > 1 ? Math.max(...list.slice(1).map((t, i) => t - list[i])) : 86400e3;
  const tol = Math.max(step * 1.6, 3600e3);
  const pts = [], missing = new Set();
  let coveredNow = 0;
  for (const h of holdings || []) {
    const bal = balances?.get(h.key), px = prices?.get(h.key);
    const lastBal = bal ? [...bal].reverse().find(v => v != null) : null, lastPx = px?.length ? priceAt(px, now, Math.max(tol, 86400e3)) : null;
    if (lastBal != null && lastPx != null) coveredNow += h.valueNow || 0;
    else missing.add(h.symbol || h.key);
  }
  for (let i = 0; i < list.length; i++) {
    let v = 0, any = false;
    for (const h of holdings || []) {
      const q = balances?.get(h.key)?.[i];
      if (q == null || !isFinite(q) || !(q >= 0) || q > 1e21) continue;
      if (q === 0) { any = true; continue; }
      const p = priceAt(prices?.get(h.key), list[i], tol);
      if (p == null) continue;
      const add = q * p; if (!isFinite(add) || add > 1e12) continue; v += add; any = true;
    }
    if (any && isFinite(v) && v <= 1e12) pts.push({ t: list[i], v, chain: true });
  }
  // Fuera el tramo inicial todo a cero solo si después hay patrimonio: la
  // wallet aún no existía; se conserva un cero de arranque honesto.
  const firstNonZero = pts.findIndex(p => p.v > 0);
  const trimmed = firstNonZero > 0 ? pts.slice(firstNonZero - 1) : pts;
  if (isFinite(currentTotal) && currentTotal > 0 && currentTotal <= 1e12) {
    const last = trimmed.at(-1);
    if (last && now - last.t < 60000) { last.v = currentTotal; last.t = now; last.live = true; }
    else trimmed.push({ t: now, v: currentTotal, live: true });
  }
  const coverage = isFinite(currentTotal) && currentTotal > 0 && isFinite(coveredNow) ? Math.min(1, Math.max(0, coveredNow / currentTotal)) : 0;
  return { pts: trimmed, coverage, missing: [...missing],
    from: trimmed[0]?.t ?? null, partial: coverage < 0.995 || missing.size > 0 };
}


// ---------- Keccak-256 puro (para poolId de Uniswap v4 sin dependencias) ----------
const KECCAK_RC = [0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,
  0x000000000000808bn,0x0000000080000001n,0x8000000080008081n,0x8000000000008009n,
  0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,
  0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,
  0x8000000000008002n,0x8000000000000080n,0x000000000000800an,0x800000008000000an,
  0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n];
const KECCAK_ROT = [0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
const MASK64 = (1n << 64n) - 1n;
const rotl64 = (x, n) => n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK64;
export function keccak256(bytes) {
  const rate = 136, st = new Array(25).fill(0n);
  const msg = [...bytes, 0x01];
  while (msg.length % rate !== rate - 1) msg.push(0);
  msg.push(0x80);
  for (let off = 0; off < msg.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let j = 7; j >= 0; j--) lane = (lane << 8n) | BigInt(msg[off + i * 8 + j]);
      st[i] ^= lane;
    }
    for (let round = 0; round < 24; round++) {
      const c = [], d = [], b = new Array(25);
      for (let x = 0; x < 5; x++) c[x] = st[x] ^ st[x + 5] ^ st[x + 10] ^ st[x + 15] ^ st[x + 20];
      for (let x = 0; x < 5; x++) d[x] = c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) st[x + 5 * y] ^= d[x];
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++)
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(st[x + 5 * y], KECCAK_ROT[x + 5 * y]);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++)
        st[x + 5 * y] = b[x + 5 * y] ^ (~b[((x + 1) % 5) + 5 * y] & b[((x + 2) % 5) + 5 * y]) & MASK64;
      st[0] ^= KECCAK_RC[round];
    }
  }
  const out = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) out.push(Number((st[i] >> BigInt(j * 8)) & 0xffn));
  return out.map(x => x.toString(16).padStart(2, '0')).join('');
}
export const hexBytes = h => (String(h).replace(/^0x/, '').match(/../g) || []).map(x => parseInt(x, 16));

// Uniswap v4: PositionInfo empaquetado (tickLower bits 8-31, tickUpper 32-55)
// y cantidades de una posición según liquidez, rango y precio actual del pool.
// Devuelve cantidades en unidades crudas (float); comisiones no reclamadas fuera.
export function decodePositionInfo(wordHex) {
  const x = BigInt(wordHex), s24 = v => Number(v >> 23n ? v - (1n << 24n) : v);
  return { tickLower: s24((x >> 8n) & 0xffffffn), tickUpper: s24((x >> 32n) & 0xffffffn) };
}
export function lpAmounts(liquidity, tickLower, tickUpper, sqrtPriceX96) {
  const L = Number(liquidity), sp = Number(BigInt(sqrtPriceX96)) / 2 ** 96;
  if (!(L > 0) || !(sp > 0)) return [0, 0];
  const sa = Math.pow(1.0001, tickLower / 2), sb = Math.pow(1.0001, tickUpper / 2);
  if (sp <= sa) return [L * (1 / sa - 1 / sb), 0];
  if (sp >= sb) return [0, L * (sb - sa)];
  return [L * (1 / sp - 1 / sb), L * (sp - sa)];
}
