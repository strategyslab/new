import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, checkInput, milestones, referenceCost, shouldSnapshot, DEFAULT_MILESTONES } from '../core.js';

const W = (tokens, defi = [], extra = {}) => [{ label:'Reserve', tokens, defi, extra }];
const ZERO_T = '0x0000000000000000000000000000000000000000';

test('1 Aave v4 sin recibo: ANTc/AAPLc en Acciones, suman una vez', () => {
  const r = aggregate(W([], [], { aave: [
    { chainId:8453, contract:'0xb20000000000000000000016e38fd364d271ba28', symbol:'ANTc', decimals:6, amount:'4000', via:'Aave v4' },
    { chainId:8453, contract:'0xb200000000000000000000c2e324d24d7eecd1fb', symbol:'AAPLc', decimals:6, amount:'500', via:'Aave v4' },
  ]}), { '8453:0xb20000000000000000000016e38fd364d271ba28': 130, '8453:0xb200000000000000000000c2e324d24d7eecd1fb': 320 });
  assert.equal(r.assets.length, 2);
  assert.ok(r.assets.every(a => a.cat === 'Acciones tokenizadas'));
  assert.ok(Math.abs(r.total - (0.004*130 + 0.0005*320)) < 1e-9);
});

test('2 shMON clasificado en Cripto, apartado de MON', () => {
  const r = aggregate(W([
    { chainId:143, contract:'0x0000000000000000000000000000000000000000', symbol:'MON', decimals:18, amount:'1000000000000000000' },
    { chainId:143, contract:'0x1b68626dca36c7fe922fd2d55e4f631d962de19c', symbol:'shMON', decimals:18, amount:'10000000000000000000', via:'Staking · Fastlane' },
  ]), { '143:0x0000000000000000000000000000000000000000': 0.007, '143:0x1b68626dca36c7fe922fd2d55e4f631d962de19c': 0.012 });
  assert.equal(r.assets.length, 2);
  assert.equal(r.assets.find(a => a.symbol === 'shMON').cat, 'Criptomonedas');
});

test('3 Pendle YT tarjeta propia, no fusionado', () => {
  const r = aggregate(W([
    { chainId:143, contract:'0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13', symbol:'YT-shMON', decimals:18, amount:'1000000000000000000', via:'Pendle · YT shMON (18 mar 2027)' },
    { chainId:143, contract:'0x1b68626dca36c7fe922fd2d55e4f631d962de19c', symbol:'shMON', decimals:18, amount:'1000000000000000000' },
  ]), { '143:0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13': 0.001, '143:0x1b68626dca36c7fe922fd2d55e4f631d962de19c': 0.012 });
  assert.equal(r.assets.length, 2);
});

test('4 LP sin duplicados tras dos lecturas (identidad NFT)', () => {
  const lp = id => ({ chainId:143, contract:'0x0000000000000000000000000000000000000001', symbol:'LP', decimals:18, amount:'1000000000000000000', nftId:id, via:'Uniswap v4' });
  const r = aggregate(W([], [lp(1),lp(2),lp(3),lp(1),lp(2),lp(3)]), {});
  assert.equal(r.assets[0].places.length, 3);
});

test('5 sync parcial: no snapshot; completa: sí', () => {
  assert.equal(shouldSnapshot({ a:{ok:true}, b:{ok:false} }), false);
  assert.equal(shouldSnapshot({ a:{ok:true}, b:{ok:true} }), true);
  assert.equal(shouldSnapshot({}), false);
});

test('6 clasificación por contrato: clon fuera, WLD/wARS verificados', () => {
  const r = aggregate(W([
    { chainId:480, contract:'0x2cfc85d8e48f8eab294be644d9e25c3030863003', symbol:'WLD', decimals:18, amount:'5000000000000000000' },
    { chainId:480, contract:'0x0dc4f92879b7670e5f4e4e6e3c801d229129d90d', symbol:'wARS', decimals:18, amount:'100000000000000000000' },
    { chainId:480, contract:'0x1111111111111111111111111111111111111111', symbol:'WLD', decimals:18, amount:'5000000000000000000' },
  ]), { '480:0x2cfc85d8e48f8eab294be644d9e25c3030863003': 0.22, '480:0x0dc4f92879b7670e5f4e4e6e3c801d229129d90d': 0.0006,
        '480:0x1111111111111111111111111111111111111111': 0.22 });
  assert.equal(r.assets.find(a => a.symbol === 'WLD' && a.cat === 'Criptomonedas').value, 1.1);
  assert.equal(r.assets.find(a => a.symbol === 'wARS').cat, 'Stablecoins');
  assert.ok(!r.assets.some(a => a.cat === 'Pendiente de revisión'), 'clon WLD ni aparece');
});

test('7 coste desde depósito media ponderada o desconocido', () => {
  const c = referenceCost([{ qty:2, priceUsd:100 }, { qty:1, priceUsd:130 }]);
  assert.equal(c.known, true); assert.equal(c.totalCost, 330);
  assert.equal(referenceCost([{ qty:1 }]).label, 'desconocido');
  assert.equal(referenceCost([]).known, false);
});

test('hitos incluyen 25 y 750; siguiente tras 16,60 es 25', () => {
  assert.ok(DEFAULT_MILESTONES.includes(25) && DEFAULT_MILESTONES.includes(750));
  assert.equal(milestones(16.6).next, 25);
});

test('seguridad: rechaza claves/semillas, acepta públicas', () => {
  assert.equal(checkInput('a'.repeat(64)).secret, true);
  assert.equal(checkInput(Array(12).fill('palabra').join(' ')).secret, true);
  assert.equal(checkInput('0x000be0d621c29b872b75837cca0f365fc1ab20e2').ok, true);
  assert.equal(checkInput('FALsh4JVg5iND49up62Er8RbQxbiHfrCvoPzXF6AYAHU').ok, true);
});

import { applyOrder, moveItem } from '../core.js';
test('orden de bloques: guardado manda, nuevos al final, ids muertos fuera', () => {
  assert.deepEqual(applyOrder(['redes','hero','fantasma'], ['hero','objetivo','redes'], ['hero','objetivo','redes']),
    ['redes','hero','objetivo']);
  assert.deepEqual(applyOrder([], ['a','b'], ['a','b']), ['a','b']);
  assert.deepEqual(moveItem(['a','b','c'], 2, 0), ['c','a','b']);
  assert.deepEqual(moveItem(['a','b'], 5, 0), ['a','b']);
});

test('misma posición por dos fuentes se cuenta una vez; cantidades distintas no', () => {
  const tok = via => ({ chainId:143, contract:'0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13', symbol:'YT-shMON', decimals:18, amount:'1000000000000000000', via });
  const r = aggregate(W([tok('')], [], { known:[tok('Pendle · YT shMON (18 mar 2027)')] }),
    { '143:0xc22efd9bfe13bda11743c7cd90cf0b34ee471c13': 0.5 });
  assert.equal(r.assets.length, 1); assert.equal(r.assets[0].places.length, 1); assert.equal(r.total, 0.5);
});

import { chartSeries, widgetInfo } from '../core.js';
test('gráfica desde la creación: ordena, deduplica, termina en actual, sin ceros', () => {
  const s = chartSeries([{t:180000,v:12},{t:60000,v:10},{t:60000,v:10},{t:120000,v:11}], 13, 240000);
  assert.deepEqual(s.pts.map(p => p.v), [10,11,12,13]);
  assert.equal(s.since, 60000); assert.equal(s.change, 3); assert.equal(s.pct, 30);
  assert.deepEqual(chartSeries([], 5, 100).pts.map(p => p.v), [5]);
  assert.equal(chartSeries([{t:1,v:5}], 5, 100).pts.length, 1);
});
test('widget BTC/ETH: completo y lo que falta en activo y $', () => {
  const i = widgetInfo(0.25, 1, 40000);
  assert.equal(i.left, 0.75); assert.equal(i.pct, 25);
  assert.equal(i.value, 10000); assert.equal(i.leftUsd, 30000); assert.equal(i.done, false);
  assert.equal(widgetInfo(2, 1, 0).done, true);
});
test('Cronos Earn: LCRO/VVS contabilizan, VRB visible sin precio inventado', () => {
  const r = aggregate(W([], [], { known: [
    { chainId:25, contract:'0x9fae23a2700feecd5b93e43fdbc03c76aa7c08a6', symbol:'LCRO', decimals:18, amount:'5000000000000000000', via:'Earn · Veno (staking CRO)' },
    { chainId:25, contract:'0x2d03bece6747adc00e1a131bba1469c15fd11e03', symbol:'VVS', decimals:18, amount:'70000000000000000000000', via:'VVS Finance' },
    { chainId:25, contract:'0x21179329c1dcfd36ffe0862cca2c7e85538cca07', symbol:'VRB', decimals:18, amount:'480000000000000000000000', via:'Veno · Boost' },
  ]}), { '25:0x9fae23a2700feecd5b93e43fdbc03c76aa7c08a6':0.0451,
         '25:0x2d03bece6747adc00e1a131bba1469c15fd11e03':5.57e-7 });
  const by = Object.fromEntries(r.assets.map(a => [a.symbol, a]));
  assert.ok(Math.abs(by.LCRO.value - 0.2255) < 1e-9); assert.equal(by.LCRO.cat, 'Criptomonedas');
  assert.ok(by.VVS.value > 0.038 && by.VVS.value < 0.04);
  assert.equal(by.VRB.value, 0); assert.equal(by.VRB.unpriced, true);
  assert.ok(Math.abs(r.total - (0.2255 + by.VVS.value)) < 1e-9);
});

import { classifyMove, dedupeHistory, blockscoutPrice } from '../core.js';
test('Cronos: CRO/LCRO/VVS contabilizan, VRB sin valorar visible', () => {
  const r = aggregate(W([
    { chainId:25, contract:'0x0000000000000000000000000000000000000000', symbol:'CRO', decimals:18, amount:'8673554424973660368' },
    { chainId:25, contract:'0x9fae23a2700feecd5b93e43fdbc03c76aa7c08a6', symbol:'LCRO', decimals:18, amount:'5000000000000000000', via:'Earn · Veno (staking CRO)' },
    { chainId:25, contract:'0x2d03bece6747adc00e1a131bba1469c15fd11e03', symbol:'VVS', decimals:18, amount:'70000000000000000000000', via:'VVS Finance' },
    { chainId:25, contract:'0x21179329c1dcfd36ffe0862cca2c7e85538cca07', symbol:'VRB', decimals:18, amount:'480000000000000000000000', via:'Veno · Boost' },
  ]), { '25:0x0000000000000000000000000000000000000000':0.0352,
        '25:0x9fae23a2700feecd5b93e43fdbc03c76aa7c08a6':0.0457,
        '25:0x2d03bece6747adc00e1a131bba1469c15fd11e03':5.58687e-7 });
  const v = Object.fromEntries(r.assets.map(a => [a.symbol, a]));
  assert.ok(Math.abs(v.CRO.value - 8.67355442497366*0.0352) < 1e-9);
  assert.ok(Math.abs(v.LCRO.value - 5*0.0457) < 1e-9 && v.LCRO.cat === 'Criptomonedas');
  assert.ok(Math.abs(v.VVS.value - 70000*5.58687e-7) < 1e-9);
  assert.equal(v.VRB.value, 0); assert.equal(v.VRB.unpriced, true);
  assert.equal(blockscoutPrice({ exchange_rate:'5.58687E-7' }), 5.58687e-7);
  assert.equal(blockscoutPrice({ exchange_rate:null }), null);
});
test('Historial: clasifica y deduplica por red+hash+índice', () => {
  const me = '0x000be0d621c29b872b75837cca0f365fc1ab20e2';
  assert.equal(classifyMove({ from:'0xabc', to:me }, me), 'Depósito');
  assert.equal(classifyMove({ from:me, to:'0xabc', contract:'0x1' }, me), 'Salida DeFi/token');
  assert.equal(classifyMove({ kind:'fee', from:me }, me), 'Comisión');
  const d = dedupeHistory([
    { chainId:25, hash:'0xAA', logIndex:1, t:2 }, { chainId:25, hash:'0xaa', logIndex:1, t:2 },
    { chainId:25, hash:'0xaa', logIndex:2, t:3 }, { chainId:8453, hash:'0xaa', logIndex:1, t:1 }]);
  assert.equal(d.length, 3); assert.equal(d[0].t, 3);
});

import { recordReading } from '../core.js';
test('gráfica por minutos: agrupa por minuto, sin futuros, termina en actual', () => {
  const base = 60000 * 1000;
  const s = chartSeries([
    {t:base+5000,v:10},{t:base+40000,v:11},{t:base+70000,v:12},{t:base+9999999,v:99},
  ], 13, base+130000);
  assert.deepEqual(s.pts.map(p => p.v), [11,12,13]);
  assert.equal(s.change, 2);
});
test('lecturas por minuto: descarta desplome parcial, conserva completa', () => {
  let r = recordReading([], 10, 60000, 's', true);
  r = recordReading(r, 2, 120000, 's', false);
  assert.equal(r.length, 1);
  r = recordReading(r, 12, 120000, 's', false);
  assert.deepEqual(r.map(x => x.v), [10,12]);
  r = recordReading(r, 13, 125000, 's', true);
  assert.deepEqual(r.map(x => x.v), [10,13]);
});
test('gráfica: el último punto es siempre el patrimonio real mostrado', () => {
  const s = chartSeries([{t:60000,v:10},{t:120000,v:11}], 2, 180000);
  assert.deepEqual(s.pts.map(p => p.v), [10,11,2]);
  const s2 = chartSeries([{t:60000,v:100}], 14.82, 120000);
  assert.equal(s2.pts.at(-1).v, 14.82);
});

test('mercado: normaliza CoinGecko sin inventar datos', async () => {
  const { MARKET_IDS, normalizeMarket, sortMarket } = await import('../core.js');
  assert.ok(MARKET_IDS.includes('bitcoin') && MARKET_IDS.includes('monad') && MARKET_IDS.includes('tether-gold'));
  const rows = normalizeMarket([
    { id:'ethereum', symbol:'eth', name:'Ethereum', image:'https://x/eth.png', current_price:1500,
      market_cap_rank:2, market_cap:180e9, total_volume:11e9,
      price_change_percentage_24h_in_currency:1.5, price_change_percentage_7d_in_currency:-2 },
    { id:'bitcoin', symbol:'btc', name:'Bitcoin', image:'http://inseguro.png', current_price:45000,
      market_cap_rank:1, market_cap:900e9, total_volume:28e9 },
    { id:'bitcoin', symbol:'btc', name:'Duplicado', current_price:1 },
    { id:'inventado', symbol:'xxx', name:'X', current_price:1 },
    { id:'solana', symbol:'sol', name:'Solana', current_price:0 },
  ]);
  assert.deepEqual(rows.map(r => r.id), ['bitcoin','ethereum','inventado']); // v21: todos los paginados
  assert.equal(rows[0].image, '');
  assert.equal(rows[0].chg24, null);
  assert.equal(rows[1].chg7, -2);
  assert.equal(sortMarket(rows, 'precio')[0].id, 'bitcoin');
  assert.equal(sortMarket(rows, '24h')[0].id, 'ethereum');
  assert.deepEqual(normalizeMarket(null), []);
});

test('v20: Precios tras Resumen y ajustes seleccionables (sin casar con <html data-accent>)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const tabs = html.match(/const TABS = \[([^\]]+)\]/)[1];
  assert.ok(tabs.indexOf('Resumen') < tabs.indexOf('Precios') && tabs.indexOf('Precios') < tabs.indexOf('Activos'));
  // El bug: closest('[data-accent]') subía hasta <html data-accent> y cada
  // toque en Ajustes re-renderizaba antes del change. Debe acotarse a #out.
  assert.ok(html.includes("$('out').contains(hit)"));
  assert.ok(html.includes('data-setbtn') && html.includes('editingSettings'));
});

test('v21 memecoins: Bonk/PEPE verificados a Memecoins, clon fuera', () => {
  const SOLC = 1151111081099710;
  const r = aggregate(W([
    { chainId:SOLC, contract:'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol:'BONK', decimals:5, amount:'10000000000' },
    { chainId:1, contract:'0x6982508145454ce325ddbe47a25d4ec3d2311933', symbol:'PEPE', decimals:18, amount:'1000000000000000000000' },
    { chainId:1, contract:'0x000000000000000000000000000000000000dEaD', symbol:'PEPE', decimals:18, amount:'1000000000000000000000' },
  ]), { [SOLC+':dezxaz8z7prnr rjz3wXBoRgixCa6xjnB7YaB1pPB263'.replace(' ','')]: 0.000002,
        '1:0x6982508145454ce325ddbe47a25d4ec3d2311933': 0.000001 });
  const bonk = r.assets.find(a => a.symbol === 'BONK'), pepe = r.assets.filter(a => a.symbol === 'PEPE');
  assert.equal(bonk.cat, 'Memecoins');
  assert.equal(pepe.find(a => a.value > 0).cat, 'Memecoins');
  assert.equal(pepe.length, 1, 'clon PEPE ni aparece');
  assert.ok(r.categories.some(([c]) => c === 'Memecoins'));
});

test('v21 composición: sin Altcoins, con Memecoins, migra alt->meme', async () => {
  const { migrateTarget, TARGET_KEYS } = await import('../core.js');
  assert.deepEqual(TARGET_KEYS, ['BTC','oro','acciones','stable','meme']);
  assert.equal(migrateTarget({ BTC:30, alt:15 }).meme, 15);
  assert.equal(migrateTarget({ meme:5, alt:15 }).meme, 5);
  assert.equal(migrateTarget(null).meme, 20);
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('Altcoins') && html.includes('Memecoins') && html.includes('stackBar'));
});

test('v21 detalle: normaliza gráfica y velas sin inventar', async () => {
  const { normalizeChart, normalizeOhlc } = await import('../core.js');
  const c = normalizeChart({ prices:[[2000,11],[1000,10],[3000,0],'x'], total_volumes:[[1000,5],[2000,-1]] });
  assert.deepEqual(c.pts.map(p => p.v), [10,11]);
  assert.deepEqual(c.vol.map(p => p.v), [5]);
  const o = normalizeOhlc([[2000,11,12,10,11.5],[1000,10,11,9,10.5],[3000,0,1,1,1]]);
  assert.deepEqual(o.map(x => x.t), [1000,2000]);
  assert.deepEqual(normalizeOhlc(null), []);
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-mopen') && html.includes('market_chart') && html.includes('/ohlc')
    && html.includes('simple/price') && html.includes('Cargar más activos') && html.includes('per_page='));
});

test('v25 gráfica: rangos recortan sin inventar, ancla real, cambio del rango', async () => {
  const { filterRange, rangeChange, CHART_RANGES } = await import('../core.js');
  assert.deepEqual(CHART_RANGES.map(r => r[1]), ['1H','1D','1S','1M','1A','Máx']);
  const now = 10 * 86400e3;
  const pts = [{t:1000,v:5},{t:now-7200e3,v:10},{t:now-1800e3,v:11},{t:now,v:12}];
  const h = filterRange(pts, '1h', now);
  assert.deepEqual(h.map(p => p.v), [10,11,12]); // ancla real de antes del rango
  assert.equal(h[0].t, now - 3600e3);
  assert.deepEqual(filterRange(pts, 'max', now).map(p => p.v), [5,10,11,12]);
  assert.deepEqual(filterRange(pts, 'inventado', now).length, 4);
  assert.equal(rangeChange(h).change, 2);
  assert.ok(Math.abs(rangeChange(h).pct - 20) < 1e-9);
  assert.deepEqual(rangeChange([{t:1,v:5}]), { change:0, pct:0 });
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-crange') && html.includes('lightweight-charts.js')
    && html.includes('family=Inter') && html.includes('--base:#fff') && html.includes('--base:#000')
    && html.includes('TradingView Lightweight Charts'));
});

test('v26 gráfica robusta: sanea duplicados/NaN/futuros, velas válidas, fallback', async () => {
  const { lwData, lwCandles } = await import('../core.js');
  const now = 10 * 86400e3;
  const d = lwData([
    {t:now-2000,v:10},{t:now-2000,v:11},{t:now-1000,v:NaN},{t:now+9999999,v:99},
    {t:now,v:12},{t:0,v:5},{t:now-3000,v:-1},null,{t:now-1500,v:Infinity},
  ], now);
  assert.deepEqual(d.map(p => p.value), [11,12]);
  assert.ok(d[0].time < d[1].time);
  const many = lwData(Array.from({length:5000},(_,i)=>({t:now-(5000-i)*60000,v:i})), now);
  assert.ok(many.length <= 2000 && many.at(-1).value === 4999);
  const c = lwCandles([
    {t:now-2000,o:10,h:9,l:12,c:11},{t:now-2000,o:10,h:13,l:9,c:12},
    {t:now-1000,o:0,h:1,l:1,c:1},{t:now+9999999,o:1,h:2,l:1,c:2},
  ], now);
  assert.equal(c.length, 1);
  assert.ok(c[0].high >= Math.max(c[0].open, c[0].close) && c[0].low <= Math.min(c[0].open, c[0].close));
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(html.includes('chartFallback') && html.includes('ensureLw')
    && html.includes('lightweight-charts.js?v=31') && html.includes('Reconstruido desde la blockchain'));
  assert.ok(sw.includes('reserva-shell-v35') && sw.includes('if (r.ok)'));
});

test('v26 sintaxis del módulo principal y sin tarjeta Redes soportadas', async () => {
  const { readFileSync } = await import('node:fs');
  const vm = await import('node:vm');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const m = html.match(/<script type="module">([\s\S]*)<\/script>/);
  assert.ok(m);
  new vm.Script(m[1].replace(/^import.*$/gm, ''));
  assert.ok(!html.includes('Redes soportadas') && !html.includes('netCard'));
});

test('v26 sin acento, sin logos/redes en tarjetas, ajustes móvil', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('Color de acento'));
  assert.ok(!html.includes("bars('Por red'"));
  assert.ok(!html.includes('<em title="${NET[c]'));
  assert.ok(html.includes('Ajustes móvil compactos'));
});

import { histGrid, priceAt, qtyTimeline, qtyAt, buildHistSeries } from '../core.js';
import { readFileSync } from 'node:fs';
test('v27 gráfica blockchain: la rejilla Máx llega años antes de la creación', () => {
  const now = Date.UTC(2026, 11, 18, 20, 0, 0);
  const max = histGrid('max', now), m1 = histGrid('1m', now), h1 = histGrid('1h', now);
  assert.ok(max[0] < now - 9 * 365 * 86400e3, 'Máx empieza hace ~10 años');
  assert.equal(max.at(-1), now); assert.equal(m1.length, 31); assert.equal(h1.length, 13);
  assert.ok(m1[0] < now - 29 * 86400e3);
});
test('v27 reconstrucción: saldos por bloque × precio histórico, último = patrimonio', () => {
  const now = Date.UTC(2026, 11, 18), times = histGrid('1m', now);
  const holdings = [
    { key:'eth', symbol:'ETH', valueNow:3000 },
    { key:'usdc', symbol:'USDC', valueNow:1000 },
    { key:'yt', symbol:'YT-shMON', valueNow:500 },
  ];
  const balances = new Map([
    ['eth', times.map((_, i) => i < 10 ? 0 : 2)],
    ['usdc', times.map(() => 1000)],
    ['yt', times.map(() => 10)],
  ]);
  const prices = new Map([
    ['eth', times.map((t, i) => ({ t, p:1000 + i * 10 }))],
    ['usdc', times.map(t => ({ t, p:1 }))],
    // YT sin precio histórico: no se inventa, baja la cobertura.
  ]);
  const r = buildHistSeries(times, holdings, balances, prices, 4500, now);
  assert.equal(r.pts.at(-1).v, 4500, 'último punto = patrimonio real leído');
  assert.ok(r.pts[0].t < now - 29 * 86400e3, 'hay pasado anterior a la app');
  assert.ok(r.pts.some(p => p.v === 1000), 'antes del depósito ETH solo había USDC');
  assert.ok(r.coverage > 0.88 && r.coverage < 0.89, 'cobertura honesta sin YT');
  assert.deepEqual(r.missing, ['YT-shMON']); assert.equal(r.partial, true);
});
test('v27 precio histórico con tolerancia y línea de tiempo Solana/BTC', () => {
  const px = [{ t:1000, p:10 }, { t:2000, p:20 }];
  assert.equal(priceAt(px, 1900, 1000), 10);
  assert.equal(priceAt(px, 5000, 1000), null, 'sin precio cercano no se inventa');
  const tl = qtyTimeline(5, [{ t:3000, delta:2 }, { t:1000, delta:1 }, { t:2000, delta:-0.5 }]);
  assert.equal(qtyAt(tl, 500), 2.5); assert.equal(qtyAt(tl, 1500), 3.5);
  assert.equal(qtyAt(tl, 2500), 3); assert.equal(qtyAt(tl, 9999), 5);
});
test('v27 ojo de privacidad: manejador conectado y sin fugas de importes', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes("$('eye').onclick = () => { S.hide = !S.hide; save(); render(true); };"),
    'el ojo alterna, guarda y re-renderiza');
  assert.ok(html.includes("const fmtChg = n => S.hide ?"), 'porcentajes de Precios ocultos');
  assert.ok(html.includes("type=\"${S.hide ? 'password' : 'text'}\""),
    'objetivo e hitos tapados en Ajustes');
  assert.ok(html.includes('data-hist="chain"'), 'gráfica blockchain identificable');
});
test('v28 primera wallet desde Resumen con la misma lógica que Wallets', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-act="addfirst"') && html.includes('id="eaddr"') && html.includes('id="elab"'),
    'formulario completo en el estado vacío de Resumen');
  assert.ok(html.includes("async function addWallet(addrEl, labEl, errEl, btnEl)"), 'lógica compartida');
  assert.ok(html.includes("$('add').onclick = () => addWallet($('addr'), $('lab'), $('err'), $('add'));"),
    'Wallets reutiliza la misma función');
  assert.ok(html.includes("act === 'addfirst'"), 'botón de Resumen conectado');
  assert.ok(!html.includes('Ve a Wallets y pega una dirección pública'), 'ya no manda a Wallets');
});


test('v29 sin vitalik.eth como ejemplo al añadir wallet', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('vitalik.eth'), 'index.html no debe mencionar vitalik.eth');
  assert.ok(html.includes('placeholder="Dirección pública o ENS"'));
});

test('v30 reconocimiento: token genérico con precio por contrato cuenta, sin precio no se inventa', () => {
  const r = aggregate(W([
    { chainId:143, contract:'0x00000000000000000000000000000000000000aa', symbol:'XYZ', decimals:18, listed:true, amount:'2000000000000000000' },
    { chainId:143, contract:'0x00000000000000000000000000000000000000bb', symbol:'SIN', decimals:18, amount:'1000000000000000000' },
    { chainId:143, contract:'0xa8ddb5cd96b5222afe198316e9a57caa642850d5', symbol:'wNVDAx', decimals:18, amount:'200000000000000' },
    { chainId:143, contract:'0x3bd359c1119da7da1d913d1c4d2b7c461115433a', symbol:'WMON', decimals:18, amount:'10000000000000000000' },
  ]), { '143:0x00000000000000000000000000000000000000aa':3,
          '143:0xa8ddb5cd96b5222afe198316e9a57caa642850d5':140,
          '143:0x3bd359c1119da7da1d913d1c4d2b7c461115433a':0.01,
          '143:0x0000000000000000000000000000000000000000':0.01 });
  const xyz = r.assets.find(a => a.symbol === 'XYZ');
  assert.equal(xyz.value, 6, 'genérico con precio suma al patrimonio');
  assert.equal(xyz.cat, 'Criptomonedas', 'v35: listado con precio ya no cae en revisión');
  assert.equal(r.assets.find(a => a.symbol === 'SIN').value, 0);
  assert.equal(r.assets.find(a => a.symbol === 'SIN').unpriced, true);
  assert.equal(r.assets.find(a => a.symbol === 'wNVDAx').cat, 'Acciones tokenizadas');
  assert.ok(r.assets.find(a => a.id === 'native:MON'), 'WMON acumulado con MON');
  assert.ok(Math.abs(r.total - 6.128) < 1e-9, 'total cuadra wallet+DeFi');
});
test('v30 Uniswap v4: keccak, ticks y cantidades LP on-chain', async () => {
  const { keccak256, decodePositionInfo, lpAmounts } = await import('../core.js');
  assert.equal(keccak256([]), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.deepEqual(decodePositionInfo('0x7b63abc1a1cdfe09fc301dcccff2225e0cd042b290a3642f0ffb1008fb003800'),
    { tickLower:-327624, tickUpper:-323576 });
  const [a0, a1] = lpAmounts(16286086947773n, -327624, -323576, 0x1944b1dd74908cfc1efn);
  assert.ok(a0 > 9e16 && a0 < 1.1e17, 'MON del LP');
  assert.ok(a1 > 270000 && a1 < 290000, 'USDC del LP (6 decimales)');
});
test('v30 arranque sin pantalla en blanco y descubrimiento amplio', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('hasCache'), 'con datos guardados no hay esqueleto');
  assert.ok(html.includes('Pintado parcial'), 'pinta sin esperar a la fuente lenta');
  assert.ok(html.includes('Vigilante'), 'watchdog con reintento honesto');
  assert.ok(html.includes('tSignal'), 'timeout compatible con Safari');
  assert.ok(html.includes('Descubrimiento de tokens') && html.includes('multicall'),
    'descubrimiento LI.FI + Multicall3');
  assert.ok(html.includes('Uniswap v4 LP #') && html.includes('Curvance cWMON'),
    'LP y Curvance leídos on-chain');
});

test('v31 icono pantalla de inicio PNG real con pata dorada (iOS no acepta SVG)', async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('rel="apple-touch-icon" href="apple-touch-icon.png?v=35" sizes="180x180"'));
  assert.ok(!html.includes('apple-touch-icon" href="icon.svg"'));
  const man = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.deepEqual(man.icons.slice(0,2).map(i => i.sizes), ['192x192','512x512']);
  assert.ok(man.icons.slice(0,2).every(i => i.type === 'image/png'));
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(vercel.rewrites.some(r => r.source === '/apple-touch-icon.png'));
  const { createRequire } = await import('node:module');
  const handler = createRequire(import.meta.url)('../api/icon.js');
  for (const size of [180,192,512]) {
    let body, headers = {}, code;
    handler({ query: { size: String(size) } }, {
      setHeader: (k,v) => { headers[k] = v; },
      status: (c) => { code = c; return { end: (b) => { body = b; } }; },
    });
    assert.equal(code, 200);
    assert.equal(headers['Content-Type'], 'image/png');
    assert.equal(body.slice(1,4).toString(), 'PNG');
    assert.equal(body.readUInt32BE(16), size, 'ancho PNG ' + size);
    assert.equal(body.readUInt32BE(20), size, 'alto PNG ' + size);
  }
});

test('v32 shares Morpho y MaticX como su activo en DeFi, sin revisión ni doble conteo', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // Regla general: se prueba toda share tenida, no solo nombres con Morpho.
  assert.ok(html.includes('out.map(t => unwrapVault(t.chainId, t))'), 'discover desenvuelve todo');
  assert.ok(html.includes("probeKey = 'v32:'"), 'caché de sondas invalidada');
  assert.ok(html.includes('gauntlet|moonwell'), 'curadores Morpho reconocidos');
  assert.ok(html.includes('0xfa68fb4628dff1028cfec22b4162fccd0d45efb6'), 'MaticX verificado por contrato');
  // gtwethb desenvuelto a WETH + lectura Morpho del mismo subyacente: una vez.
  const weth = { chainId:8453, contract:'0x4200000000000000000000000000000000000006', symbol:'WETH', decimals:18,
    amount:'1500208567963463', via:'Morpho · WETH Balanced', shareContract:'0xfefec33668e22677c4762d0853d56245a800ff08', listed:true };
  const cbbtc = { chainId:8453, contract:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf', symbol:'cbBTC', decimals:8,
    amount:'2290', via:'Morpho · Moonwell Frontier cbBTC', shareContract:'0x543257ef2161176d7c8cd90ba65c2d4caef5a796', listed:true };
  const pol = { chainId:137, contract:ZERO_T, symbol:'POL', decimals:18,
    amount:'3600000000000000000', via:'Staking líquido · Stader (MaticX)',
    shareContract:'0xfa68fb4628dff1028cfec22b4162fccd0d45efb6', listed:true };
  const r = aggregate(W([], [weth], { discover:[weth, cbbtc, pol] }),
    { '8453:0x4200000000000000000000000000000000000006': 3000,
      '8453:0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf': 90000, ['137:' + ZERO_T]: 0.07 });
  assert.ok(!r.assets.some(a => a.cat === 'Pendiente de revisión'), 'nada en revisión');
  assert.equal(r.assets.find(a => a.symbol === 'ETH').places.length, 1, 'WETH una vez');
  assert.ok(r.assets.find(a => a.symbol === 'BTC'), 'cbBTC acumulado como BTC');
  assert.ok(Math.abs(r.assets.find(a => a.symbol === 'POL').value - 0.252) < 1e-9);
  assert.ok(r.assets.every(a => a.places.every(p => p.via)), 'todo en DeFi con vía');
});

test('v33 duplicados: misma posición por varias fuentes suma una vez, distintas suman', () => {
  const usdc = amt => ({ chainId:8453, contract:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol:'USDC', decimals:6, amount:amt, listed:true, verificationStatus:'verified' });
  const morpho = { chainId:8453, contract:'0x4200000000000000000000000000000000000006', symbol:'WETH', decimals:18, amount:'1000000000000000000', via:'Morpho · WETH Balanced', vault:'0xfefec33668e22677c4762d0853d56245a800ff08' };
  const unwrapped = { ...morpho, amount:'1001000000000000000', shareContract:'0xfefec33668e22677c4762d0853d56245a800ff08' };
  delete unwrapped.vault;
  const morpho2 = { ...morpho, vault:'0x1111111111111111111111111111111111111111' };
  const r = aggregate([{ label:'Reserve', address:'0xabc', tokens:[usdc('10000000')],
    defi:[morpho, morpho2], extra:{ discover:[usdc('10001000'), unwrapped], known:[usdc('9999000')] } }],
    { '8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913':1,
      '8453:0x4200000000000000000000000000000000000006':3000 });
  assert.equal(r.assets.find(a => a.symbol === 'USDC').places.length, 1, 'USDC una vez pese a cantidades distintas');
  assert.equal(r.assets.find(a => a.symbol === 'ETH').places.length, 2, 'dos vaults distintos suman');
  assert.ok(Math.abs(r.total - (10.001 + 6000)) < 1e-9, 'total sin duplicar: ' + r.total);
});
test('v33 falsos: flagged y clon de símbolo conocido ni aparecen ni suman', () => {
  const r = aggregate(W([
    { chainId:8453, contract:'0x2f85d372bef829e866f8917378ff20a88e7fc403', symbol:'$COOL', decimals:10, amount:'10000000000', listed:true, verificationStatus:'flagged' },
    { chainId:8453, contract:'0x2222222222222222222222222222222222222222', symbol:'USDC', decimals:6, amount:'1000000000', listed:true, verificationStatus:'unverified' },
    { chainId:8453, contract:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol:'USDC', decimals:6, amount:'5000000', listed:true, verificationStatus:'verified' },
    { chainId:25, contract:'0x3333333333333333333333333333333333333333', symbol:'SCAM', decimals:18, amount:'1000000000000000000', listed:true, reputation:'scam' },
  ]), { '8453:0x2f85d372bef829e866f8917378ff20a88e7fc403':6509,
        '8453:0x2222222222222222222222222222222222222222':1,
        '8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913':1,
        '25:0x3333333333333333333333333333333333333333':100 });
  assert.equal(r.assets.length, 1);
  assert.equal(r.total, 5);
});
test('v33 gráfica infinita: Infinity/NaN fuera, último punto = patrimonio real', async () => {
  const { chartSeries: cs, buildHistSeries: bh, lwData: lw, rangeChange: rc } = await import('../core.js');
  const s = cs([{t:60000,v:10},{t:120000,v:Infinity},{t:180000,v:NaN},{t:240000,v:1e30}], 12, 300000);
  assert.deepEqual(s.pts.map(p => p.v), [10,12]);
  assert.ok(isFinite(s.pct));
  const built = bh([1000,2000,3000],
    [{ key:'a', symbol:'FAKE', valueNow:Infinity }],
    new Map([['a',[1,1e30,1]]]),
    new Map([['a',[{t:1000,p:Infinity},{t:2000,p:1e30},{t:3000,p:2}]]]), 20, 3000);
  assert.ok(built.pts.every(p => isFinite(p.v) && p.v <= 1e12));
  assert.equal(built.pts.at(-1).v, 20);
  assert.ok(lw([{t:1000,v:Infinity},{t:2000,v:5}]).every(p => isFinite(p.value)));
  assert.ok(isFinite(rc([{t:1,v:0},{t:2,v:10}]).pct));
  const r = aggregate(W([
    { chainId:8453, contract:'0x4444444444444444444444444444444444444444', symbol:'XYZ', decimals:18, amount:'1000000000000000000000000000000', listed:true, verificationStatus:'verified' },
  ]), { '8453:0x4444444444444444444444444444444444444444': Infinity });
  assert.ok(isFinite(r.total) && r.total === 0, 'precio infinito no infla patrimonio');
});

test('v34 Resumen contabiliza wallet + protocolos y actualiza al momento', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // Precio nativo ETH en todas las redes ETH (antes wallet ETH contaba 0).
  for (const c of [1,10,480,8453,42161]) assert.ok(html.includes(c + ":'ethereum'"), 'ETH nativo ' + c);
  assert.ok(!html.includes("480:'worldcoin-wld'"), 'World nativo es ETH, no WLD');
  // Refresco encolado, precios concurrentes y vuelta a la pestaña.
  assert.ok(html.includes('pendingRefresh = true'), 'refresco durante lectura se encola');
  assert.ok(html.includes('const nativePrices = step('), 'precios nativos en paralelo');
  assert.ok(html.includes('priceSoon()'), 'precios por contrato al momento');
  assert.ok(html.includes("addEventListener('pageshow'"), 'al volver actualiza');
  assert.ok(html.includes('r.walletTotal') && html.includes('r.defiTotal'), 'hero desde aggregate');
  // Totales: wallet + DeFi = patrimonio = categorías, sin comerse posiciones.
  const r = aggregate([{ label:'Reserve', address:'0xabc',
    tokens:[{ chainId:8453, contract:ZERO_T, symbol:'ETH', decimals:18, amount:'1000000000000000000' },
      { chainId:8453, contract:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol:'USDC', decimals:6, amount:'10000000', listed:true, verificationStatus:'verified' }],
    defi:[{ chainId:8453, contract:'0x4200000000000000000000000000000000000006', symbol:'WETH', decimals:18, amount:'500000000000000000', via:'Morpho · WETH Balanced', vault:'0xfefec33668e22677c4762d0853d56245a800ff08' }],
    extra:{ aave:[{ chainId:8453, contract:'0xb20000000000000000000016e38fd364d271ba28', symbol:'ANTc', decimals:18, amount:'4000000000000000', via:'Aave v4', reserve:15 }],
      discover:[{ chainId:8453, contract:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol:'USDC', decimals:6, amount:'10001000', listed:true, verificationStatus:'verified' }] } }],
    { ['8453:' + ZERO_T]:3000, '8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913':1,
      '8453:0x4200000000000000000000000000000000000006':3000,
      '8453:0xb20000000000000000000016e38fd364d271ba28':100 });
  assert.ok(Math.abs(r.walletTotal - 3010.001) < 1e-9, 'wallet ' + r.walletTotal);
  assert.ok(Math.abs(r.defiTotal - 1500.4) < 1e-9, 'defi ' + r.defiTotal);
  assert.ok(Math.abs(r.walletTotal + r.defiTotal - r.total) < 1e-9, 'wallet+DeFi=patrimonio');
  assert.ok(Math.abs(r.categories.reduce((n,[,v]) => n + v, 0) - r.total) < 1e-9, 'categorías=patrimonio');
  assert.ok(r.assets.flatMap(a => a.places).filter(p => p.defi).length === 2, 'dos posiciones DeFi');
});

test('v35 cualquier wallet: todas las redes, indexador, logos y falsos fuera', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('Object.keys(RPCS).map(Number)'), 'descubre en todas las redes');
  assert.ok(!html.includes('slice(0, 2500)'), 'sin recorte de lista de tokens');
  assert.ok(html.includes('token-balances') && html.includes('eth.blockscout.com'), 'indexador multired');
  assert.ok(html.includes('trustwallet/assets'), 'logo por contrato con fallback');
  assert.ok(html.includes('lite-api.jup.ag'), 'logos Solana por mint');
  // Token genérico listado con precio cuenta en Cripto y conserva logo.
  const r = aggregate([{ label:'Otra', address:'0xdef', tokens:[
    { chainId:43114, contract:'0x1111111111111111111111111111111111111111', symbol:'XYZ', decimals:18, amount:'2000000000000000000', listed:true, logo:'https://x/logo.png' },
    { chainId:43114, contract:'0x2222222222222222222222222222222222222222', symbol:'USDC', decimals:6, amount:'100000000', verificationStatus:'flagged' },
    { chainId:43114, contract:'0x3333333333333333333333333333333333333333', symbol:'ETH', decimals:18, amount:'1000000000000000000' },
  ], defi:[], extra:{} }],
    { '43114:0x1111111111111111111111111111111111111111':3, '43114:0x2222222222222222222222222222222222222222':1, '43114:0x3333333333333333333333333333333333333333':3000 });
  assert.equal(r.total, 6, 'solo el legítimo suma; flagged y clon ETH fuera');
  assert.equal(r.assets.length, 1);
  assert.equal(r.assets[0].cat, 'Criptomonedas');
  assert.equal(r.assets[0].logo, 'https://x/logo.png');
});
