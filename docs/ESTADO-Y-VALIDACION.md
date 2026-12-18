# Estado y validación

Última actualización: 2026-12-18. Este documento dice qué está hecho, qué
falta y qué no se ha podido verificar. Nada se marca como hecho sin
evidencia.

## Hecho y verificado

- **Núcleo puro** (`src/core.js`): clasificación por contrato+red+emisor
  verificados (incluye WLD en Criptomonedas, wARS en Stablecoins, AAPLc en
  Acciones, ANTx≠ANTc, XAUt0 en Metales, shMON y Pendle YT apartados),
  patrimonio sin doble conteo, deduplicación DeFi por identidad estable
  (NFT en LP), conservación de la última foto válida por fuente caída,
  coste de referencia con media ponderada y «desconocido» honesto, hitos
  (incluye 25 $ y 750 $) y objetivo, snapshots solo con sincronización
  completa, paginación de historial con cursor compuesto fecha+id,
  rechazo de claves privadas/frases semilla y keccak-256 propio.
- **Tests**: `npm test` → 12/12 en verde (node --test, sin red). Cubren
  los 7 casos de aceptación reales del Panel de Reserva Estratégica:
  Aave v4 sin recibo, shMON con subyacente nativo 0xeeee…, Pendle YT
  apartado, LP sin duplicados tras dos actualizaciones, sincronización
  parcial honesta, clasificación por contrato (clones a revisión) y
  coste desde el depósito.
- **Lectura real on-chain** (2026-12-18, dirección pública conocida):
  LI.FI ok (167 patas de saldo), Aave v4 MAG7/Main/Main ok leídos de los
  spokes, Morpho ok tras corregir la consulta a su esquema real
  (`state{}` + `marketId`, verificado contra blue-api.morpho.org),
  precios DefiLlama ok. En una de las pasadas el RPC público de Base
  falló y el estado salió «parcial» conservando el resto: comportamiento
  buscado, no un cero silencioso.
- **Interfaz**: Resumen (patrimonio, gráfica con degradado y tooltip,
  distribución ordenada por valor, activos), Distribución, Activos,
  Exposición (por blockchain y por activo), Hitos (objetivo e hitos
  editables con fechas) y Wallets (añadir/quitar, contar o no en el
  total, exportar CSV, copia/restauración JSON). Privacidad con ojo
  persistente. Servidor local arranca y sirve index y JS con 200.

## Parcial / limitaciones conocidas

- **Coste y ganancia/pérdida en la interfaz**: el núcleo calcula coste
  desde eventos de depósito y está testeado, pero la app aún no
  reconstruye automáticamente el historial de depósitos on-chain, así
  que en pantalla el coste se muestra «Desconocido». Nunca se rellena
  con el precio actual ni con la variación 24 h.
- **Historial de movimientos**: paginación e indexador están en el
  núcleo (testeados); la vista de historial con hash/enlace a explorador
  aún no está en la interfaz.
- **DeFi**: cubiertos Aave v4 (spokes registrados) y Morpho. Uniswap
  v3/v4 LP, staking nativo (Monad/Sonic), Pendle PT/YT como posición,
  Curvance/LeverUp y lending agregado aún no se leen en vivo; la
  deduplicación por NFT y la clasificación de YT/shMON sí están en el
  núcleo y testeadas. Los saldos de tokens recibo que devuelva LI.FI se
  muestran como saldo, no como posición DeFi detallada.
- **Descubrimiento de tokens**: depende de LI.FI; redes que LI.FI no
  cubre (p. ej. Robinhood Chain) o tokens muy nuevos pueden no aparecer
  hasta que el agregador los indexe. Lo detectado sin precio verificable
  se muestra como pendiente de valoración.
- **Solana**: SOL + tokens SPL por RPC; los símbolos SPL no se resuelven
  a nombre (se muestra la mint abreviada) y el staking de validador no
  se lee. NFTs no se valoran.
- **Precios**: DefiLlama por contrato, con el precio de LI.FI y el
  `assetsUsd` de Morpho como respaldo. Sin precio verificable no se
  inventa ninguno.
- **Gráfica**: se construye con snapshots locales de sincronización
  completa desde que usas la app; no reconstruye el pasado on-chain
  anterior a tu primera lectura.
- **ENS / .sol**: aún no se resuelven; pega la dirección.
- **Alertas y resumen diario**: en hoja de ruta, no implementados.

## Hoja de ruta

1. Reconstrucción on-chain del historial y del coste por activo
   (eventos Transfer + precios históricos), con vista de historial.
2. Uniswap v3/v4 LP por NFT, staking nativo Monad/Sonic, Pendle PT/YT.
3. Estrategia objetivo 20/20/20/20/20 con desviación informativa.
4. ENS/.sol, alertas de precio/depósito y resumen diario.
5. PWA completa (service worker) e iconos propios.
