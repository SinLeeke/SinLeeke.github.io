// La imagen que se ve al compartir el sitio: cada proyecto con sus puntos y su color. Se saca del sitio mismo. Uso: PW=<carpeta con playwright-core> node sitio/datos/generar-og.mjs
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { servir } from '../../pruebas/servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', colorScheme: 'light', locale: 'es-CL' }); await p.goto(srv.url, { waitUntil: 'load' }); await p.waitForFunction(() => document.fonts.ready.then(() => true)); await p.waitForTimeout(1500);
await p.evaluate(async () => {
  const { COLORES } = await import('/sitio/colores.js'), { ROCAS } = await import('/sitio/datos/rocas.js'), V = (await import('/sitio/datos/voybus.js')).default, { BUTACAS } = await import('/sitio/datos/divine.js');
  document.body.innerHTML = '<canvas width="2400" height="1260" style="position:fixed;inset:0;width:1200px;height:630px;z-index:99"></canvas>'; const c = document.querySelector('canvas').getContext('2d'); c.scale(2, 2);
  const peleas = [], cos = Math.cos(Math.PI / 8), pp = .0693; for (let j = -20; j < 21; j++) for (let i = -30; i < 31; i++) { const x = (i + (j & 1) / 2) * pp, y = j * pp * .866; if (Math.abs(x) < cos && Math.abs(y) < cos && Math.abs(x) + Math.abs(y) < cos * Math.SQRT2) peleas.push([x, y, 2.35]); }
  const r = ROCAS[0], [f, t] = COLORES.voybus.claro, TOPE = 200, W = 240, H = 430;
  const col = 12, vol = [3, 6, 9, 8, 10, 12, 9, 11, 7, 5, 4, 2], dibujos = {
    voybus: Array.from({ length: V.xy.length / 2 }, (_, i) => [V.xy[2 * i], V.xy[2 * i + 1], 2]), divine: BUTACAS.map(q => [q.x, q.y, 1.7]), ufc: peleas,
    velo: vol.flatMap((v, x) => Array.from({ length: v }, (_, y) => [x, -y, 5.4])), rocas: Array.from({ length: r.p.length / 3 }, (_, i) => [r.p[3 * i] * r.w, r.p[3 * i + 1] * r.h, 1.2 + 2.5 * r.p[3 * i + 2]]) };
  c.fillStyle = f; c.fillRect(0, 0, 1200, TOPE); c.fillStyle = t; c.textBaseline = 'alphabetic'; c.font = '600 68px "Hanken Grotesk"'; c.letterSpacing = '-2px'; c.fillText('Juan José Gómez Vergara', 46, 100); c.letterSpacing = '0px'; c.font = '400 30px "Hanken Grotesk"'; c.fillText('Estudio Ingeniería en Computación en la UCN, en Antofagasta.', 48, 154);
  Object.entries(dibujos).forEach(([id, d], i) => { const [fondo, tinta] = COLORES[id].claro, x0 = i * W, xs = d.map(q => q[0]), ys = d.map(q => q[1]), [a, z, u, v] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], s = Math.min((W - 52) / (z - a), (H - 116) / (v - u)); c.fillStyle = fondo; c.fillRect(x0, TOPE, W, H); c.fillStyle = tinta;
    for (const [x, y, q] of d) { c.beginPath(); c.arc(x0 + W / 2 + (x - (a + z) / 2) * s, TOPE + (H - 56) / 2 + 4 + (y - (u + v) / 2) * s, q, 0, 7); c.fill(); } c.font = '600 26px "Hanken Grotesk"'; c.fillText({ voybus: 'VoyBus', divine: 'La Divine', ufc: 'UFC', velo: 'Velo', rocas: 'Rocas' }[id], x0 + 26, 604); });
});
await p.screenshot({ path: 'assets/og.png' }); await b.close(); srv.cerrar();
