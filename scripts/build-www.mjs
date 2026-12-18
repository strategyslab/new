// Copia la app estática (raíz) a www/, que es lo que empaqueta Capacitor.
// La web de Vercel sigue sirviendo la raíz; www/ es solo para iOS/Android.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const files = ['index.html', 'core.js', 'logos.js', 'manifest.webmanifest', 'icon.svg', 'sw.js', 'lightweight-charts.js'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www', { recursive: true });
for (const f of files) cpSync(f, `www/${f}`);
console.log('www/ listo:', files.join(', '));
