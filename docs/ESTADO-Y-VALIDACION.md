# Estado y validación

## Hecho
- Next.js App Router + TypeScript estricto, Tailwind, componentes estilo shadcn, TanStack Query, Zod, Recharts, viem (ENS), PWA (manifest + service worker).
- Datos servidor: Zerion opcional vía Route Handler con caché y rate limit (clave solo en env); fallback LI.FI + RPC directo (nativos y contratos verificados en Ethereum, Base, Polygon, Arbitrum, Optimism, BNB, Avalanche, Monad, Sonic, World Chain, Cronos), Morpho vaults/Blue, Aave v4 spokes on-chain, vaults conocidos (shMON, Pendle YT), staking nativo Monad, Solana SPL/Token-2022, Bitcoin.
- Reglas del panel: patrimonio sin doble conteo, clasificación por contrato+red+emisor, clones a revisión, categorías ordenadas por USD, coste desde depósito o desconocido, sync honesta, snapshots solo completos, hitos con 25/750, ojo de privacidad persistente, secciones Resumen/Distribución/Activos/Exposición/Hitos/Wallets.
- De billetera: multichain, Morpho, precios, Solana/Bitcoin, objetivo e hitos editables, CSV, copia/restauración JSON, ENS.
- Supabase preparado (migración con RLS); sin credenciales, modo local funcional y declarado.
- Módulo de resumen diario diseñado y desactivado por defecto.
- Indexador Transfer con cursor que no avanza si el RPC falla y paginación fecha+id (API /api/history).

## Falta / limitaciones honestas
- Sin ZERION_API_KEY no hay Zerion: fallback on-chain/LI.FI declarado en la interfaz.
- Sin credenciales Supabase no hay cuentas: modo local.
- Coste/G-P: núcleo calculado y testeado; la reconstrucción automática del historial de depósitos aún no alimenta la interfaz (se muestra «desconocido», nunca inventado).
- Uniswap LP en vivo, staking Sonic y Pendle PT/LP: pendientes; LP de Zerion sí entran si hay clave.
- Descubrimiento de tokens nuevos depende de LI.FI/Zerion + contratos verificados + eventos Transfer; símbolos SPL sin resolver salvo conocidos.
- Gráfica desde snapshots propios completos; no reconstruye el pasado remoto.
- Despliegue Vercel preparado (vercel.json); no desplegado sin credenciales del propietario.

## Validación
- `npm run typecheck`, `npm test` (Vitest, 7 casos de aceptación + extras), `npm run build`, lectura real con wallets de prueba vía /api/portfolio, e2e Playwright de portada.
