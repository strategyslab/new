// Módulo de resumen diario (diseñado, desactivado por defecto).
// Un solo mensaje con imagen de la gráfica; objetivo leído de la
// configuración, nunca hardcodeado. Activar con DAILY_SUMMARY_ENABLED=1
// y un canal (WhatsApp/Telegram/email) configurado por el propietario.
export interface DailySummaryInput {
  totalUsd: number; change24hPct: number | null; targetUsd: number | null;
  categories: { label: string; valueUsd: number; pct: number }[];
  topAssets: { symbol: string; valueUsd: number }[];
  syncErrors: string[]; chartPngBase64?: string;
}
export function buildDailySummary(input: DailySummaryInput): { text: string; chartPngBase64?: string } {
  const fmt = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "USD" });
  const lines = [
    `Patrimonio: ${fmt(input.totalUsd)}${input.change24hPct != null ? ` (${input.change24hPct >= 0 ? "+" : ""}${input.change24hPct.toFixed(2)} % en 24 h)` : ""}`,
    input.targetUsd ? `Objetivo: ${fmt(input.targetUsd)} · faltan ${fmt(Math.max(0, input.targetUsd - input.totalUsd))}` : null,
    ...input.categories.map((c) => `${c.label}: ${fmt(c.valueUsd)} (${c.pct.toFixed(1)} %)`),
    `Principales: ${input.topAssets.slice(0, 5).map((a) => `${a.symbol} ${fmt(a.valueUsd)}`).join(" · ")}`,
    input.syncErrors.length ? `Sincronización parcial: ${input.syncErrors.join(", ")}` : "Sincronización completa.",
  ].filter(Boolean) as string[];
  return { text: lines.join("\n"), chartPngBase64: input.chartPngBase64 };
}
export const dailySummaryEnabled = process.env.DAILY_SUMMARY_ENABLED === "1";
