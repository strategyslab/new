// Indexador de historial por eventos Transfer (solo lectura).
// Reglas: nunca avanzar el cursor si el RPC falla; rangos fallidos se
// registran para reintento; "completo" solo al llegar al bloque inicial;
// deduplicación por hash+logIndex; paginación cursor compuesto fecha+id.
import { selector, paginateMovements, type Movement } from "@/lib/core";
import { CHAINS } from "./data";

export interface TransferMovement extends Movement {
  chainId: number; chainName: string; txHash: string; logIndex: number;
  contract: string; direction: "in" | "out"; counterparty: string;
  amountRaw: string; explorerUrl: string; occurredAt: string;
}
export interface IndexerState { chainId: number; cursorBlock: number | null; failedRanges: { from: number; to: number }[]; complete: boolean }

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
void selector;

async function rpc(chainId: number, method: string, params: unknown[]): Promise<any> {
  let last: unknown = null;
  for (const url of CHAINS[chainId]?.rpcs ?? []) {
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), cache: "no-store" });
      const body = await res.json();
      if (body.error) throw new Error(body.error.message ?? "RPC error");
      return body.result;
    } catch (e) { last = e; }
  }
  throw last ?? new Error(`Sin RPC para ${chainId}`);
}

export async function scanTransfers(address: string, chainId: number, state: IndexerState, maxBlocks = 20000): Promise<{ movements: TransferMovement[]; state: IndexerState }> {
  const headHex = await rpc(chainId, "eth_blockNumber", []);
  const head = Number(BigInt(headHex));
  const to = state.cursorBlock == null ? head : Math.min(head, state.cursorBlock);
  const from = Math.max(0, to - maxBlocks);
  const topicAddr = "0x" + address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const movements: TransferMovement[] = [];
  const seen = new Set<string>();
  try {
    for (const topicPos of [1, 2]) {
      const topics: (string | null)[] = [TRANSFER_TOPIC, null, null];
      topics[topicPos] = topicAddr;
      const logs = await rpc(chainId, "eth_getLogs", [{ fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16), topics }]);
      for (const log of logs ?? []) {
        const key = `${log.transactionHash}:${log.logIndex}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const block = Number(BigInt(log.blockNumber));
        movements.push({
          id: block * 100000 + Number(BigInt(log.logIndex)),
          occurredAtMs: block, // orden por bloque hasta resolver timestamp
          occurredAt: new Date().toISOString(),
          chainId, chainName: CHAINS[chainId]?.name ?? `Red ${chainId}`,
          txHash: log.transactionHash, logIndex: Number(BigInt(log.logIndex)),
          contract: String(log.address).toLowerCase(),
          direction: topicPos === 2 ? "in" : "out",
          counterparty: "0x" + String(log.topics[topicPos === 2 ? 1 : 2]).slice(-40),
          amountRaw: String(BigInt(log.data || "0x0")),
          explorerUrl: CHAINS[chainId]?.explorer ? `${CHAINS[chainId].explorer}/tx/${log.transactionHash}` : "",
        });
      }
    }
  } catch {
    // RPC caído: cursor intacto, rango registrado para reintento.
    return { movements: [], state: { ...state, failedRanges: [...state.failedRanges, { from, to }], complete: false } };
  }
  const nextCursor = from > 0 ? from - 1 : null;
  return { movements, state: { chainId, cursorBlock: nextCursor, failedRanges: state.failedRanges, complete: from === 0 } };
}

export function historyPage(movements: TransferMovement[], cursor: { occurredAtMs: number; id: number } | null, limit = 50) {
  return paginateMovements(movements, { cursor, limit });
}
