// Wallet — interfaz. Solo lectura: direcciones públicas, sin firma,
// sin claves. Los datos del usuario viven en su navegador (localStorage);
// no hay servidor que custodie nada.

import {
  CATEGORIES, DEFAULT_MILESTONES, aggregateAssets, aggregateSyncStatus,
  distributionByCategory, goalState, mergeDefiRefresh, milestoneState,
  patrimonioCents, shouldSaveSnapshot, validatePublicAddress,
} from "./core.js";
import { readWallet } from "./data.js";

const STORE_KEY = "wallet:v1";
const RANGES = { "1H": 3600e3, "1D": 86400e3, "1S": 7 * 86400e3, "1M": 30 * 86400e3, "1A": 365 * 86400e3, "Máx": Infinity };

const defaultState = () => ({
  wallets: [], // {id,label,address,kind,countTowardGoal}
  goalUsd: 15000,
  milestones: [...DEFAULT_MILESTONES],
  achievedDates: {},
  snapshots: [], // {at,totalCents,walletCents,defiCents} solo de sync completa
  privacy: false,
  lastRead: null, // última foto por wallet (para conservar fuentes caídas)
});

let state = load();
let view = "resumen";
let range = "1S";
let expanded = new Set();
let refreshing = false;
let lastError = null;

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    return defaultState();
  }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* almacenamiento lleno: la app sigue */ }
}

// --- formato ---------------------------------------------------------------
const fmtUsd = (cents) => {
  if (state.privacy) return "••••";
  const v = (cents ?? 0) / 100;
  return v.toLocaleString("es-ES", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: v >= 1000 ? 0 : 2 });
};
const fmtUsdPlain = (usd) => state.privacy ? "••••" : usd.toLocaleString("es-ES", { style: "currency", currency: "USD", maximumFractionDigits: usd >= 1000 ? 0 : 2 });
const fmtAmount = (n) => state.privacy ? "••••" : Number(n).toLocaleString("es-ES", { maximumFractionDigits: Math.abs(n) >= 100 ? 2 : 6 });
const fmtPct = (p) => state.privacy ? "•• %" : `${p.toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shortAddr = (a) => a.length > 18 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a;

// --- modelo derivado ---------------------------------------------------------
function currentModel() {
  const reads = (state.lastRead?.wallets ?? []).filter((r) =>
    state.wallets.some((w) => w.id === r.wallet.id && w.countTowardGoal));
  const balanceLegs = reads.flatMap((r) => r.balanceLegs);
  const defiLegs = reads.flatMap((r) => r.defiPositions.flatMap((p) => p.tokens));
  const walletCents = balanceLegs.reduce((s, l) => s + (l.valueCents ?? 0), 0);
  const defiCents = defiLegs.reduce((s, l) => s + (l.valueCents ?? 0), 0);
  const groups = aggregateAssets([...balanceLegs, ...defiLegs]);
  const checks = reads.flatMap((r) => r.checks);
  return {
    reads, balanceLegs, defiLegs, groups,
    walletCents, defiCents,
    totalCents: patrimonioCents(walletCents, defiCents),
    distribution: distributionByCategory(groups),
    sync: state.lastRead ? aggregateSyncStatus(checks) : { status: "pending", errors: [] },
    checks,
    unpriced: groups.filter((g) => g.unpriced),
    review: groups.filter((g) => g.category === "no-clasificado"),
  };
}

// --- refresco ----------------------------------------------------------------
async function refresh() {
  if (refreshing || state.wallets.length === 0) { render(); return; }
  refreshing = true;
  lastError = null;
  render();
  try {
    const previous = new Map((state.lastRead?.wallets ?? []).map((r) => [r.wallet.id, r]));
    const results = await Promise.all(state.wallets.map(async (wallet) => {
      const read = await readWallet(wallet);
      const prev = previous.get(wallet.id);
      // Fuentes DeFi caídas: se conserva su última foto válida, sin copias.
      const failedSources = new Set(
        read.checks.filter((c) => c.status === "error").map((c) =>
          c.label.startsWith("Aave v4") ? "aave-v4" : c.label === "Morpho" ? "morpho" : null).filter(Boolean),
      );
      if (prev && failedSources.size) {
        const merged = mergeDefiRefresh({
          fresh: read.defiPositions,
          carried: prev.defiPositions,
          failedSources,
        });
        read.defiPositions = merged.positions;
      }
      // Si LI.FI cayó entero, se conserva la foto de saldos anterior.
      const lifiFailed = read.checks.some((c) => c.label.includes("LI.FI") && c.status === "error");
      if (prev && lifiFailed && read.balanceLegs.length === 0) read.balanceLegs = prev.balanceLegs;
      return read;
    }));

    state.lastRead = { at: new Date().toISOString(), wallets: results };
    const model = currentModel();
    // Snapshot histórico SOLO con sincronización completa y sin errores.
    if (shouldSaveSnapshot(model.sync) && model.totalCents > 0) {
      const last = state.snapshots[state.snapshots.length - 1];
      if (!last || Date.now() - last.at > 5 * 60e3 || last.totalCents !== model.totalCents) {
        state.snapshots.push({
          at: Date.now(), totalCents: model.totalCents,
          walletCents: model.walletCents, defiCents: model.defiCents,
        });
        state.snapshots = state.snapshots.slice(-2000);
      }
    }
    // Fechas de hitos logrados (solo cuando se observan logrados).
    const totalUsd = model.totalCents / 100;
    for (const m of state.milestones) {
      if (totalUsd >= m && !state.achievedDates[m]) {
        state.achievedDates[m] = new Date().toISOString();
      }
    }
    save();
  } catch (e) {
    lastError = `No se pudo actualizar: ${e.message ?? e}. Se conserva la última foto válida.`;
  } finally {
    refreshing = false;
    render();
  }
}

// --- gráfica -------------------------------------------------------------------
function chartPoints() {
  const span = RANGES[range];
  const cutoff = Date.now() - span;
  return state.snapshots.filter((p) => p.at >= cutoff);
}

function renderChart() {
  const pts = chartPoints();
  const model = currentModel();
  if (pts.length < 2) {
    return `<div class="empty-chart"><div>La línea aparece tras la segunda lectura completa.<br>
      <small>Wallet solo guarda fotos de sincronización completa: una lectura parcial nunca dibuja una caída falsa.</small></div></div>`;
  }
  const W = 720, H = 230, PAD = 8;
  const values = pts.map((p) => p.totalCents / 100);
  const min = Math.min(...values), max = Math.max(...values);
  const spanV = max - min || Math.max(1, max * 0.05);
  const lo = min - spanV * 0.12, hi = max + spanV * 0.12;
  const t0 = pts[0].at, t1 = pts[pts.length - 1].at || t0 + 1;
  const x = (t) => PAD + ((t - t0) / Math.max(1, t1 - t0)) * (W - PAD * 2);
  const y = (v) => H - 14 - ((v - lo) / (hi - lo)) * (H - 34);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.at).toFixed(1)},${y(p.totalCents / 100).toFixed(1)}`).join(" ");
  const area = `${line} L${x(t1).toFixed(1)},${H} L${x(t0).toFixed(1)},${H} Z`;
  const rising = values[values.length - 1] >= values[0];
  const c1 = rising ? "#3ddc97" : "#ff6b8a";
  const c2 = rising ? "#4cc9e8" : "#ffb35c";
  const changePct = values[0] > 0 ? ((values[values.length - 1] - values[0]) / values[0]) * 100 : 0;
  const fmtDate = (t) => new Date(t).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  return `
  <div class="chart-wrap" id="chartWrap">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evolución del patrimonio">
      <defs>
        <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
        </linearGradient>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${c1}" stop-opacity=".28"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#areaGrad)"/>
      <path d="${line}" fill="none" stroke="url(#lineGrad)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${x(t1)}" cy="${y(values[values.length - 1])}" r="4.5" fill="${c2}" stroke="#0b0d12" stroke-width="2"/>
    </svg>
    <div class="chart-tip" id="chartTip" hidden></div>
  </div>
  <div class="axis"><span>${fmtDate(t0)}</span>
    <span class="${rising ? "up" : "down"}">${state.privacy ? "••••" : `${changePct >= 0 ? "+" : ""}${changePct.toLocaleString("es-ES", { maximumFractionDigits: 2 })} % en el periodo`}</span>
    <span>${fmtDate(t1)}</span></div>
  <div class="chart-tools">
    <div class="seg" role="tablist" aria-label="Periodo">
      ${Object.keys(RANGES).map((r) => `<button data-range="${r}" class="${r === range ? "on" : ""}">${r}</button>`).join("")}
    </div>
    ${state.privacy ? "" : `<small>Máx ${fmtUsdPlain(max)} · Mín ${fmtUsdPlain(min)}</small>`}
  </div>`;
}

function bindChart() {
  const wrap = document.getElementById("chartWrap");
  if (!wrap) return;
  const tip = document.getElementById("chartTip");
  const pts = chartPoints();
  const move = (clientX) => {
    const rect = wrap.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (pts.length - 1));
    const p = pts[idx];
    if (!p) return;
    tip.hidden = false;
    tip.style.left = `${ratio * 100}%`;
    tip.style.top = "38%";
    const when = new Date(p.at).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    tip.innerHTML = state.privacy
      ? `<b>••••</b>${when}`
      : `<b>${fmtUsd(p.totalCents)}</b>${when}`;
  };
  wrap.addEventListener("pointermove", (e) => move(e.clientX));
  wrap.addEventListener("pointerdown", (e) => move(e.clientX));
  wrap.addEventListener("pointerleave", () => { tip.hidden = true; });
}

// --- piezas de interfaz ---------------------------------------------------------
const ICONS = {
  resumen: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  distribucion: '<circle cx="12" cy="12" r="9"/><path d="M12 3v9l7 4"/>',
  activos: '<circle cx="8" cy="8" r="5"/><path d="M13 5.5A5 5 0 1 1 18.5 13"/>',
  exposicion: '<path d="M12 3l9 5-9 5-9-5 9-5Z"/><path d="M3 13l9 5 9-5"/>',
  hitos: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 21l5-2.6L17 21l-1.5-7"/>',
  wallets: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16.5 15h.01"/>',
  eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M4 4l16 16"/><path d="M10.6 6c.5-.1.9-.1 1.4-.1 6.5 0 10 6.1 10 6.1a17 17 0 0 1-3.2 3.7M6.6 7.3A16.4 16.4 0 0 0 2 12s3.5 6.5 10 6.5c1.5 0 2.9-.4 4.1-1"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

function syncBadge(model) {
  const labels = { live: "En vivo", partial: "Parcial", error: "Sin conexión", pending: "Pendiente" };
  const at = state.lastRead?.at
    ? new Date(state.lastRead.at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
    : null;
  return `<span class="sync ${model.sync.status}"><span class="dot"></span>${labels[model.sync.status]}${at ? ` · ${at}` : ""}</span>`;
}

function distributionHtml(model) {
  if (!model.distribution.length) return `<p class="mut">Sin activos valorados todavía.</p>`;
  const bar = model.distribution.map((d) =>
    `<span style="width:${d.pct}%;background:${d.color}" title="${esc(d.label)}"></span>`).join("");
  const rows = model.distribution.map((d) => `
    <div class="dist-row">
      <span class="swatch" style="background:${d.color}"></span>
      <span class="grow">${esc(d.label)}</span>
      <span class="amt"><b>${fmtUsd(d.valueCents)}</b><small>${fmtPct(d.pct)}</small></span>
    </div>`).join("");
  return `<div class="dist-bar">${bar}</div>${rows}`;
}

function assetHtml(g) {
  const isOpen = expanded.has(g.key);
  const initials = esc(g.symbol.slice(0, 2).toUpperCase());
  const avatar = g.logoUrl
    ? `<span class="avatar"><img src="${esc(g.logoUrl)}" alt="" loading="lazy" onerror="this.parentNode.textContent='${initials}'"></span>`
    : `<span class="avatar">${initials}</span>`;
  const badges = [
    g.defiCents > 0 ? '<span class="badge defi">DeFi</span>' : "",
    g.category === "no-clasificado" ? '<span class="badge review">Revisión</span>' : "",
  ].join("");
  const detail = isOpen ? `<div class="asset-detail">
      ${g.legs.map((l) => `<div class="leg">
        <span>${esc(l.chainName)}${l.protocol ? ` → ${esc(l.protocol)}` : " → Wallet"}${l.walletLabel ? ` · ${esc(l.walletLabel)}` : ""}</span>
        <b>${fmtAmount(l.amount)} ${esc(l.symbol)}${l.valueCents != null ? ` · ${fmtUsd(l.valueCents)}` : " · sin precio"}</b>
      </div>`).join("")}
      ${g.issuer ? `<div class="leg"><span>Emisor</span><b>${esc(g.issuer)}</b></div>` : ""}
      <div class="leg"><span>Categoría</span><b>${esc(CATEGORIES[g.category]?.label ?? g.category)}</b></div>
      <div class="leg"><span>Coste de referencia</span><b>Desconocido</b></div>
      ${g.legs.find((l) => l.reviewReason) ? `<div class="review-note">${esc(g.legs.find((l) => l.reviewReason).reviewReason)}</div>` : ""}
    </div>` : "";
  return `<div class="asset">
    <button data-asset="${esc(g.key)}" aria-expanded="${isOpen}">
      ${avatar}
      <span><span class="name">${esc(g.name)}${badges}</span>
      <span class="sub" style="display:block">${fmtAmount(g.amount)} ${esc(g.symbol)}${g.issuer ? ` · ${esc(g.issuer)}` : ""}</span></span>
      <span class="val"><b>${g.unpriced && g.valueCents === 0 ? "Sin precio" : fmtUsd(g.valueCents)}</b>
      <small>${g.change24hPct != null && !state.privacy ? `${g.change24hPct >= 0 ? "+" : ""}${g.change24hPct.toFixed(2)} % 24 h` : esc(CATEGORIES[g.category]?.label ?? "")}</small></span>
    </button>${detail}
  </div>`;
}

function assetsHtml(model, onlyCategory = null) {
  const groups = onlyCategory ? model.groups.filter((g) => g.category === onlyCategory) : model.groups;
  if (!groups.length) return `<p class="mut">Sin activos en esta categoría.</p>`;
  return groups.map(assetHtml).join("");
}

// --- vistas ---------------------------------------------------------------------
function viewResumen(model) {
  const totalUsd = model.totalCents / 100;
  const goal = goalState(totalUsd, state.goalUsd);
  const ms = milestoneState(totalUsd, state.milestones, state.achievedDates);
  return `
  <div class="dash"><div>
    <section class="hero">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <span class="eyebrow">Patrimonio neto</span>${syncBadge(model)}
      </div>
      <div class="total">${fmtUsd(model.totalCents)}</div>
      <div class="split">
        <span>En wallets<b>${fmtUsd(model.walletCents)}</b></span>
        <span>En DeFi<b>${fmtUsd(model.defiCents)}</b></span>
        ${goal ? `<span>Objetivo<b>${fmtUsdPlain(goal.targetUsd)}</b></span>` : ""}
      </div>
      ${model.sync.status === "partial" || model.sync.status === "error"
        ? `<div class="sync-note">Sincronización parcial: ${esc([...new Set(model.sync.errors)].join(" · "))}. Se conserva la última foto válida de lo que no respondió; nada se ha puesto a cero.</div>`
        : ""}
      ${renderChart()}
    </section>

    <div class="section-head"><h2>Distribución</h2><small>Ordenada por valor</small></div>
    <section class="card">${distributionHtml(model)}</section>

    <div class="section-head"><h2>Activos</h2><small>${model.groups.length} en total</small></div>
    <section class="card">${assetsHtml(model)}</section>
  </div>
  <aside>
    <section class="card">
      <h2>Objetivo</h2>
      ${goal ? `
        <div style="font-size:26px;font-weight:800;letter-spacing:-.02em;margin-top:6px">${fmtUsdPlain(totalUsd)} <span class="mut" style="font-size:15px;font-weight:600">/ ${fmtUsdPlain(goal.targetUsd)}</span></div>
        <div class="progress"><span style="width:${goal.pctDone}%"></span></div>
        <small>${fmtPct(goal.pctDone)} conseguido · quedan ${fmtPct(goal.pctRemaining)} (${fmtUsdPlain(goal.remainingUsd)})</small>`
      : `<small>Sin objetivo definido.</small>`}
      ${ms.next ? `
        <div class="kv" style="margin-top:14px"><span>Próximo hito</span><b>${fmtUsdPlain(ms.next.amount)}</b></div>
        <div class="progress"><span style="width:${ms.progressToNextPct}%"></span></div>
        <small>Faltan ${fmtUsdPlain(ms.next.missingUsd)} · ${fmtPct(ms.progressToNextPct)} del hito</small>`
      : `<div class="kv" style="margin-top:14px"><span>Hitos</span><b>Todos conseguidos</b></div>`}
    </section>
    <section class="card">
      <h2>Estado de las lecturas</h2>
      ${model.checks.length ? [...new Map(model.checks.map((c) => [c.label, c])).values()].map((c) => `
        <div class="kv"><span>${esc(c.label)}</span>
        <b class="${c.status === "ok" ? "up" : c.status === "partial" ? "" : "down"}" ${c.status === "partial" ? 'style="color:var(--warn)"' : ""}>
        ${c.status === "ok" ? "Correcto" : c.status === "partial" ? "Parcial" : "Sin respuesta"}</b></div>`).join("")
      : `<small>Aún sin lecturas. Añade una wallet y actualiza.</small>`}
      ${model.review.length ? `<div class="review-note" style="margin-top:10px">${model.review.length} activo(s) en revisión pendiente: no se les inventa categoría ni precio.</div>` : ""}
    </section>
  </aside></div>`;
}

function viewDistribucion(model) {
  return `<section class="card"><h2>Distribución por categorías</h2>
    <small>Ordenada dinámicamente por valor, de más a menos.</small>
    ${distributionHtml(model)}</section>
    ${model.distribution.map((d) => `
      <div class="section-head"><h2>${esc(d.label)}</h2><small>${fmtUsd(d.valueCents)} · ${fmtPct(d.pct)}</small></div>
      <section class="card">${assetsHtml(model, d.category)}</section>`).join("")}`;
}

function viewActivos(model) {
  return `<div class="section-head" style="margin-top:4px"><h2>Activos</h2>
    <small>Agrupados entre redes y protocolos</small></div>
    <section class="card">${assetsHtml(model)}</section>
    <p class="foot">El coste de referencia se calcula desde cada depósito on-chain cuando se puede reconstruir;
    si no, se muestra «desconocido», nunca estimado como si fuera real. No es coste fiscal.</p>`;
}

function viewExposicion(model) {
  const byChain = new Map();
  for (const leg of [...model.balanceLegs, ...model.defiLegs]) {
    if (leg.valueCents == null) continue;
    byChain.set(leg.chainName, (byChain.get(leg.chainName) ?? 0) + leg.valueCents);
  }
  const chains = [...byChain.entries()].sort((a, b) => b[1] - a[1]);
  const total = model.totalCents || 1;
  const topAssets = model.groups.slice(0, 12);
  return `
  <section class="card"><h2>Exposición por blockchain</h2>
    ${chains.length ? chains.map(([name, cents]) => `
      <div class="dist-row"><span class="grow">${esc(name)}</span>
      <span class="amt"><b>${fmtUsd(cents)}</b><small>${fmtPct((cents / total) * 100)}</small></span></div>`).join("")
    : `<p class="mut">Sin datos todavía.</p>`}
  </section>
  <section class="card"><h2>Exposición por activo</h2>
    ${topAssets.length ? topAssets.map((g) => `
      <div class="dist-row"><span class="swatch" style="background:${CATEGORIES[g.category]?.color ?? "#888"}"></span>
      <span class="grow">${esc(g.name)} <small>· ${esc(g.symbol)}</small></span>
      <span class="amt"><b>${fmtUsd(g.valueCents)}</b><small>${fmtPct((g.valueCents / total) * 100)}</small></span></div>`).join("")
    : `<p class="mut">Sin datos todavía.</p>`}
  </section>`;
}

function viewHitos(model) {
  const totalUsd = model.totalCents / 100;
  const ms = milestoneState(totalUsd, state.milestones, state.achievedDates);
  const goal = goalState(totalUsd, state.goalUsd);
  return `
  <section class="card"><h2>Objetivo</h2>
    ${goal ? `<div style="font-size:30px;font-weight:800;letter-spacing:-.02em;margin-top:6px">${fmtUsdPlain(totalUsd)} <span class="mut" style="font-size:16px">/ ${fmtUsdPlain(goal.targetUsd)}</span></div>
    <div class="progress"><span style="width:${goal.pctDone}%"></span></div>
    <small>${fmtPct(goal.pctDone)} conseguido · quedan ${fmtPct(goal.pctRemaining)} (${fmtUsdPlain(goal.remainingUsd)})</small>` : ""}
    ${ms.next ? `<div class="kv" style="margin-top:16px"><span>Próximo hito</span><b>${fmtUsdPlain(ms.next.amount)} · faltan ${fmtUsdPlain(ms.next.missingUsd)}</b></div>
    <div class="progress"><span style="width:${ms.progressToNextPct}%"></span></div>` : ""}
  </section>
  <section class="card"><h2>Hitos</h2>
    ${ms.items.map((m) => `
      <div class="milestone ${m.achieved ? "done" : ""}">
        <span class="medal">${m.achieved ? "✓" : "·"}</span>
        <span class="grow"><b class="amt">${fmtUsdPlain(m.amount)}</b>
        <small style="display:block">${m.achieved
          ? (m.achievedAt ? `Conseguido el ${new Date(m.achievedAt).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}` : "Conseguido")
          : `Faltan ${fmtUsdPlain(m.missingUsd)}`}</small></span>
        <small>${fmtPct(Math.min(100, (totalUsd / m.amount) * 100))}</small>
      </div>`).join("")}
  </section>
  <section class="card"><h2>Editar objetivo e hitos</h2>
    <form id="goalForm">
      <div class="field"><label for="goalInput">Objetivo en dólares</label>
        <input id="goalInput" type="number" min="1" step="any" value="${state.goalUsd ?? ""}"></div>
      <div class="field"><label for="milestonesInput">Hitos separados por comas</label>
        <input id="milestonesInput" type="text" value="${state.milestones.join(", ")}"></div>
      <button class="btn primary" type="submit">Guardar</button>
    </form>
  </section>`;
}

function viewWallets(model) {
  const perWallet = new Map();
  for (const r of model.reads) {
    const cents = [...r.balanceLegs, ...r.defiPositions.flatMap((p) => p.tokens)]
      .reduce((s, l) => s + (l.valueCents ?? 0), 0);
    perWallet.set(r.wallet.id, cents);
  }
  return `
  <section class="card"><h2>Tus wallets</h2>
    <small>Solo direcciones públicas. Wallet nunca pide claves privadas ni frases semilla, y no puede mover fondos.</small>
    <div style="margin-top:10px">
    ${state.wallets.length ? state.wallets.map((w) => `
      <div class="wallet-row">
        <span class="avatar">${esc(w.label.slice(0, 2).toUpperCase())}</span>
        <span class="grow"><b>${esc(w.label)}</b> <span class="badge">${w.kind === "evm" ? "EVM" : w.kind === "solana" ? "Solana" : "Bitcoin"}</span>
          <span class="addr" style="display:block">${esc(shortAddr(w.address))}${perWallet.has(w.id) ? ` · ${fmtUsd(perWallet.get(w.id))}` : ""}</span></span>
        <label class="switch" title="Contar en el patrimonio">
          <input type="checkbox" data-toggle="${w.id}" ${w.countTowardGoal ? "checked" : ""}><i></i>
        </label>
        <button class="btn danger" data-remove="${w.id}" style="padding:8px 14px;min-height:40px">Quitar</button>
      </div>`).join("")
    : `<p class="mut">Todavía no hay wallets.</p>`}
    </div>
  </section>
  <section class="card"><h2>Añadir wallet</h2>
    <form id="addWalletForm">
      <div class="field"><label for="labelInput">Nombre</label>
        <input id="labelInput" type="text" placeholder="Reserva, Principal…" maxlength="40"></div>
      <div class="field"><label for="addressInput">Dirección pública (EVM, Solana o Bitcoin)</label>
        <input id="addressInput" type="text" placeholder="0x…" autocomplete="off" spellcheck="false" required></div>
      <div id="addError"></div>
      <button class="btn primary" type="submit">Añadir y leer</button>
    </form>
  </section>
  <section class="card"><h2>Tus datos</h2>
    <small>Todo se guarda en este navegador. Exporta o haz copia cuando quieras.</small>
    <div class="btn-row" style="margin-top:14px">
      <button class="btn" id="exportCsv">Exportar activos (CSV)</button>
      <button class="btn" id="exportJson">Guardar copia</button>
      <label class="btn" for="importJson" style="cursor:pointer">Restaurar copia</label>
      <input id="importJson" type="file" accept="application/json" hidden>
    </div>
  </section>`;
}

// --- render principal -------------------------------------------------------------
const NAV = [
  ["resumen", "Resumen"], ["distribucion", "Distribución"], ["activos", "Activos"],
  ["exposicion", "Exposición"], ["hitos", "Hitos"], ["wallets", "Wallets"],
];

function render() {
  const model = currentModel();
  const app = document.getElementById("app");
  const empty = state.wallets.length === 0;
  let body = "";
  if (empty && view !== "wallets") {
    body = `<section class="card empty-state">
      <div class="big">Tu patrimonio, de un vistazo</div>
      <p class="mut" style="max-width:520px;margin:0 auto 20px">Añade una dirección pública y Wallet lee saldos y DeFi en
      Ethereum, Base, Monad, Sonic, World Chain, Cronos, Solana, Bitcoin y más — con clasificación verificada por contrato,
      hitos y distribución. Solo lectura: nunca claves privadas.</p>
      <button class="btn primary" data-goto="wallets">Añadir mi primera wallet</button>
    </section>`;
  } else if (refreshing && !state.lastRead) {
    body = `<div class="skeleton" style="height:320px;margin-bottom:16px"></div>
            <div class="skeleton" style="height:180px"></div>`;
  } else {
    body = {
      resumen: viewResumen, distribucion: viewDistribucion, activos: viewActivos,
      exposicion: viewExposicion, hitos: viewHitos, wallets: viewWallets,
    }[view](model);
  }

  app.innerHTML = `
  <nav aria-label="Secciones">
    <div class="brand"><span class="mark">W</span><span>Wallet<small>Solo lectura · Web3</small></span></div>
    ${NAV.map(([id, label]) => `<button data-view="${id}" class="${view === id ? "on" : ""}">${icon(id)}${label}</button>`).join("")}
  </nav>
  <main class="page">
    <div class="topbar">
      <span class="title">${NAV.find(([id]) => id === view)[1]}</span>
      <span class="actions">
        <button class="icon-btn" id="privacyBtn" title="${state.privacy ? "Mostrar importes" : "Ocultar importes"}" aria-label="Privacidad">${icon(state.privacy ? "eyeOff" : "eye")}</button>
        <button class="icon-btn ${refreshing ? "spin" : ""}" id="refreshBtn" title="Actualizar" aria-label="Actualizar" ${refreshing ? "disabled" : ""}>${icon("refresh")}</button>
      </span>
    </div>
    ${lastError ? `<div class="error-box">${esc(lastError)}</div>` : ""}
    ${body}
    <p class="foot">Wallet es solo visualización: no custodia fondos, no firma transacciones y nunca pide claves privadas ni frases semilla.<br>
    Clasificación por contrato, red y emisor verificados; lo no verificable queda en revisión pendiente, sin precios inventados.</p>
  </main>`;

  bind(model);
}

function bind(model) {
  document.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => { view = b.dataset.view; render(); }));
  document.querySelectorAll("[data-goto]").forEach((b) =>
    b.addEventListener("click", () => { view = b.dataset.goto; render(); }));
  document.getElementById("privacyBtn")?.addEventListener("click", () => {
    state.privacy = !state.privacy; save(); render();
  });
  document.getElementById("refreshBtn")?.addEventListener("click", refresh);
  document.querySelectorAll("[data-range]").forEach((b) =>
    b.addEventListener("click", () => { range = b.dataset.range; render(); }));
  document.querySelectorAll("[data-asset]").forEach((b) =>
    b.addEventListener("click", () => {
      const key = b.dataset.asset;
      expanded.has(key) ? expanded.delete(key) : expanded.add(key);
      render();
    }));
  bindChart();

  document.getElementById("addWalletForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const address = document.getElementById("addressInput").value;
    const label = document.getElementById("labelInput").value.trim() || "Wallet";
    const check = validatePublicAddress(address);
    const errorBox = document.getElementById("addError");
    if (!check.ok) {
      errorBox.innerHTML = `<div class="error-box">${esc(check.error)}</div>`;
      return;
    }
    if (state.wallets.some((w) => w.address.toLowerCase() === check.address.toLowerCase())) {
      errorBox.innerHTML = `<div class="error-box">Esa dirección ya está añadida.</div>`;
      return;
    }
    state.wallets.push({
      id: `w${Date.now().toString(36)}`, label, address: check.address,
      kind: check.kind, countTowardGoal: true,
    });
    save();
    view = "resumen";
    refresh();
  });

  document.querySelectorAll("[data-toggle]").forEach((input) =>
    input.addEventListener("change", () => {
      const w = state.wallets.find((x) => x.id === input.dataset.toggle);
      if (w) { w.countTowardGoal = input.checked; save(); render(); }
    }));
  document.querySelectorAll("[data-remove]").forEach((b) =>
    b.addEventListener("click", () => {
      state.wallets = state.wallets.filter((w) => w.id !== b.dataset.remove);
      if (state.lastRead) {
        state.lastRead.wallets = state.lastRead.wallets.filter((r) => r.wallet.id !== b.dataset.remove);
      }
      save(); render();
    }));

  document.getElementById("goalForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const goal = Number(document.getElementById("goalInput").value);
    const milestones = document.getElementById("milestonesInput").value
      .split(",").map((s) => Number(s.trim())).filter((n) => n > 0);
    if (goal > 0) state.goalUsd = goal;
    if (milestones.length) state.milestones = [...new Set(milestones)].sort((a, b) => a - b);
    save(); render();
  });

  document.getElementById("exportCsv")?.addEventListener("click", () => {
    const rows = [["activo", "simbolo", "categoria", "cantidad", "valor_usd", "en_defi_usd", "emisor"]];
    for (const g of model.groups) {
      rows.push([g.name, g.symbol, CATEGORIES[g.category]?.label ?? g.category,
        g.amount, (g.valueCents / 100).toFixed(2), (g.defiCents / 100).toFixed(2), g.issuer ?? ""]);
    }
    download("wallet-activos.csv", rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
  });
  document.getElementById("exportJson")?.addEventListener("click", () => {
    download("wallet-copia.json", JSON.stringify(state, null, 2), "application/json");
  });
  document.getElementById("importJson")?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.wallets)) throw new Error("formato no válido");
      state = { ...defaultState(), ...parsed };
      save(); render(); refresh();
    } catch {
      lastError = "La copia no se pudo restaurar: archivo no válido.";
      render();
    }
  });
}

function download(name, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

render();
if (state.wallets.length) refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 5 * 60e3);
