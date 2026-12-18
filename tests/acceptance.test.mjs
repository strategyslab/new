import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, checkInput, milestones, referenceCost, shouldSnapshot, DEFAULT_MILESTONES } from '../core.js';

const W = (tokens, defi = [], extra = {}) => [{ label:'Reserve', tokens, defi, extra }];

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

test('6 clasificación por contrato: clon a revisión, WLD/wARS verificados', () => {
  const r = aggregate(W([
    { chainId:480, contract:'0x2cfc85d8e48f8eab294be644d9e25c3030863003', symbol:'WLD', decimals:18, amount:'5000000000000000000' },
    { chainId:480, contract:'0x0dc4f92879b7670e5f4e4e6e3c801d229129d90d', symbol:'wARS', decimals:18, amount:'100000000000000000000' },
    { chainId:480, contract:'0x1111111111111111111111111111111111111111', symbol:'WLD', decimals:18, amount:'5000000000000000000' },
  ]), { '480:0x2cfc85d8e48f8eab294be644d9e25c3030863003': 0.22, '480:0x0dc4f92879b7670e5f4e4e6e3c801d229129d90d': 0.0006,
        '480:0x1111111111111111111111111111111111111111': 0.22 });
  assert.equal(r.assets.find(a => a.symbol === 'WLD' && a.cat === 'Criptomonedas').value, 1.1);
  assert.equal(r.assets.find(a => a.symbol === 'wARS').cat, 'Stablecoins');
  const clone = r.assets.find(a => a.cat === 'Pendiente de revisión');
  assert.ok(clone && clone.value === 0);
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
