import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validatePublicAddress, aggregateAssets, distributionByCategory, dedupeDefiPositions, aggregateSyncStatus, patrimonioCents } from "@/lib/core";
import { readWallet, type WalletRef } from "@/lib/server/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  wallets: z.array(z.object({ label: z.string().max(60), address: z.string().max(120) })).min(1).max(20),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Petición no válida" }, { status: 400 });
  const wallets: WalletRef[] = [];
  for (const w of parsed.data.wallets) {
    const v = validatePublicAddress(w.address);
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
    wallets.push({ label: w.label, kind: v.kind, address: v.address });
  }
  const results = await Promise.all(wallets.map((w) => readWallet(w)));
  const balanceLegs = results.flatMap((r) => r.balanceLegs);
  const defiPositions = dedupeDefiPositions(results.flatMap((r) => r.defiPositions));
  const defiLegs = defiPositions.flatMap((p) => p.tokens);
  const walletCents = balanceLegs.reduce((a, l) => a + (l.valueCents ?? 0), 0);
  const defiCents = defiLegs.reduce((a, l) => a + (l.valueCents ?? 0), 0);
  const groups = aggregateAssets([...balanceLegs, ...defiLegs]);
  const checks = results.flatMap((r) => r.checks);
  const sync = aggregateSyncStatus(checks);
  return NextResponse.json({
    totalCents: patrimonioCents(walletCents, defiCents),
    walletCents, defiCents,
    groups, distribution: distributionByCategory(groups),
    defiPositions, checks, sync,
    unpricedCount: [...balanceLegs, ...defiLegs].filter((l) => l.valueCents == null).length,
    readAt: new Date().toISOString(),
    zerionConfigured: Boolean(process.env.ZERION_API_KEY),
  });
}
