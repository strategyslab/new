"use client";
// Wallet — interfaz principal. Máxima información útil, mínima visible.
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORIES, DEFAULT_MILESTONES, goalState, milestoneState, shouldSaveSnapshot, validatePublicAddress, type Category, type Leg } from "@/lib/core";
import { Button, Card, Input, Badge } from "@/components/ui/primitives";
import { supabaseConfigured } from "@/lib/supabase";

interface WalletEntry { label: string; address: string }
interface Settings { targetUsd: number | null; milestones: number[]; composition: Record<string, number> }
interface Snapshot { at: number; totalCents: number }
interface Portfolio {
  totalCents: number; walletCents: number; defiCents: number;
  groups: any[]; distribution: any[]; defiPositions: any[]; checks: any[];
  sync: { status: string; errors: string[] }; unpricedCount: number; readAt: string; zerionConfigured: boolean;
}

const SECTIONS = ["Resumen", "Distribución", "Activos", "Exposición", "Hitos", "Wallets"] as const;
const RANGES = ["1H", "1D", "1S", "1M", "1A", "Máx"] as const;
const RANGE_MS: Record<string, number> = { "1H": 3600e3, "1D": 86400e3, "1S": 7 * 86400e3, "1M": 30 * 86400e3, "1A": 365 * 86400e3, "Máx": Infinity };
const TEMPLATE_COMPOSITION: Record<string, number> = { BTC: 20, "Oro tokenizado": 20, Altcoins: 20, "Acciones tokenizadas": 20, Stablecoins: 20 };

function load<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}
function save(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ } }

export default function Page() {
  const [section, setSection] = useState<(typeof SECTIONS)[number]>("Resumen");
  const [wallets, setWallets] = useState<WalletEntry[]>([]);
  const [settings, setSettings] = useState<Settings>({ targetUsd: null, milestones: DEFAULT_MILESTONES, composition: {} });
  const [privacy, setPrivacy] = useState(false);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [milestoneDates, setMilestoneDates] = useState<Record<number, string>>({});
  const [range, setRange] = useState<(typeof RANGES)[number]>("1S");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [lastGood, setLastGood] = useState<Portfolio | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setWallets(load("wallet.wallets", []));
    setSettings(load("wallet.settings", { targetUsd: null, milestones: DEFAULT_MILESTONES, composition: {} }));
    setPrivacy(load("wallet.privacy", false));
    setSnapshots(load("wallet.snapshots", []));
    setMilestoneDates(load("wallet.milestoneDates", {}));
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) save("wallet.wallets", wallets); }, [wallets, hydrated]);
  useEffect(() => { if (hydrated) save("wallet.settings", settings); }, [settings, hydrated]);
  useEffect(() => { if (hydrated) save("wallet.privacy", privacy); }, [privacy, hydrated]);

  const query = useQuery<Portfolio>({
    queryKey: ["portfolio", wallets.map((w) => w.address).join(",")],
    enabled: wallets.length > 0,
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const res = await fetch("/api/portfolio", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallets }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error de lectura");
      return data as Portfolio;
    },
  });

  const data = query.data ?? lastGood;
  useEffect(() => {
    if (!query.data) return;
    setLastGood(query.data);
    const totalUsd = query.data.totalCents / 100;
    // Snapshot solo con sync completa y live; hitos fechados al lograrse.
    if (shouldSaveSnapshot(query.data.sync)) {
      setSnapshots((prev) => {
        const next = [...prev.filter((s) => Date.now() - s.at < 400 * 86400e3), { at: Date.now(), totalCents: query.data!.totalCents }];
        save("wallet.snapshots", next);
        return next;
      });
    }
    setMilestoneDates((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const m of settings.milestones) if (totalUsd >= m && !next[m]) { next[m] = new Date().toISOString(); changed = true; }
      if (changed) save("wallet.milestoneDates", next);
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const totalUsd = (data?.totalCents ?? 0) / 100;
  const mask = (text: string) => (privacy ? "•••" : text);
  const fmt = (cents: number) => mask((cents / 100).toLocaleString("es-ES", { style: "currency", currency: "USD" }));
  const fmtUsd = (n: number) => mask(n.toLocaleString("es-ES", { style: "currency", currency: "USD" }));
  const goal = goalState(totalUsd, settings.targetUsd);
  const milestones = milestoneState(totalUsd, settings.milestones, milestoneDates);

  const chartData = useMemo(() => {
    const cutoff = Date.now() - RANGE_MS[range];
    const points = snapshots.filter((s) => s.at >= cutoff).map((s) => ({ at: s.at, total: s.totalCents / 100 }));
    if (data) points.push({ at: Date.now(), total: totalUsd });
    return points;
  }, [snapshots, range, data, totalUsd]);
  const trendUp = chartData.length < 2 || chartData[chartData.length - 1].total >= chartData[0].total;
  const chartMax = chartData.length ? Math.max(...chartData.map((p) => p.total)) : 0;
  const chartMin = chartData.length ? Math.min(...chartData.map((p) => p.total)) : 0;

  async function addWallet() {
    setFormError(null);
    let address = newAddress.trim();
    if (address.includes(".") && !address.startsWith("0x")) {
      const res = await fetch(`/api/ens?name=${encodeURIComponent(address)}`);
      const json = await res.json();
      if (!res.ok) { setFormError(json.error ?? "ENS no resuelto"); return; }
      address = json.address;
    }
    const v = validatePublicAddress(address);
    if (!v.ok) { setFormError(v.error); return; }
    if (wallets.some((w) => w.address.toLowerCase() === v.address.toLowerCase())) { setFormError("Esa wallet ya está añadida."); return; }
    setWallets([...wallets, { label: newLabel.trim() || `Wallet ${wallets.length + 1}`, address: v.address }]);
    setNewLabel(""); setNewAddress("");
  }

  function exportCsv() {
    if (!data) return;
    const rows = [["activo", "categoria", "cantidad", "valor_usd", "wallet_usd", "defi_usd"]];
    for (const g of data.groups) rows.push([g.symbol, CATEGORIES[g.category as Category]?.label ?? g.category, String(g.amount), String(g.valueCents / 100), String(g.walletCents / 100), String(g.defiCents / 100)]);
    download(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }), "wallet-activos.csv");
  }
  function exportJson() {
    download(new Blob([JSON.stringify({ wallets, settings, milestoneDates }, null, 2)], { type: "application/json" }), "wallet-copia.json");
  }
  function importJson(file: File) {
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed.wallets)) setWallets(parsed.wallets.filter((w: any) => validatePublicAddress(w.address).ok));
        if (parsed.settings) setSettings(parsed.settings);
        if (parsed.milestoneDates) setMilestoneDates(parsed.milestoneDates);
      } catch { setFormError("Copia no válida."); }
    });
  }
  function download(blob: Blob, name: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    URL.revokeObjectURL(a.href);
  }

  const syncLabel = !data ? "Pendiente" : data.sync.status === "live" ? "Live" : data.sync.status === "partial" ? "Parcial" : "Error";
  const exposureByChain = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of data?.groups ?? []) for (const leg of g.legs as Leg[]) map.set(leg.chainName ?? "?", (map.get(leg.chainName ?? "?") ?? 0) + (leg.valueCents ?? 0));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [data]);

  const distributionBlock = data && (
    <Card>
      <h2 className="mb-3 text-sm font-bold">Distribución</h2>
      <div className="mb-3 flex h-3 overflow-hidden rounded-full bg-line">
        {data.distribution.map((d: any) => <div key={d.category} style={{ width: `${d.pct}%`, background: d.color }} />)}
      </div>
      <ul className="space-y-2">
        {data.distribution.map((d: any) => (
          <li key={d.category} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
            <span className="flex-1">{d.label}</span>
            <span className="font-semibold">{fmt(d.valueCents)}</span>
            <span className="w-14 text-right text-mut">{mask(`${d.pct.toFixed(1)} %`)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );

  const assetsBlock = data && (
    <Card>
      <h2 className="mb-3 text-sm font-bold">Activos</h2>
      <ul className="divide-y divide-line">
        {data.groups.map((g: any) => (
          <li key={g.key}>
            <button className="flex w-full items-center gap-3 py-3 text-left" onClick={() => setExpanded(expanded === g.key ? null : g.key)}>
              {g.logoUrl ? <img src={g.logoUrl} alt="" className="h-9 w-9 rounded-full" /> :
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-line text-xs font-bold">{String(g.symbol).slice(0, 2).toUpperCase()}</span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{g.name}</span>
                <span className="block text-xs text-mut">{mask(`${g.amount.toLocaleString("es-ES", { maximumFractionDigits: 6 })} ${g.symbol}`)} · {CATEGORIES[g.category as Category]?.label ?? g.category}</span>
              </span>
              <span className="text-right">
                <span className="block font-semibold">{g.unpriced && g.valueCents === 0 ? "Sin valorar" : fmt(g.valueCents)}</span>
                {g.change24hPct != null && <span className={`block text-xs ${g.change24hPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{mask(`${g.change24hPct >= 0 ? "+" : ""}${g.change24hPct.toFixed(2)} % 24 h`)}</span>}
              </span>
            </button>
            {expanded === g.key && (
              <div className="space-y-1 pb-3 pl-12 text-xs text-mut">
                <p>Coste de referencia: desconocido (se reconstruye desde depósitos; la variación 24 h no es ganancia/pérdida).</p>
                {(g.legs as Leg[]).map((leg, i) => (
                  <p key={i}>{leg.chainName}{leg.protocol ? ` → ${leg.protocol}` : " → Wallet"} · {mask(`${(leg.amount ?? 0).toLocaleString("es-ES", { maximumFractionDigits: 6 })} ${leg.symbol}`)} · {leg.valueCents == null ? "sin precio verificable" : fmt(leg.valueCents)}{leg.reviewReason ? ` · ${leg.reviewReason}` : ""}</p>
                ))}
                {g.issuer && <p>Emisor: {g.issuer}</p>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {data.unpricedCount > 0 && <p className="mt-2 text-xs text-amber-300">{data.unpricedCount} activo(s) en revisión pendiente sin valoración: no suman al patrimonio.</p>}
    </Card>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-6">
      <header className="mb-5 flex items-center justify-between">
        <h1 className="text-xl font-extrabold tracking-tight">Wallet</h1>
        <Badge>{supabaseConfigured ? "Supabase conectado" : "Modo local"}</Badge>
      </header>

      {wallets.length === 0 && (
        <Card className="mb-4">
          <h2 className="mb-1 font-bold">Añade tu primera wallet pública</h2>
          <p className="mb-3 text-sm text-mut">Solo direcciones públicas (EVM, Solana, Bitcoin o ENS). Nunca claves privadas ni frases semilla: se rechazan.</p>
          <div className="space-y-2">
            <Input placeholder="Etiqueta (ej. Reserva)" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
            <Input placeholder="0x… / dirección Solana / bc1… / nombre.eth" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} />
            {formError && <p className="text-sm text-rose-400">{formError}</p>}
            <Button onClick={addWallet} className="w-full">Añadir wallet</Button>
          </div>
        </Card>
      )}

      {section === "Resumen" && (
        <div className="space-y-4">
          <section className="glass rounded-3xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-mut">Patrimonio</p>
                <p className="text-4xl font-extrabold">{data ? fmt(data.totalCents) : "—"}</p>
                {data && <p className="mt-1 text-sm text-mut">Wallets {fmt(data.walletCents)} · DeFi {fmt(data.defiCents)}</p>}
              </div>
              <div className="flex flex-col items-end gap-2">
                <button aria-label="Privacidad" onClick={() => setPrivacy(!privacy)} className="rounded-full border border-line bg-card px-3 py-2 text-sm">{privacy ? "🙈" : "👁"}</button>
                <Badge className={syncLabel === "Live" ? "text-emerald-300" : syncLabel === "Parcial" ? "text-amber-300" : "text-rose-300"}>{syncLabel}</Badge>
              </div>
            </div>
            {data && data.sync.errors.length > 0 && <p className="mt-2 text-xs text-amber-300">Parcial: {data.sync.errors.slice(0, 4).join(", ")}{data.sync.errors.length > 4 ? "…" : ""}. Se conserva la última foto válida.</p>}
            {goal && (
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs text-mut"><span>Objetivo {fmtUsd(goal.targetUsd)}</span><span>{mask(`${goal.pctDone.toFixed(2)} % · faltan ${goal.remainingUsd.toLocaleString("es-ES", { style: "currency", currency: "USD" })}`)}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-acc" style={{ width: `${goal.pctDone}%` }} /></div>
              </div>
            )}
            <div className="mt-4 flex items-center justify-between">
              <div className="flex rounded-full border border-line bg-card p-1">
                {RANGES.map((r) => <button key={r} onClick={() => setRange(r)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${range === r ? "bg-acc text-white" : "text-mut"}`}>{r}</button>)}
              </div>
              <Button variant="outline" onClick={() => query.refetch()} disabled={query.isFetching || wallets.length === 0}>{query.isFetching ? "Actualizando…" : "Actualizar"}</Button>
            </div>
            <div className="mt-3 h-44">
              {chartData.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={trendUp ? "#2ee6a8" : "#fb7185"} stopOpacity={0.45} />
                        <stop offset="100%" stopColor={trendUp ? "#22d3ee" : "#fb923c"} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="at" hide />
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Tooltip contentStyle={{ background: "#14161d", border: "1px solid #232633", borderRadius: 12 }} formatter={(v: any) => [privacy ? "•••" : fmtUsd(Number(v)), "Patrimonio"]} labelFormatter={(at: any) => new Date(Number(at)).toLocaleString("es-ES")} />
                    <Area type="monotone" dataKey="total" stroke={trendUp ? "#2ee6a8" : "#fb7185"} strokeWidth={2.5} fill="url(#trend)" dot={false} activeDot={{ r: 4 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <p className="flex h-full items-center justify-center text-sm text-mut">Historial insuficiente en este rango: la gráfica crece con cada sincronización completa.</p>}
            </div>
            {chartData.length >= 2 && <p className="text-xs text-mut">Máx {fmtUsd(chartMax)} · Mín {fmtUsd(chartMin)} · Actual {fmtUsd(totalUsd)}</p>}
            {data && <p className="mt-1 text-xs text-mut">Actualizado {new Date(data.readAt).toLocaleTimeString("es-ES")} · {fmt(data.totalCents)}{data.zerionConfigured ? " · Zerion activo" : " · Zerion sin clave (fallback on-chain)"}</p>}
            {query.isError && <p className="mt-1 text-xs text-rose-400">La última lectura falló; se muestra la foto anterior.</p>}
          </section>
          {distributionBlock}
          {assetsBlock}
        </div>
      )}

      {section === "Distribución" && <div className="space-y-4">{distributionBlock ?? <Card>Añade una wallet para ver la distribución.</Card>}
        <Card>
          <h2 className="mb-2 text-sm font-bold">Composición objetivo</h2>
          {Object.keys(settings.composition).length === 0
            ? <Button variant="outline" onClick={() => setSettings({ ...settings, composition: TEMPLATE_COMPOSITION })}>Usar plantilla 20/20/20/20/20</Button>
            : <ul className="space-y-2">{Object.entries(settings.composition).map(([k, v]) => (
                <li key={k} className="flex items-center gap-2 text-sm"><span className="flex-1">{k}</span>
                  <Input className="w-20" type="number" value={v} onChange={(e) => setSettings({ ...settings, composition: { ...settings.composition, [k]: Number(e.target.value) } })} /><span className="text-mut">%</span></li>
              ))}</ul>}
        </Card>
      </div>}

      {section === "Activos" && (assetsBlock ?? <Card>Añade una wallet para ver activos.</Card>)}

      {section === "Exposición" && data && (
        <div className="space-y-4">
          <Card><h2 className="mb-3 text-sm font-bold">Por activo</h2>
            <ul className="space-y-2">{data.groups.map((g: any) => (
              <li key={g.key} className="flex text-sm"><span className="flex-1">{g.symbol}</span><span className="font-semibold">{fmt(g.valueCents)}</span><span className="w-16 text-right text-mut">{mask(data.totalCents ? `${((g.valueCents / data.totalCents) * 100).toFixed(1)} %` : "—")}</span></li>
            ))}</ul></Card>
          <Card><h2 className="mb-3 text-sm font-bold">Por blockchain</h2>
            <ul className="space-y-2">{exposureByChain.map(([chain, cents]) => (
              <li key={chain} className="flex text-sm"><span className="flex-1">{chain}</span><span className="font-semibold">{fmt(cents)}</span><span className="w-16 text-right text-mut">{mask(data.totalCents ? `${((cents / data.totalCents) * 100).toFixed(1)} %` : "—")}</span></li>
            ))}</ul></Card>
        </div>
      )}

      {section === "Hitos" && (
        <Card>
          <h2 className="mb-1 text-sm font-bold">Hitos</h2>
          {milestones.next && <p className="mb-3 text-sm text-mut">Próximo hito: {fmtUsd(milestones.next.amount)} · faltan {fmtUsd(milestones.next.missingUsd)} ({mask(`${milestones.progressToNextPct.toFixed(1)} %`)})</p>}
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-acc" style={{ width: `${milestones.progressToNextPct}%` }} /></div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {milestones.items.map((m) => (
              <li key={m.amount} className={`rounded-xl border p-3 text-sm ${m.achieved ? "border-emerald-500/40 bg-emerald-500/10" : "border-line"}`}>
                <span className="font-bold">{fmtUsd(m.amount)}</span>
                <span className="block text-xs text-mut">{m.achieved ? (m.achievedAt ? `Logrado ${new Date(m.achievedAt).toLocaleDateString("es-ES")}` : "Logrado") : `Faltan ${fmtUsd(m.missingUsd)}`}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {section === "Wallets" && (
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 text-sm font-bold">Tus wallets (solo lectura)</h2>
            <ul className="space-y-2">
              {wallets.map((w) => (
                <li key={w.address} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{w.label}</span><span className="block truncate text-xs text-mut">{w.address}</span></span>
                  <Button variant="ghost" onClick={() => setWallets(wallets.filter((x) => x.address !== w.address))}>Quitar</Button>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2">
              <Input placeholder="Etiqueta" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
              <Input placeholder="Dirección pública o ENS" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} />
              {formError && <p className="text-sm text-rose-400">{formError}</p>}
              <Button onClick={addWallet} className="w-full">Añadir wallet</Button>
            </div>
          </Card>
          <Card>
            <h2 className="mb-3 text-sm font-bold">Objetivo</h2>
            <Input type="number" placeholder="Objetivo en USD (ej. 15000)" value={settings.targetUsd ?? ""} onChange={(e) => setSettings({ ...settings, targetUsd: e.target.value ? Number(e.target.value) : null })} />
          </Card>
          <Card>
            <h2 className="mb-3 text-sm font-bold">Datos</h2>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={exportCsv} disabled={!data}>Exportar CSV</Button>
              <Button variant="outline" onClick={exportJson}>Copia JSON</Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()}>Restaurar JSON</Button>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
            </div>
            <p className="mt-3 text-xs text-mut">{supabaseConfigured ? "Supabase configurado: auth y datos por usuario con RLS." : "Sin Supabase: todo se guarda en este navegador. Configura las variables NEXT_PUBLIC_SUPABASE_* para cuentas."}</p>
          </Card>
          {data && <Card><h2 className="mb-2 text-sm font-bold">Fuentes</h2>
            <ul className="space-y-1 text-xs text-mut">{data.checks.map((c: any, i: number) => <li key={i}>{c.status === "ok" ? "✓" : c.status === "partial" ? "◐" : "✗"} {c.label}{c.error ? ` — ${c.error}` : ""}</li>)}</ul></Card>}
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-[#101116f2] pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-3xl">
          {SECTIONS.map((s) => (
            <button key={s} onClick={() => setSection(s)} className={`flex-1 py-3 text-[11px] font-semibold ${section === s ? "text-ink" : "text-mut"}`}>{s}</button>
          ))}
        </div>
      </nav>
    </div>
  );
}
