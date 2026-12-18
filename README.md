# Reserve — v34

**v34:** Resumen contabiliza wallet + protocolos (precio nativo ETH en todas las redes ETH, desglose En wallet/En DeFi desde el núcleo con walletTotal+defiTotal=patrimonio=categorías) y actualización instantánea: fuentes y precios en paralelo con pintado parcial, precios por contrato al momento, refresco encolado si se toca durante una lectura, al volver a la pestaña y cada 30 s–15 min, con hora de última lectura. **v33:** deduplicación por identidad económica (misma posición por varias fuentes suma una vez), tokens flagged/clones fuera sin aparecer ni sumar, y gráfica/precios saneados contra Infinity/NaN con último punto igual al patrimonio real. **v32:** shares de vault (Morpho Gauntlet/Moonwell…) y liquid staking (MaticX…) desenvueltos a su subyacente verificado on-chain y contabilizados como el activo que son en DeFi, sin caer en «Pendiente de revisión» ni doble conteo. **v31:** icono de pantalla de inicio/PWA en PNG real (180/192/512, R blanca con pata dorada sobre negro servido por `api/icon.js`; iOS no acepta SVG como apple-touch-icon). **v30:** arranque sin pantalla en blanco (pinta datos guardados, lecturas en paralelo con pintado parcial y watchdog con reintento; timeout compatible con Safari) y reconocimiento amplio de activos: descubrimiento LI.FI + Multicall3 por red, tokens listados con precio por contrato cuentan en el patrimonio, Uniswap v4 LP on-chain (liquidez/ticks/precio del pool), Curvance y tokens de posición ERC-4626/aToken desenvueltos a su subyacente sin doble conteo, NVDAx/wNVDAx/WMON/WSOL verificados, más redes nativas. **v29:** sin ejemplo al añadir wallet. **v27:** gráfica reconstruida desde la blockchain y ojo de privacidad. **v25:** Lightweight Charts, Inter, blanco/negro puros.

**v18:** nombre Reserve, pantalla de Ajustes (apariencia, principal, objetivo/composición, alertas y datos), gráfica por minutos desde la creación, personalización persistente. **v16 (cierre + iOS):** app terminada y preparada para iPhone con Xcode vía Capacitor: proyecto `ios/` generado (nombre Reserve, bundle id `com.strategyslab.reserva`, iOS 16+, sin permisos extra), `capacitor.config.json`, scripts `build:www`/`cap:sync`/`ios:open`/`ios:icons`, icono y splash de la marca en `resources/`, guía paso a paso en [XCODE.md](XCODE.md). PWA completa: manifest con icono, service worker de shell (datos siempre de red), metas iOS y safe-area. La web sigue en Vercel sirviendo la raíz.

Versión reconstruida con la cara y las funciones de `strategyslab/billetera`
(Resumen, Activos, DeFi, Distribución, Hitos, Wallets; widgets BTC/ETH; tema
auto/claro/oscuro; ojo de privacidad; CSV y copia JSON) y las reglas de datos
del Panel Reserva Estratégica por debajo: clasificación por contrato+red+emisor
verificados (WLD, wARS, AAPLc, shMON, Pendle YT), Aave v4 por spokes, Morpho
on-chain, staking Monad/Sonic, Cronos y World Chain, hitos con 25 $ y 750 $,
coste desde depósito o «desconocido», snapshots solo con sync completa.

v15: Cronos auditado on-chain y contabilizado con precio y logo reales (CRO, LCRO Earn/Veno, VVS con precio Blockscout, VRB/VFB sin valorar visibles); logos LCRO/VVS incrustados y de red World/Robinhood; nueva pestaña Historial blockchain (Blockscout completo en Cronos/Ethereum, Solana RPC, Bitcoin mempool, Transfer recientes por RPC en el resto, deduplicado con hash y explorador, filtros y cobertura declarada por red); pulido premium con marca, microinteracciones y organización móvil/escritorio.

v14: gráfica sin selector de tiempo, solo desde la creación (primer snapshot completo) hasta el total actual, contando bien; widgets BTC/ETH aún más pequeños lado a lado con info completa y lo que falta en activo y $; Cronos contabiliza Earn (LCRO de Veno, staking CRO), VVS y tokens boost VRB/VFB visibles sin precio inventado, con descubrimiento completo de tokens vía Blockscout (LI.FI no devuelve Cronos); lectura de tokens conocidos conserva la última foto si el RPC falla.

v13: bloques de Resumen arrastrables manteniendo pulsado el bloque entero, sin icono (táctil, ratón y flechas), orden persistente y en la copia JSON; widgets BTC/ETH pequeños lado a lado bajo el objetivo; estadísticas solo Ganado en DeFi y Mayor posición con logo; gráfica con punto vivo que termina en el total actual y ancla real por rango; lectura completa con RPC de respaldo y aislamiento por posición (Morpho/Aave v4/tokens conocidos), sin duplicar la misma posición entre fuentes. Buscador y ordenación de activos, favoritos, alertas locales, exploradores, ENS, compartir, compacto, atajos, historial e Instalar PWA.

- `index.html` + `core.js`: app estática sin build. Servir la raíz.
- `tests/acceptance.test.mjs`: `node --test tests/acceptance.test.mjs` (17/17 con core.test.mjs).
- Los archivos Next.js de la v2 quedan en el repo (push-files no borra
  remotos) pero `vercel.json` sirve la raíz estática; no estorban.

---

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

## Reserve v25 — recursos y licencias

- Gráficas: TradingView Lightweight Charts™ 4.2.3 vendorizada en
  `lightweight-charts.js` (Apache License 2.0, atribución visible en la app).
  Gráfica principal con selección de tiempo 1H/1D/1S/1M/1A/Máx sobre la
  serie real por minuto; detalle de precios en línea/velas con volumen.
- Fuente: Inter (SIL Open Font License 1.1) vía Google Fonts.
- Interfaz: modo claro blanco puro, modo oscuro negro puro, cristal
  transparente personalizable en Ajustes (tema, acento, densidad).

## Reserve v26 — gráfica fiable y limpieza

- Gráfica principal y de detalle con saneado de datos (sin duplicados, NaN ni
  futuros), aislamiento de errores y dibujo SVG de reserva si la librería no
  carga; el último punto es siempre el patrimonio real leído.
- Service worker v26: solo cachea respuestas correctas; scripts con versión.
- Sin tarjeta «Redes soportadas», sin logos de red en las tarjetas de activos
  (se agrupan entre redes), sin personalización de colores; Ajustes móvil
  compactos. Contratos Cronos corregidos: USDC de Circle en Cronos y VVS.
- Capturas de presentación con la wallet pública vitalik.eth en
  `workspace/qa-reserve-vitalik/` (solo QA, no es wallet por defecto).

## Reserve v27 — gráfica desde la blockchain y ojo de privacidad

- La gráfica principal se reconstruye desde la blockchain, no desde la
  creación de la app: saldos históricos por bloque (archivo RPC en lote,
  con fallbacks), posiciones DeFi históricas donde hay lectura por bloque
  (Morpho, Aave v4, staking Monad/Sonic), Solana y Bitcoin por sus
  transacciones, y precios históricos de DefiLlama, sin claves. Rangos
  1H/1D/1S/1M/1A/Máx (Máx: semanal el último año y mensual hasta 10 años).
  Lo que una fuente no da se declara como cobertura parcial en la propia
  gráfica; nunca se inventan puntos ni se disfraza la serie local de
  blockchain (solo se muestra, etiquetada, mientras se reconstruye).
  Caché prudente por rango en el dispositivo.
- Ojo de privacidad arreglado: el botón no tenía manejador. Al ocultar se
  tapan todos los saldos e importes en todas las pestañas y en la gráfica
  (línea visible sin valores), persiste entre pestañas y recargas, y al
  mostrar vuelven.

## Reserve v28 — primera wallet desde Resumen

- El estado vacío de Resumen lleva el formulario completo para añadir la
  primera wallet sin ir a Wallets: dirección pública o ENS, nombre
  opcional, validación con rechazo de claves privadas/frases semilla y
  lectura inmediata. Misma lógica compartida que el formulario de Wallets.

## Reserve v29 — placeholder neutro al añadir wallet

- El formulario de primera wallet en Resumen ya no usa ninguna wallet de
  ejemplo: el placeholder es «Dirección pública o ENS», igual de neutro
  que el de Wallets.
