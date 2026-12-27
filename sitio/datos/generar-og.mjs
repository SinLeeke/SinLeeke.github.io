// La imagen que se ve al compartir el sitio (assets/vista-previa.png, 1200 × 630): la primera pantalla de verdad, con el nombre grande para que se lea en chico.
// Se saca del sitio mismo: si cambia la portada, se vuelve a correr. Uso: PW=<carpeta con playwright-core> node sitio/datos/generar-og.mjs [archivo]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { servir } from '../../pruebas/servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch({ channel: 'chromium' });
// la pantalla mide 800 × 420 y se agranda 1,5 veces: así las líneas del mapa quedan gruesas y se distinguen aunque la imagen se vea de 300 px
const p = await b.newPage({ viewport: { width: 800, height: 420 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce', colorScheme: 'light', locale: 'es-CL' });
await p.addInitScript(() => addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style'); document.head.append(s);
  s.textContent = `html { scroll-snap-type: none; } #barra, #lista, .vb-casa, .acciones, .estado, .salta { display: none !important; }
    #voybus { min-height: 420px !important; height: 420px; } #voybus .marco { flex: none !important; height: 196px !important; min-height: 0 !important; margin: 0 !important; }
    #voybus .texto { position: absolute !important; left: 40px; bottom: 34px; width: auto !important; margin: 0 !important; padding: 0 !important; background: none !important; }
    #voybus h1 { font-size: 78px !important; line-height: .98 !important; letter-spacing: -.04em !important; white-space: pre-line; } #voybus .t3 { margin-top: 14px !important; font-size: 27px !important; line-height: 1.2 !important; letter-spacing: -.012em; white-space: nowrap; }`;
}));
await p.goto(srv.url, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1500);
await p.evaluate(async () => { const { mide } = await import('/sitio/motor.js'); document.querySelector('#voybus h1').textContent = 'Juan José\nGómez Vergara'; document.querySelector('#voybus .t3').textContent = 'Estudiante de Ingeniería en Computación'; mide(); });
await p.waitForTimeout(700); await p.screenshot({ path: process.argv[2] || 'assets/vista-previa.png' }); await b.close(); srv.cerrar();
