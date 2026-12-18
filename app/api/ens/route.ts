import { NextRequest, NextResponse } from "next/server";
import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import { normalize } from "viem/ens";

export const dynamic = "force-dynamic";

// Resolución ENS en servidor con viem (solo lectura).
export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get("name")?.trim();
  if (!name || !name.includes(".")) return NextResponse.json({ error: "Nombre ENS no válido" }, { status: 400 });
  try {
    const client = createPublicClient({ chain: mainnet, transport: http("https://ethereum-rpc.publicnode.com") });
    const address = await client.getEnsAddress({ name: normalize(name) });
    if (!address) return NextResponse.json({ error: "ENS sin dirección" }, { status: 404 });
    return NextResponse.json({ name, address: address.toLowerCase() });
  } catch {
    return NextResponse.json({ error: "No se pudo resolver el ENS" }, { status: 502 });
  }
}
