// Rocas y "Algo más grande" responden a la mano y después quedan exactos. Uso: PW=<carpeta con playwright-core> [NAVEGADOR=<ruta>] node pruebas/reactivo-rocas-algo.mjs [parte del nombre de una prueba]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { servir, chrome } from './servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch(chrome());
const PC = { viewport: { width: 1440, height: 900 } }, CEL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }; let mal = 0; const cola = [];
const prueba = (nombre, hash, op, f) => (!process.argv[2] || nombre.includes(process.argv[2])) && cola.push(async () => {
  const cx = await b.newContext({ locale: 'es-CL', ...op }), p = await cx.newPage(), falla = [], ok = (q, v, d = '') => { if (!v) falla.push(`${q} ${d}`); }; p.setDefaultTimeout(8000); p.on('pageerror', e => falla.push('error: ' + e.message));
  try {
    await p.goto(srv.url + hash, { waitUntil: 'load' }); await p.evaluate(async () => { window.M = (await import('/sitio/motor.js')).M; });
    const c = await cx.newCDPSession(p), x = {
      dedo: (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] }),
      foto: id => p.evaluate(id => { const e = M.escenas[id].b; return ['x', 'y', 'r', 'a', 'c', 'h'].map(k => [...e[k]].join()).join('|') + JSON.stringify(M.escenas[id].lineas().map(l => l.p)); }, id), // lo que se ve, completo
      ancho: () => p.evaluate(() => { const l = M.escenas.rocas.lineas().filter(l => l.pieza === 0).flatMap(l => l.p.filter((_, i) => !(i & 1))); return Math.max(...l) - Math.min(...l); }), // de una esquina del visor a la otra
      huecos: () => p.evaluate(() => { const h = M.escenas.algo.b.h; return h.filter(v => v > .7).length; }),
      dibujos: ms => p.evaluate(ms => new Promise(r => { let n = 0; const c = CanvasRenderingContext2D.prototype, f = c.clearRect; c.clearRect = function (...a) { if (this.canvas.id === 'puntos') n++; return f.apply(this, a); }; setTimeout(() => { c.clearRect = f; r(n); }, ms); }), ms),
      quieta: async id => { let a = ''; for (let i = 0; i < 80; i++) { const z = await x.foto(id); if (z === a) return z; a = z; await p.waitForTimeout(400); } throw Error('no se queda quieta'); },
      espera: (g, a, ms = 5000) => p.waitForFunction(g, a, { timeout: ms, polling: 16 }).then(() => true, () => false),
    }; await f(p, ok, x);
  } catch (e) { falla.push('se cayó: ' + e.message.split('\n')[0]); }
  await cx.close(); if (falla.length) mal++; console.log(falla.length ? `MAL  ${nombre}\n     ${falla.join('\n     ')}` : `bien ${nombre}`);
});
const contada = ([i]) => M.escenas[i]?.contada, MENOS = n => M.escenas.algo.b.h.filter(v => v > .7).length < n;
const sinFoco = () => { const l = M.escenas.rocas.lineas().filter(l => l.pieza === 0).flatMap(l => l.p.filter((_, i) => !(i & 1))); return Math.max(...l) - Math.min(...l) < 130; }; // las esquinas ya están juntas
prueba('algo con el mouse', '#algo', PC, async (p, ok, x) => {
  await x.espera(contada, ['algo']); await p.waitForTimeout(2200); const antes = await x.quieta('algo'), h = await x.huecos();
  await p.mouse.move(700, 400); await p.mouse.move(760, 420, { steps: 4 }); ok('los aros cercanos se llenan', await x.espera(MENOS, h - 10)); await p.waitForTimeout(500); ok('con la mano quieta no dibuja', await x.dibujos(600) < 3);
  let menos = h; await p.mouse.down(); await p.mouse.up(); for (let i = 0; i < 12; i++) { menos = Math.min(menos, await x.huecos()); await p.waitForTimeout(60); } ok('nunca se llena entero', menos > h * .4, `${menos} de ${h} huecos`);
  await p.mouse.move(60, 500); await p.waitForTimeout(2200); ok('vuelve exacto', await x.quieta('algo') === antes); ok('en reposo no dibuja', await x.dibujos(700) < 3);
});
prueba('algo con el dedo', '#algo', CEL, async (p, ok, x) => {
  await x.espera(contada, ['algo']); await p.waitForTimeout(2200); const antes = await x.quieta('algo'), h = await x.huecos();
  await x.dedo('touchStart', 70, 300); ok('se llenan con el dedo abajo', await x.espera(MENOS, h - 10)); await x.dedo('touchEnd'); await p.waitForTimeout(2200); ok('vuelve exacto', await x.quieta('algo') === antes); ok('en reposo no dibuja', await x.dibujos(700) < 3);
});
prueba('rocas: las muestras sobre la foto', '#rocas', PC, async (p, ok, x) => {
  ok('termina la historia', await x.espera(() => /basalto/i.test(document.querySelector('#rocas [data-estado]').textContent), null, 15000)); await p.waitForTimeout(1500); const antes = await x.quieta('rocas');
  const r = await p.evaluate(() => { const m = M.escenas.rocas.marco; return { x: m.x + m.w / 2, y: m.y + m.h * .42 }; }), claros = () => p.evaluate(({ x, y }) => { const c = document.querySelector('#puntos'), q = c.width / c.getBoundingClientRect().width, d = c.getContext('2d').getImageData((x - 50) * q, (y - 50) * q, 100 * q, 100 * q).data; let s = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 180) s++; return s / (d.length / 4); }, r);
  const limpia = await claros(); await p.mouse.move(r.x - 40, r.y); await p.mouse.move(r.x, r.y, { steps: 4 }); await p.waitForTimeout(600); const con = await claros(); ok('aparecen los puntos', con > limpia + .1, `${limpia.toFixed(3)} a ${con.toFixed(3)}`); ok('con la mano quieta no dibuja', await x.dibujos(600) < 3);
  await p.mouse.move(60, 500); await p.waitForTimeout(1500); ok('vuelve la foto limpia', Math.abs(await claros() - limpia) < .005); ok('los puntos vuelven exactos', await x.quieta('rocas') === antes); ok('en reposo no dibuja', await x.dibujos(700) < 3);
  await p.mouse.click(r.x, r.y); ok('las esquinas se juntan', await x.espera(sinFoco, null, 1500)); ok('y pasa igual a la siguiente', await x.espera(() => /granito/i.test(document.querySelector('#rocas [data-estado]').textContent), null, 12000)); ok('las esquinas vuelven', await x.ancho() > 300);
});
prueba('rocas abierta: tocar para enfocar', '#abrir-rocas', PC, async (p, ok, x) => {
  await p.waitForTimeout(2200); const antes = await x.quieta('rocas'); await p.mouse.move(105, 600); await p.waitForTimeout(700);
  await p.mouse.down(); ok('las esquinas se juntan al apretar', await x.espera(sinFoco, null, 1500)); await p.waitForTimeout(1800); ok('siguen juntas mientras aprieta', await x.ancho() < 130); ok('sin gastar cuadros', await x.dibujos(500) < 3);
  await p.mouse.up(); ok('al soltar vuelven', await x.espera(() => M.escenas.rocas.lineas().filter(l => l.pieza === 0 && !l.h).length === 4)); await p.mouse.move(720, 890); await p.waitForTimeout(1600); ok('vuelve exacto', await x.quieta('rocas') === antes); ok('en reposo no dibuja', await x.dibujos(700) < 3);
});
prueba('rocas con el dedo: arrastrar no enfoca, tocar sí', '#rocas', CEL, async (p, ok, x) => {
  ok('termina la historia', await x.espera(() => /basalto/i.test(document.querySelector('#rocas [data-estado]').textContent), null, 15000)); await p.waitForTimeout(1200); const a = await x.ancho();
  await x.dedo('touchStart', 200, 300); let menor = a; for (let i = 1; i <= 10; i++) { await x.dedo('touchMove', 200 + i * 9, 300); menor = Math.min(menor, await x.ancho()); await p.waitForTimeout(16); } await x.dedo('touchEnd'); ok('las esquinas no llegan a juntarse', menor > a * .5, `${menor} de ${a}`); await p.waitForTimeout(1500); ok('y quedan en su lugar', Math.abs(await x.ancho() - a) < .01);
  await x.dedo('touchStart', 200, 250); await p.waitForTimeout(60); await x.dedo('touchEnd'); ok('un toque sí enfoca', await x.espera(sinFoco, null, 1500));
});
for (const id of ['rocas', 'algo']) prueba(`movimiento reducido: ${id} no responde`, '#' + id, { ...PC, reducedMotion: 'reduce' }, async (p, ok, x) => { await p.waitForTimeout(1500); const antes = await x.quieta(id); await p.mouse.move(900, 400); await p.mouse.move(1000, 420, { steps: 5 }); if (id === 'algo') await p.mouse.down(); await p.waitForTimeout(300); ok('nada se mueve', await x.foto(id) === antes); });
await Promise.all([0, 1].map(async () => { while (cola.length) await cola.shift()(); })); await b.close(); srv.cerrar(); console.log(mal ? `${mal} con fallas` : 'todo bien'); process.exit(mal ? 1 : 0);
