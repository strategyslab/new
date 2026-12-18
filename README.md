# Wallet

Visualización Web3 **solo lectura**, gratuita y profesional: patrimonio,
DeFi, distribución, exposición, hitos y gráfica de tus billeteras públicas.
Versión mejorada del Panel Reserva Estratégica, conservando las funciones de
la app `billetera` (multichain, Morpho, Solana, Bitcoin, objetivo e hitos
editables, CSV, copia/restauración JSON, ENS).

**Seguridad:** solo direcciones públicas. Nunca claves privadas ni frases
semilla (se rechazan si se pegan), sin firmas, sin mover fondos.

## Ejecutar

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest: 7 casos de aceptación + extras
npm run build      # build de producción
npm run test:e2e   # Playwright (requiere build previo y navegadores)
```

## Variables de entorno

Copia `.env.example` a `.env.local`:

| Variable | Para qué |
| --- | --- |
| `ZERION_API_KEY` | Zerion en servidor (proxy + caché + rate limit). Sin clave: fallback on-chain/LI.FI declarado. |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cuentas Supabase. Sin ellas: modo local en el navegador. |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor, si se activan tareas con service role. |
| `TEST_WALLET_EVM` / `TEST_WALLET_SOLANA` | Wallets de prueba para validación manual. Nunca en código. |

Supabase: aplica `supabase/migrations/0001_wallet.sql` (tablas con RLS por
usuario) en tu proyecto y rellena las variables.

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework Next.js, `vercel.json` incluido).
2. Añade las variables de entorno de arriba en el proyecto.
3. Deploy. La clave de Zerion y la service role quedan solo en servidor.

## Reglas de datos

Patrimonio = wallets + DeFi verificado sin doble conteo. Clasificación solo
por contrato + red + emisor verificados; clones a revisión pendiente; sin
precios inventados ni ceros silenciosos. Coste de referencia desde cada
depósito o «desconocido». Sincronización honesta por fuente; snapshots solo
con sync completa. Detalle y limitaciones en `docs/ESTADO-Y-VALIDACION.md`.

## Estructura

- `app/` — interfaz (Resumen, Distribución, Activos, Exposición, Hitos, Wallets) y Route Handlers (`/api/portfolio`, `/api/history`, `/api/ens`).
- `lib/core.ts` — núcleo puro de integridad (clasificación, coste, hitos, sync).
- `lib/server/` — fuentes de datos e indexador Transfer.
- `tests/`, `e2e/` — Vitest y Playwright.
