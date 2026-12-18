# Wallet

**Visualización Web3 multichain de solo lectura.** Añade direcciones públicas y Wallet lee saldos y posiciones DeFi, los clasifica por contrato verificado, y muestra patrimonio, distribución, exposición, objetivo e hitos — sin muros de pago y sin pedir jamás una clave privada.

> Wallet nunca custodia fondos, nunca firma transacciones y nunca pide claves privadas ni frases semilla. Si pegas algo que parezca una, lo rechaza y te avisa. Solo direcciones públicas.

## Qué hace

- **Wallets** EVM, Solana y Bitcoin por dirección pública, con nombre propio y opción de incluir/excluir del total sin borrarla. Los datos viven en tu navegador (`localStorage`); no hay servidor que custodie nada.
- **Patrimonio** = saldos en wallets + posiciones DeFi verificadas, sin doble conteo, con gráfica histórica real (1H / 1D / 1S / 1M / 1A / Máx). Solo se guardan fotos de sincronización **completa**: una lectura parcial nunca dibuja una caída falsa.
- **Activos agrupados** entre redes y protocolos (nunca fragmentados por red), ordenados por valor, con logos y desglose al expandir.
- **Categorías**: Criptomonedas, Acciones tokenizadas, Metales, Stablecoins y Pendiente de revisión. La distribución se ordena dinámicamente por valor.
- **Clasificación por contrato + red + emisor verificados, nunca solo por símbolo.** Un clon con el mismo símbolo (WLD, wARS, AAPLc, XAUt…) va a revisión pendiente; el mismo subyacente con distinto emisor (ANTc de Coinbase vs ANTx de xStocks) son tarjetas distintas.
- **DeFi leído donde vive**: Aave v4 directamente de sus spokes on-chain (un depósito ahí no genera token recibo y los agregadores no lo ven), Morpho (vaults y mercados), y saldos multichain vía LI.FI. Identidad estable de posiciones: los LP se identifican por su NFT, sin duplicados entre actualizaciones.
- **Sincronización honesta**: cada fuente (LI.FI, Aave v4, Morpho, precios…) muestra su estado. Si una red o protocolo no responde, se conserva su última foto válida y se avisa; nada se convierte en cero.
- **Objetivo e hitos personalizados** (por defecto 1, 5, 10, 25, 50, 100, 250, 500, 750, 1.000… $) con fecha de consecución y progreso real hacia el siguiente hito.
- **Privacidad**: botón de ojo que oculta todos los importes manteniendo la gráfica visible sin cifras. Persiste entre secciones y recargas.
- **Exportación** de activos a CSV y copia/restauración completa en JSON.
- **Coste de referencia** (núcleo): media ponderada desde cada depósito, conservado entre wallets propias y al entrar/salir de DeFi; si no se puede reconstruir, «desconocido», nunca inventado. No es coste fiscal. La reconstrucción on-chain automática del historial de depósitos está en la hoja de ruta (ver `docs/ESTADO-Y-VALIDACION.md`).

Redes EVM: Ethereum, Base, Polygon, Arbitrum, Optimism, BNB Chain, Avalanche, Monad, Sonic, World Chain y Cronos, más Solana y Bitcoin.

## Ejecutarlo

Sin build ni dependencias. Solo necesitas Node ≥ 18 para el servidor local y los tests:

```bash
npm start        # http://localhost:4173
npm test         # tests del núcleo (sin red)
```

O sirve la carpeta con cualquier servidor estático (GitHub Pages, Netlify, Vercel…): es HTML/CSS/JS plano.

## Arquitectura

```
index.html          Entrada
styles.css          Diseño premium oscuro, mobile-first
src/core.js         Núcleo puro de integridad (sin red ni DOM): clasificación
                    verificada, patrimonio sin doble conteo, coste, hitos,
                    sincronización honesta, paginación, keccak-256
src/data.js         Fuentes públicas: LI.FI, RPCs (Aave v4, Solana),
                    DefiLlama (precios), Morpho Blue API, mempool.space
src/app.js          Interfaz: Resumen, Distribución, Activos, Exposición,
                    Hitos, Wallets
tests/core.test.mjs Tests de los casos de aceptación reales (node --test)
server.mjs          Servidor estático local sin dependencias
docs/               Estado y validación honestos
```

El núcleo es puro a propósito: lo que prueban los tests es exactamente lo que corre en la interfaz.

## Origen

Wallet fusiona dos proyectos de [strategyslab](https://github.com/strategyslab):

1. **[billetera](https://github.com/strategyslab/billetera)** — app web de un solo archivo: saldos multichain con LI.FI, Morpho, precios DefiLlama, Solana/Bitcoin, objetivo e hitos, exportación y copia de seguridad en el navegador.
2. **Panel de Reserva Estratégica** — panel personal probado con dinero real: registro de contratos verificados (WLD, wARS, AAPLc, ANTx/ANTc, XAUt0, shMON, Pendle YT…), lectura on-chain de Aave v4 sin token recibo, deduplicación de LP por NFT, coste desde el depósito, snapshots solo con sincronización completa y estados de lectura honestos.

El repo `billetera` queda intacto; Wallet es su sucesor.

## Seguridad

- Solo direcciones públicas. Claves privadas y frases semilla se detectan y se rechazan antes de guardar nada.
- Sin backend, sin cuentas, sin analítica: tus direcciones solo viajan a las APIs públicas que leen la cadena (LI.FI, RPCs públicos, DefiLlama, Morpho, mempool.space), igual que si las consultaras en un explorador.
- Ningún precio ni categoría se inventa: lo no verificable se muestra en revisión pendiente.

## Licencia

MIT — úsalo, fórkalo y mejóralo.
