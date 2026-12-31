// VoyBus y Velo responden a la mano y, cuando se va, todo vuelve exacto a su lugar. Uso: PW=<carpeta con playwright-core> node pruebas/reactivo-voybus-velo.mjs [parte del nombre de una prueba]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { servir, chrome, cargada, hasta } from './servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch(chrome()), cola = []; let mal = 0, van = 0;
const PC = { viewport: { width: 1440, height: 900 } }, CEL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, QUIETO = { reducedMotion: 'reduce' };
const prueba = (nombre, id, op, f) => (!process.argv[2] || nombre.includes(process.argv[2])) && cola.push(async () => {
  const cx = await b.newContext({ locale: 'es-CL', ...op }), p = await cx.newPage(), falla = [], ok = (q, v, d = '') => { if (!v) falla.push(`${q} ${d}`); }; p.on('pageerror', e => falla.push('error: ' + e.message)); van++;
  try {
    await p.goto(srv.url + '#' + id, { waitUntil: 'load' });
    await cargada(p); await hasta(p, async id => !!(await import('/sitio/motor.js')).M.escenas[id], id); await p.evaluate(async id => { // lo que se mira: los puntos, las líneas y cuántas veces se dibuja
      const { M } = await import('/sitio/motor.js'), { mano } = await import('/sitio/mano.js'), v = await import('/sitio/escenas/voybus.js'), e = M.escenas[id], c = document.querySelector('#puntos').getContext('2d'), f = c.clearRect.bind(c); window.T = { M, e, v, mano, n: 0, foto: () => { e.puntos(e.b); return { r: [...e.b.r], a: [...e.b.a], c: [...e.b.c], x: [...e.b.x], y: [...e.b.y], l: JSON.stringify(e.lineas()), firmes: e.lineas().filter(l => l.pieza === undefined).length }; } }; c.clearRect = (...a) => { T.n++; f(...a); };
    }, id);
    await p.waitForFunction(() => T.e.contada, null, { timeout: 15000 }); await reposo(p); await f(p, ok, cx);
  } catch (e) { falla.push('se cayó: ' + e.message.split('\n')[0]); }
  await cx.close(); if (falla.length) mal++; console.log(falla.length ? `MAL  ${nombre}\n     ${falla.join('\n     ')}` : `bien ${nombre}`);
});
const reposo = p => p.waitForFunction(() => { const q = T.q ??= { n: -1, t: 0 }; if (q.n !== T.n) { q.n = T.n; q.t = performance.now(); } return performance.now() - q.t > 500; }, null, { timeout: 20000, polling: 50 }); // medio segundo sin dibujar
const foto = p => p.evaluate(() => T.foto()), cuadros = async (p, ms = 500) => { const a = await p.evaluate(() => T.n); await p.waitForTimeout(ms); return await p.evaluate(() => T.n) - a; };
const seVa = async p => { await p.mouse.move(720, 896); await p.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))); await p.waitForTimeout(100); await reposo(p); };
const marco = (p, id) => p.evaluate(id => { const r = document.querySelector(`#${id} .marco`).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, id), igual = (a, b) => ['r', 'a', 'c', 'x', 'y', 'l'].filter(k => String(a[k]) !== String(b[k])).join();
const barre = async (p, m, y = .5) => { for (let i = 0; i <= 20; i++) { await p.mouse.move(m.x + m.w * (.2 + .5 * i / 20), m.y + m.h * y); await p.waitForTimeout(16); } };
const ajena = p => p.evaluate(() => { const D = T.v.viajeVoybus(0, 0).de, { x, y } = T.e.b, m = T.e.marco; let j = -1, d = 0; for (let i = 0; i < x.length; i++) if (!D.has(i) && x[i] > m.x + 20 && x[i] < m.x + m.w - 20 && y[i] > 110 && y[i] < m.y + m.h) { let c = 1e9; for (const q of D) c = Math.min(c, Math.hypot(x[q] - x[i], y[q] - y[i])); if (c > d) { d = c; j = i; } } return [x[j], y[j], j]; }); // un paradero lejos de la 102

prueba('VoyBus: crecen los paraderos cercanos y se ve la línea que pasa por ahí', 'voybus', PC, async (p, ok) => {
  const antes = await foto(p), [x, y, i] = await ajena(p); await p.mouse.move(x - 30, y, { steps: 3 }); await p.mouse.move(x, y, { steps: 4 }); await p.waitForTimeout(100); await reposo(p); const con = await foto(p), sube = con.r.map((r, j) => r / antes.r[j]), mira = JSON.parse(con.l).filter(l => l.pieza === 0);
  ok('el que está debajo crece', sube[i] > 1.4, sube[i]); ok('ninguno pasa de 1,6', Math.max(...sube) <= 1.6001, Math.max(...sube)); ok('los de lejos no cambian', sube.filter(s => s > 1.001).length < 200, sube.filter(s => s > 1.001).length); ok('se ve una línea completa', mira.length === 1 && mira[0].a === 1, mira.map(l => l.a)); ok('las líneas que viajan son las mismas', con.firmes === antes.firmes);
  ok('con la mano quieta no dibuja', await cuadros(p) < 3); await seVa(p); ok('vuelve exacto', !igual(antes, await foto(p)), igual(antes, await foto(p))); ok('en reposo no dibuja', await cuadros(p) < 3);
});
prueba('VoyBus: el aviso viaja hasta la micro y otra parada a mitad de camino no salta', 'voybus', PC, async (p, ok) => {
  const r = await p.evaluate(async () => {
    const { e, v } = T, S = v.estadoVoybus, A = v.viajeVoybus(0, 0), j = [3600, 6200].map(d => A.metro.findIndex(m => m > S.s + d)), toca = q => e.toca(e.b.x[A.ids[q]], e.b.y[A.ids[q]]), primero = {}, t0 = performance.now(); let otra = false, salto = 0, antes = null, acuse = 0, u = t0;
    toca(j[0]); const pedida = S.pide[0].j === j[0] && S.pide[0].e === 'pendiente'; T.M.pide();
    while (performance.now() - t0 < 1900) { await new Promise(requestAnimationFrame); const t = performance.now() - t0; if (!otra && t > 350) { otra = true; toca(j[1]); } A.ids.forEach((i, q) => { if (q < j[0] && A.metro[q] > S.s && e.b.c[i] && primero[q] === undefined) primero[q] = t; }); const da = performance.now() - u; u += da; if (antes && da < 25) for (const i of A.ids) if (i !== A.ids[j[0]] && i !== A.ids[j[1]]) salto = Math.max(salto, Math.abs(e.b.r[i] - antes[i]) * 17 / Math.max(17, da)); antes = [...e.b.r]; acuse = Math.max(acuse, S.acuse.v); }
    return { pedida, orden: Object.entries(primero).sort((a, b) => b[0] - a[0]).map(q => q[1]), salto, acuse, quedan: S.pide.length };
  });
  ok('queda pedida al instante', r.pedida); ok('se encienden varios', r.orden.length > 2, r.orden.length); ok('en orden, desde donde se pidió hacia la micro', r.orden.every((t, i) => !i || t >= r.orden[i - 1]), r.orden.map(Math.round)); ok('ninguno salta de golpe', r.salto < 1.6, r.salto); ok('la micro acusa recibo', r.acuse > .05 && r.acuse < .2, r.acuse); ok('quedan las dos pedidas', r.quedan >= 2, r.quedan); await reposo(p); ok('al terminar no queda ninguno encendido', await p.evaluate(() => { T.e.puntos(T.e.b); return !T.v.estadoVoybus.avisos.length && !T.e.b.c.some(Boolean); }));
});
prueba('VoyBus: con el foco del teclado en una línea se ve por dónde anda', 'voybus', PC, async (p, ok) => {
  await p.click('[data-abrir=voybus]'); await p.waitForTimeout(900); const cuantas = () => p.evaluate(() => T.e.lineas().filter(l => l.pieza === 0).map(l => l.a)); ok('nada antes', !(await cuantas()).length); for (let i = 0; i < 12 && !await p.evaluate(() => document.activeElement.dataset.linea === '3'); i++) await p.keyboard.press('Tab'); await p.waitForTimeout(900); ok('con el foco se ve', String(await cuantas()) === '1', await cuantas()); await p.keyboard.press('Escape'); await p.waitForTimeout(1300); ok('al cerrar no queda', !(await cuantas()).length);
});
prueba('Velo: las columnas se empujan, el pico baja después y las bandas no cambian', 'velo', PC, async (p, ok) => {
  const antes = await foto(p), m = await marco(p, 'velo'), bandas = () => p.evaluate(() => JSON.stringify(T.e.lineas()[1].p)), era = await bandas(), suma = f => f.a.reduce((s, v) => s + v, 0); await barre(p, m); const con = await foto(p); ok('suben', suma(con) > suma(antes) + 8, suma(con) - suma(antes)); ok('la curva no se mueve', await bandas() === era);
  let suelto = false; for (let i = 0; i < 25 && !suelto; i++) { await p.waitForTimeout(16); const { a } = await foto(p); for (let c = 0; c < 40 && !suelto; c++) { const q = a.slice(c * 16, c * 16 + 16); suelto = q.some((v, f) => f > 1 && v > .5 && q[f - 1] < v - .3); } } ok('queda un punto arriba, suelto de su columna', suelto);
  await p.waitForTimeout(100); await reposo(p); ok('con la mano quieta vuelve exacto', !igual(antes, await foto(p)), igual(antes, await foto(p))); await seVa(p); ok('sin la mano también', !igual(antes, await foto(p))); ok('en reposo no dibuja', await cuadros(p) < 3);
});
prueba('Velo: al soltar una perilla la curva vibra una vez y queda donde se dejó', 'velo', PC, async (p, ok) => {
  const [x, y] = await p.evaluate(() => { const l = T.e.lineas()[6].p; return [l[0], l[1]]; }); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(x, y - 6 * i); await p.waitForTimeout(20); } await p.waitForTimeout(200);
  await p.evaluate(() => { T.v2 = []; const g = () => { const l = T.e.lineas(), c = l[1].p; T.v2.push([c[4 + 32 * 4 + 14 + 1], ...l.slice(2).map(q => q.p[1])]); if (T.v2.length < 70) requestAnimationFrame(g); }; g(); }); await p.mouse.up(); await p.waitForFunction(() => T.v2.length >= 70); await reposo(p);
  const r = await p.evaluate(() => { const v = T.v2.map(q => q[0]), fin = v.at(-1), d = v.map(q => q - fin), l = T.e.lineas(); return { max: Math.max(...d.map(Math.abs)), cola: Math.max(...d.slice(-12).map(Math.abs)), perilla: Math.max(...T.v2.map(q => Math.abs(q[5] - T.v2.at(-1)[5]))), queda: l[6].p[1] }; }); ok('vibra poco', r.max > .8 && r.max < 9, JSON.stringify(r)); ok('y se apaga', r.cola < .3, r.cola); ok('la perilla queda donde se dejó', Math.abs(r.queda - (y - 60)) < 1 && r.perilla < 1, JSON.stringify([r, y])); ok('en reposo no dibuja', await cuadros(p) < 3);
});
for (const id of ['voybus', 'velo']) {
  prueba(`${id} en celular: responde con el dedo abajo y vuelve al soltarlo`, id, CEL, async (p, ok, cx) => {
    const c = await cx.newCDPSession(p), T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchCancel' ? [] : [{ x, y }] }), antes = await foto(p), m = await marco(p, id), q = id === 'voybus' ? await p.evaluate(() => { const { x, y } = window.T.e.b; let i = 0, d = 1e9; x.forEach((v, j) => { const e = Math.hypot(v - 290, y[j] - 300); if (e < d) { d = e; i = j; } }); return [x[i], y[i]]; }) : [m.x + m.w * .5, m.y + m.h * .3];
    await T('touchStart', ...q); await p.waitForTimeout(450); const con = await foto(p); ok('responde', con.r.some((v, i) => v > antes.r[i] * 1.2)); await T('touchCancel'); await p.waitForTimeout(100); await reposo(p); ok('vuelve exacto', !igual(antes, await foto(p)), igual(antes, await foto(p)));
  });
  prueba(`${id} con movimiento reducido: no pasa nada`, id, { ...PC, ...QUIETO }, async (p, ok) => { const antes = await foto(p), m = await marco(p, id); await barre(p, m, .4); await p.waitForTimeout(200); await p.mouse.move(m.x + m.w * .5, 40); const v = await foto(p); ok('igual que antes', !igual(antes, v), igual(antes, v)); });
}
await Promise.all(Array.from({ length: 3 }, async () => { while (cola.length) await cola.shift()(); })); console.log(mal ? `${mal} de ${van} con fallas` : `${van} pruebas bien`); await b.close(); srv.cerrar(); process.exit(mal ? 1 : 0);
