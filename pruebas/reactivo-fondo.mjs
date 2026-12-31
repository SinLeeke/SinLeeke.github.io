// El fondo responde a la mano en las nueve pantallas, vuelve exacto a lo de antes, no despierta a la figura y con movimiento reducido no hace nada.
// Uso: PW=<carpeta con playwright-core> node pruebas/reactivo-fondo.mjs [id de una pantalla]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { servir, chrome, hasta } from './servidor.mjs'; import { COLORES, contraste, mezcla } from '../sitio/colores.js';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch(chrome()); let mal = 0;
/* Un lugar de cada pantalla donde se ve la trama, en computador y en celular: de dónde a dónde pasa la mano */
const PC = { voybus: [540, 660, 900, 500], divine: [100, 420, 380, 260], ufc: [880, 420, 1180, 250], velo: [720, 380, 1100, 230], rocas: [80, 430, 380, 260], algo: [80, 330, 380, 210], sobre: [860, 100, 1200, 120], visitas: [780, 795, 1150, 820], contacto: [200, 700, 640, 560] }, CEL = { voybus: [40, 440, 130, 340] };
const recorre = async (nombre, op, tema, sitios, quieto) => {
  const cx = await b.newContext({ locale: 'es-CL', ...op }), err = [], falla = [], ok = (q, v, d = '') => { if (!v) falla.push(`${q} ${d}`); }; await cx.addInitScript(t => localStorage.setItem('jj-prefs', JSON.stringify({ theme: t })), tema); const p = await cx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto(srv.url, { waitUntil: 'load' }); for (let i = 0; i < 100 && await p.evaluate(() => import('/sitio/motor.js').then(m => Object.keys(m.M.escenas).length)) < 9; i++) await p.waitForTimeout(100); /* waitForFunction no espera a una promesa */ await p.waitForTimeout(2500);
  await p.evaluate(async () => {
    const { M } = await import('/sitio/motor.js'), T = await import('/sitio/trama.js'), cv = document.querySelector('#trama'), g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); document.documentElement.style.scrollSnapType = 'none'; Object.values(M.escenas).forEach(e => { e.contada = true; e.final(); });
    window.__cuadros = 0; const limpia = CanvasRenderingContext2D.prototype.clearRect; CanvasRenderingContext2D.prototype.clearRect = function (...a) { if (this.canvas.id === 'puntos') window.__cuadros++; return limpia.apply(this, a); };
    window.__va = id => { const i = M.secciones.findIndex(s => s.id === id); scrollTo({ top: M.secciones[i].tope, behavior: 'instant' }); M.u.fija(i); M.pide(); };
    window.__lee = t => { T.congela(t); g.canvas.width = cv.width; g.canvas.height = cv.height; g.drawImage(cv, 0, 0); return new Uint32Array(g.getImageData(0, 0, cv.width, cv.height).data.buffer); };
    window.__antes = () => { window.__a = __lee(100); }; window.__cambia = () => { const d = __lee(100); let n = 0; for (let i = 0; i < d.length; i++) if (d[i] !== __a[i]) n++; return n; };
    window.__colores = () => { const d = __lee(100), s = new Set(); for (let i = 0; i < d.length; i++) s.add(d[i] & 0xffffff); return [...s].map(v => '#' + ((v & 255) << 16 | v & 0xff00 | v >> 16).toString(16).padStart(6, '0')); }; window.__estado = T.estado;
  });
  const cdp = op.hasTouch && await cx.newCDPSession(p), dedo = (type, ...q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q.length ? [{ x: q[0], y: q[1] }] : [] });
  for (const [id, [ax, ay, bx, by]] of Object.entries(sitios)) {
    if (process.argv[2] && process.argv[2] !== id) continue; await p.evaluate(id => __va(id), id); await p.waitForTimeout(900); await p.evaluate(() => __antes()); const de = `${id}:`;
    if (cdp) await dedo('touchStart', ax, ay); else await p.mouse.move(ax, ay); for (let i = 1; i <= 12; i++) { const x = ax + (bx - ax) * i / 12, y = ay + (by - ay) * i / 12; if (cdp) await dedo('touchMove', x, y); else await p.mouse.move(x, y); await p.waitForTimeout(16); }
    const pasa = await p.evaluate(() => __cambia()); if (!cdp) { await p.mouse.down(); await p.waitForTimeout(150); } const aprieta = await p.evaluate(() => __cambia()), colores = await p.evaluate(() => __colores()); if (!cdp) await p.mouse.up();
    if (quieto) { ok(`${de} con movimiento reducido no cambia nada`, !pasa && !aprieta, `${pasa} ${aprieta}`); continue; }
    ok(`${de} responde al pasar`, pasa > 300, `${pasa} px`); ok(`${de} responde al apretar`, aprieta > 300, `${aprieta} px`);
    const [fondo, tinta] = COLORES[id][tema === 'dark' ? 'oscuro' : 'claro'], suave = mezcla(fondo, tinta, .78), peor = Math.min(...colores.map(c => contraste(suave, c))); ok(`${de} el texto suave se lee sobre cualquier punto`, peor >= 4.5, peor.toFixed(2));
    if (cdp) { await dedo('touchEnd'); await p.waitForTimeout(500); await p.evaluate(id => __va(id), id); await p.waitForTimeout(900); /* el dedo también desliza la página: se vuelve al mismo lugar para comparar */ } else { await p.mouse.move(bx, by); await hasta(p, async () => !(await import('/sitio/mano.js')).mano.viva, null, 4000); await p.waitForTimeout(300); /* la onda del apretón dura 1,6 s, y ahora la figura también la sigue */ const c = await p.evaluate(() => { const c = document.querySelector('#puntos'); window.__cuadros = 0; return c.width; }); await p.waitForTimeout(300); const n = await p.evaluate(() => window.__cuadros); ok(`${de} en reposo la figura no pide cuadros`, c && n <= 1, `${n}`); await p.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))); }
    await p.waitForFunction(() => !__estado().hay, null, { timeout: 5000 }).catch(() => falla.push(`${de} no termina de irse`)); const queda = await p.evaluate(() => __cambia()); ok(`${de} vuelve exacto`, queda === 0, `${queda} px distintos`);
  }
  if (err.length) falla.push('errores: ' + [...new Set(err)].join(' | ')); await cx.close(); if (falla.length) mal++; console.log(falla.length ? `MAL  ${nombre}\n     ${falla.join('\n     ')}` : `bien ${nombre}`);
};
const pc = { viewport: { width: 1440, height: 900 } }, cel = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
await Promise.all([recorre('computador, claro', pc, 'light', PC), recorre('computador, oscuro', pc, 'dark', PC), recorre('celular, con el dedo', cel, 'light', CEL), recorre('movimiento reducido', { ...pc, reducedMotion: 'reduce' }, 'light', PC, true)]);
await b.close(); srv.cerrar(); process.exit(mal ? 1 : 0);
