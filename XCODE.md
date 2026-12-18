# Reserve en iOS con Xcode

La app iOS es la misma Reserve web, empaquetada con **Capacitor**: el proyecto
Xcode ya está generado en `ios/` y la web se copia dentro con un comando.
No hay que reescribir nada en Swift.

- Nombre de la app: **Reserve**
- Bundle ID propuesto: `com.strategyslab.reserva` (cámbialo si quieres otro;
  tiene que ser único en tu cuenta de Apple)
- iOS mínimo: 16.0
- Permisos: ninguno extra. Solo usa internet para leer datos on-chain
  públicos. No pide cámara, ubicación, contactos ni notificaciones.
- Seguridad: solo direcciones públicas, sin claves privadas ni firmas,
  igual que la web.

## Qué necesitas

1. Un **Mac** con **Xcode** instalado (App Store, gratis).
2. **Node.js 20 o superior** (nodejs.org).
3. Para probar en tu iPhone: tu Apple ID basta (gratis, la app caduca a
   los 7 días). Para TestFlight o App Store: cuenta **Apple Developer**
   (99 $/año).

## Paso a paso

```bash
# 1. Clona el repo y entra
git clone https://github.com/strategyslab/new.git reserva
cd reserva

# 2. Instala dependencias
npm install

# 3. Genera los iconos y la pantalla de inicio desde resources/
npm run ios:icons

# 4. Copia la web dentro del proyecto iOS y ábrelo en Xcode
npm run ios:open
```

> Si alguna vez borras la carpeta `ios/`, se regenera con `npm run ios:add`
> y luego `npm run ios:icons`. No hace falta si no la tocas.

Cada vez que cambies la web (`index.html`, `core.js`, `logos.js`), vuelve a
ejecutar `npm run cap:sync` para meter el cambio en la app iOS. La web de
Vercel no necesita esto: sirve la raíz directamente.

## En Xcode

1. Selecciona el proyecto **App** en la columna izquierda.
2. Pestaña **Signing & Capabilities**: marca *Automatically manage signing*
   y elige tu **Team** (tu Apple ID o tu cuenta Developer).
3. Si el Bundle ID `com.strategyslab.reserva` diera conflicto, cámbialo ahí
   por otro tuyo, por ejemplo `com.tunombre.reserva`, y pon el mismo en
   `capacitor.config.json` (`appId`).
4. Arriba, elige un simulador (por ejemplo iPhone 16) o tu iPhone conectado
   por cable, y pulsa **▶ Run**. La app se instala y arranca.
5. En tu iPhone, la primera vez: Ajustes → General → VPN y gestión de
   dispositivos → confiar en tu certificado de desarrollador.

## Cambiar nombre, icono y versión

- **Nombre**: `appName` en `capacitor.config.json` y *Display Name* en
  Xcode (target App → General). Después, `npm run cap:sync`.
- **Icono / pantalla de inicio**: edita `resources/icon.svg` (1024×1024) y
  `resources/splash.svg` (2732×2732) y ejecuta `npm run ios:icons`.
- **Versión**: en Xcode, target App → General → *Version* y *Build*
  (cada subida a TestFlight necesita un Build mayor que el anterior).

## TestFlight y App Store

1. Cuenta Apple Developer activa y app creada en
   [App Store Connect](https://appstoreconnect.apple.com) con el mismo
   Bundle ID.
2. En Xcode: destino **Any iOS Device (arm64)** → menú
   **Product → Archive**.
3. En la ventana Organizer: **Distribute App → App Store Connect → Upload**.
4. En App Store Connect, la build aparece en TestFlight en unos minutos;
   añádete como tester interno y pruébala con la app TestFlight.
5. Para publicar: rellena ficha, capturas y privacidad (la app no recoge
   datos personales; las direcciones que añades se guardan solo en el
   dispositivo) y envía a revisión.

## Problemas típicos

- **«Signing requires a development team»**: paso 2 de Xcode, elige Team.
- **La app se ve antigua tras cambiar la web**: falta `npm run cap:sync`.
- **Icono por defecto de Capacitor**: falta `npm run ios:icons`.
- **Pantalla en blanco**: comprueba que `www/` existe (`npm run build:www`)
  y vuelve a sincronizar.
