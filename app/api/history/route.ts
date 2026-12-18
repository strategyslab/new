import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validatePublicAddress } from "@/lib/core";
import { scanTransfers, historyPage, type IndexerState } from "@/lib/server/history";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  address: z.string().max(120),
  chainId: z.number().int(),
  state: z.object({ chainId: z.number(), cursorBlock: z.number().nullable(), failedRanges: z.array(z.object({ from: z.number(), to: z.number() })), complete: z.boolean() }).optional(),
  cursor: z.object({ occurredAtMs: z.number(), id: z.number() }).nullable().optional(),
  limit: z.number().int().min(1).max(200).optional(),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Petición no válida" }, { status: 400 });
  const v = validatePublicAddress(parsed.data.address);
  if (!v.ok || v.kind !== "evm") return NextResponse.json({ error: "Dirección EVM pública necesaria" }, { status: 400 });
  const state: IndexerState = parsed.data.state ?? { chainId: parsed.data.chainId, cursorBlock: null, failedRanges: [], complete: false };
  const { movements, state: nextState } = await scanTransfers(v.address, parsed.data.chainId, state);
  const page = historyPage(movements, parsed.data.cursor ?? null, parsed.data.limit ?? 50);
  return NextResponse.json({ movements: page.page, total: page.total, nextCursor: page.nextCursor, state: nextState });
}
