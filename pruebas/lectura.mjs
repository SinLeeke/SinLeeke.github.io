// Leer una sección larga y entrar o salir de ella con el dedo: la hoja de Visitas y el teléfono de VoyBus no se separan de lo que dibuja el lienzo, ni aunque el scroll le llegue tarde al código (Safari del iPhone).
// Uso: PW=<carpeta con playwright-core> [FOTOS=<carpeta>] node pruebas/lectura.mjs [celular o computador]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path'; import { servir, chrome } from './servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), F = process.env.FOTOS; if (F) fs.mkdirSync(F, { recursive: true });
const b = await chromium.launch(chrome()); let mal = 0;
const DIBUJO = n => ({ id: `d${n}`, mensaje: 'Un mensaje de prueba', autor: 'Prueba', color: 0x1d7161e, estado: 'aprobada', creada: new Date(Date.now() - n * 6e4).toISOString(), dibujo: { w: 256, h: 192, trazos: [[0x1d7161e, 10, 60, 90, 40, -30, 40, 30, 40, -30]] } });
for (const [q, op] of [['celular', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['computador', { viewport: { width: 1440, height: 900 } }]]) {
  if (process.argv[2] && !q.includes(process.argv[2])) continue;
  const srv = await servir(); srv.dibujos.push(DIBUJO(3), DIBUJO(2), DIBUJO(1)); const cx = await b.newContext({ locale: 'es-CL', ...op }); await cx.addInitScript(() => localStorage.setItem('jj-prefs', JSON.stringify({ theme: 'light' })));
  const p = await cx.newPage(), falla = [], ok = (n, v, d = '') => { if (!v) falla.push(`${n} ${d}`); }; p.on('pageerror', e => falla.push('error: ' + e.message));
  try {
    await p.goto(srv.url, { waitUntil: 'load' }); await p.waitForFunction(() => import('/sitio/motor.js').then(m => Object.keys(m.M.escenas).length === 9)); await p.waitForTimeout(3500);
    await p.evaluate(async () => {
      const { M } = await import('/sitio/motor.js'), { Tejido } = await import('/sitio/viaje.js'); window.M = M; document.documentElement.style.scrollSnapType = 'none'; Object.values(M.escenas).forEach(e => { e.contada = true; e.final(); });
      const mueve = Tejido.prototype.mueve; Tejido.prototype.mueve = function (...a) { mueve.apply(this, a); window.__t = { t: performance.now(), f: a[0], a: this.cajasA, b: this.cajasB }; };
      window.__cuadro = () => new Promise(r => requestAnimationFrame(r)); window.__s = id => M.secciones.find(s => s.id === id);
      /* dónde empieza y termina en pantalla la hoja blanca del lienzo, en una columna que no toca puntos ni trazos */
      window.__hoja = () => { const cv = document.querySelector('#puntos'), r = cv.getBoundingClientRect(), g = M.escenas.visitas.g, k = cv.height / M.altoLienzo, d = cv.getContext('2d', { willReadFrequently: true }).getImageData(Math.round((g.x + 3) * k), 0, 1, cv.height).data, blanco = i => d[i * 4 + 3] > 250 && d[i * 4] > 245 && d[i * 4 + 1] > 245; let a = 0; while (a < cv.height && !blanco(a)) a++; let z = cv.height - 1; while (z > a && !blanco(z)) z--; return a >= cv.height ? null : [r.top + a / k, r.top + (z + 1) / k]; };
    });
    /* 1. leyendo Visitas, con el scroll un cuadro atrasado */
    const lee = await p.evaluate(async () => {
      const s = __s('visitas'), hoja = document.querySelector('#vi-hoja'); scrollTo({ top: s.tope, behavior: 'instant' }); M.u.fija(M.secciones.indexOf(s)); M.pide(); for (let i = 0; i < 20; i++) await __cuadro();
      let peor = 0, en = '', vistos = 0; for (let i = 0; i < 24; i++) { const d = i < 12 ? 37 : -37; scrollBy({ top: d, behavior: 'instant' }); await __cuadro(); await __cuadro(); for (const tarde of [0, d]) { if (tarde) scrollBy({ top: tarde, behavior: 'instant' }); const l = __hoja(), r = hoja.getBoundingClientRect(); if (l && r.bottom > 60) { vistos++; const c = Math.abs(l[1] - r.bottom); if (c > peor) { peor = c; en = `paso ${i}, tarde ${tarde}: hoja ${r.bottom.toFixed(1)}, lienzo ${l[1].toFixed(1)}`; } } if (tarde) { scrollBy({ top: -tarde, behavior: 'instant' }); } } }
      return { peor, en, vistos };
    });
    ok('la hoja se separa de su dibujo:', lee.peor < 2.5, `${lee.peor.toFixed(1)} px, ${lee.en}`); ok('la hoja no se vio', lee.vistos > 20, String(lee.vistos));
    /* 2. de Contacto al comienzo de Visitas de un deslizón: no queda nada viajando ni piezas a medio camino */
    const vuelve = await p.evaluate(async () => {
      const s = __s('visitas'), c = __s('contacto'); scrollTo({ top: c.tope, behavior: 'instant' }); M.u.fija(M.secciones.indexOf(c)); M.pide(); for (let i = 0; i < 20; i++) await __cuadro();
      const y0 = c.tope, l = []; let fin = 0; for (let i = 1; i <= 24; i++) { const e = 1 - (1 - i / 24) ** 3; scrollTo({ top: y0 + (s.tope - y0) * e, behavior: 'instant' }); await __cuadro(); l.push([Math.round(scrollY - s.tope), +(M.u.v - M.secciones.indexOf(s)).toFixed(3)]); }
      await __cuadro(); fin = Math.abs(M.u.v - M.secciones.indexOf(s)); const suelta = [...document.querySelectorAll('.vi-ficha, #vi-hoja, .vi-aqui')].filter(e => e.style.transform).length; return { fin, suelta, l };
    });
    ok('al llegar arriba sigue viajando:', vuelve.fin < .01 && !vuelve.suelta, `${vuelve.fin.toFixed(3)}, ${vuelve.suelta} sueltas`);
    /* 3. cada pieza de la página calza con la del lienzo en camino, con el scroll atrasado */
    for (const [de, a, sel, lado] of [['voybus', 'divine', '.vb-casa .tel', 'a'], ['sobre', 'visitas', '#vi-hoja', 'b']]) {
      const r = await p.evaluate(async ([de, a, sel, lado]) => {
        const s = __s(de), z = __s(a), y0 = s.tope + s.alto - M.alto, el = document.querySelector(sel); let peor = 0, vistos = 0, en = ''; scrollTo({ top: y0, behavior: 'instant' }); M.u.fija(M.secciones.indexOf(s)); M.pide(); for (let i = 0; i < 10; i++) await __cuadro();
        for (let i = 1; i < 40; i++) { scrollTo({ top: y0 + (z.tope - y0) * i / 40, behavior: 'instant' }); await __cuadro(); M.u.fija(M.u.meta); M.pide(); await __cuadro(); await __cuadro(); const op = +getComputedStyle(el.closest('.vb-casa') || el).opacity; if (op < .02) continue; scrollBy({ top: 30, behavior: 'instant' }); const c = __t[lado][0], q = el.getBoundingClientRect(); vistos++; const d = Math.max(Math.abs(c.x - q.left), Math.abs(c.y - q.top)); if (d > peor) { peor = d; en = `paso ${i}`; } }
        return { peor, vistos, en };
      }, [de, a, sel, lado]);
      if (de === 'voybus' || r.vistos) ok(`${sel} se separa de su pieza:`, r.peor < 1.5, `${r.peor.toFixed(1)} px en ${r.en}`); ok(`${sel} no se vio en camino`, r.vistos > 2, String(r.vistos));
    }
    /* 4. el lienzo no agranda la página */
    const alto = await p.evaluate(async () => { scrollTo({ top: 1e6, behavior: 'instant' }); M.u.fija(M.secciones.length - 1); M.pide(); for (let i = 0; i < 6; i++) await __cuadro(); const r = document.querySelector('#puntos').getBoundingClientRect(); return { sobra: document.documentElement.scrollHeight - Math.max(...M.secciones.map(s => s.tope + s.alto)), tapa: r.top <= .5 && r.bottom >= innerHeight - .5 }; });
    ok('el lienzo agranda la página', Math.abs(alto.sobra) <= 1, `${alto.sobra} px`); ok('el lienzo no cubre la pantalla al final', alto.tapa);
    /* fotos a mitad de camino */
    if (F) for (const [n, id, fr] of [['visitas-contacto', 'visitas', .3], ['visitas-contacto', 'visitas', .5], ['visitas-contacto', 'visitas', .65], ['visitas-contacto', 'visitas', .8]]) { await p.evaluate(async ([id, fr]) => { const i = M.secciones.findIndex(s => s.id === id), s = M.secciones[i], z = M.secciones[i + 1], y0 = s.tope + s.alto - M.alto; scrollTo({ top: y0 + (z.tope - y0) * fr, behavior: 'instant' }); await __cuadro(); M.u.fija(M.u.meta); M.pide(); await __cuadro(); }, [id, fr]); await p.waitForTimeout(150); await p.screenshot({ path: path.join(F, `${q}-${n}-${fr * 100}.png`) }); }
  } catch (e) { falla.push('se cayó: ' + e.message.split('\n')[0]); }
  await cx.close(); srv.cerrar(); if (falla.length) mal++; console.log(falla.length ? `MAL  ${q}\n     ${falla.join('\n     ')}` : `bien ${q}`);
}
await b.close(); process.exit(mal ? 1 : 0);
