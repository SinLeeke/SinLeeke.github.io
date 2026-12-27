// El viaje entre pantallas: calza con el reposo, no salta, vuelve por el mismo camino y con movimiento reducido nada se desplaza.
// Uso: PW=<carpeta con playwright-core> [FOTOS=<carpeta>] node pruebas/viaje.mjs [parte del nombre: computador, celular, claro, oscuro, reducido]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path'; import { servir, chrome } from './servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch(chrome()), F = process.env.FOTOS; if (F) fs.mkdirSync(F, { recursive: true });
const PC = { viewport: { width: 1440, height: 900 } }, CEL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }; let mal = 0; const cola = [];
const prueba = (nombre, op, tema, f) => (!process.argv[2] || nombre.includes(process.argv[2])) && cola.push(async () => {
  const cx = await b.newContext({ locale: 'es-CL', ...op }), err = [], falla = []; await cx.addInitScript(t => localStorage.setItem('jj-prefs', JSON.stringify({ theme: t })), tema); const p = await cx.newPage(); p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text()));
  const ok = (q, v, d = '') => { if (!v) falla.push(`${q} ${d}`); };
  try {
    await p.goto(srv.url, { waitUntil: 'load' }); await p.waitForFunction(() => import('/sitio/motor.js').then(m => Object.keys(m.M.escenas).length === 9)); await p.waitForTimeout(4000); /* a que el mapa termine de aparecer */
    await p.evaluate(async () => { // todas las historias terminadas, para comparar solo el viaje
      const { M } = await import('/sitio/motor.js'), { Tejido } = await import('/sitio/viaje.js'), raiz = document.documentElement, cv = document.querySelector('#puntos'), chico = document.createElement('canvas'), W = 360, H = Math.round(W * cv.height / cv.width); chico.width = W; chico.height = H; const c = chico.getContext('2d', { willReadFrequently: true });
      raiz.style.scrollSnapType = 'none'; document.querySelector('#trama').style.visibility = 'hidden'; /* el fondo se mueve solo y estorba al comparar */ Object.values(M.escenas).forEach(e => { e.contada = true; e.final(); }); window.__tejidos = 0; const mueve = Tejido.prototype.mueve; Tejido.prototype.mueve = function (...a) { window.__tejidos++; return mueve.apply(this, a); };
      const cuadro = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.__tope = (i, f) => { const s = M.secciones[i], q = M.secciones[i + 1]; return s.tope + s.alto - M.alto + (q.tope - (s.tope + s.alto - M.alto)) * f; };
      window.__va = async (i, f) => { scrollTo({ top: __tope(i, f), behavior: 'instant' }); const t = M.secciones[i + 1].tope; M.u.fija(i + Math.min(1, Math.max(0, (scrollY - t + M.alto) / M.alto))); M.pide(); await cuadro(); };
      window.__lee = (fondo = true) => { c.clearRect(0, 0, W, H); if (fondo) { c.fillStyle = getComputedStyle(document.body).backgroundColor; c.fillRect(0, 0, W, H); } c.drawImage(cv, 0, 0, W, H); return c.getImageData(0, 0, W, H).data; };
      window.__difiere = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); s += d; if (d > 48) n++; } return { media: s / (a.length / 4), cambia: n / (a.length / 4) }; };
    });
    await f(p, ok);
  } catch (e) { falla.push('se cayó: ' + e.message.split('\n')[0]); }
  if (err.length) falla.push('errores: ' + [...new Set(err)].join(' | ')); await cx.close(); if (falla.length) mal++; console.log(falla.length ? `MAL  ${nombre}\n     ${falla.join('\n     ')}` : `bien ${nombre}`);
});
/* Compara dos capturas de la pantalla completa, sin los textos, que se mueven con la página */
const comparaFotos = (p, a, b) => p.evaluate(async l => { const d = await Promise.all(l.map(async x => { const m = await createImageBitmap(new Blob([Uint8Array.from(atob(x), q => q.charCodeAt(0))], { type: 'image/png' })), c = new OffscreenCanvas(m.width, m.height).getContext('2d'); c.drawImage(m, 0, 0); return c.getImageData(0, 0, m.width, m.height).data; })); let s = 0, n = 0; for (let i = 0; i < d[0].length; i += 4) { const v = Math.max(...[0, 1, 2].map(j => Math.abs(d[0][i + j] - d[1][i + j]))); s += v; if (v > 48) n++; } return { media: s / (d[0].length / 4), cambia: n / (d[0].length / 4) }; }, [a.toString('base64'), b.toString('base64')]);
const nota = ({ media, cambia }) => `media ${media.toFixed(2)} de 255, ${(cambia * 100).toFixed(2)} % de la pantalla`;
const TRAMOS = ['voybus a divine', 'divine a ufc', 'ufc a velo', 'velo a rocas', 'rocas a algo', 'algo a sobre', 'sobre a visitas', 'visitas a contacto'];
for (const [q, op] of [['computador', PC], ['celular', CEL]]) for (const [tn, tema] of [['claro', 'light'], ['oscuro', 'dark']]) {
  prueba(`${q} ${tn}: calza al partir y al llegar`, op, tema, async (p, ok) => {
    await p.addStyleTag({ content: '#barra,#menu,#lista,.texto,.vi-muro,.vi-punta{visibility:hidden!important}#sobre .sb-parte *{color:transparent!important;background-image:none!important}.sb-camino li{border-color:transparent!important}*{transition:none!important;animation:none!important}' });
    for (let i = 0; i < TRAMOS.length; i++) for (const [n, quieto, anda] of [['parte', 0, .003], ['llega', 1, .997]]) {
      await p.evaluate(([i, f]) => __va(i, f), [i, quieto]); await p.waitForTimeout(150); const a = await p.screenshot(); await p.evaluate(([i, f]) => __va(i, f), [i, anda]); const z = await comparaFotos(p, a, await p.screenshot());
      ok(`${TRAMOS[i]}, ${n}:`, z.media < .7 && z.cambia < .004, nota(z));
    }
  });
  prueba(`${q} ${tn}: sin saltos, y la vuelta es la ida al revés`, op, tema, async (p, ok) => {
    for (let i = 0; i < TRAMOS.length; i++) {
      const r = await p.evaluate(async i => {
        const P = 40, ida = [], pasos = []; let peor = { media: 0 }, en = 0, vuelta = { media: 0 }, donde = 0, quieta = 0; for (let k = 0; k <= P; k++) { await __va(i, k / P); ida.push(__lee()); if (k) pasos.push([__difiere(ida[k], ida[k - 1]).media, k]); }
        // moverse rápido no es saltar: se recorren de a un píxel de scroll los pedazos que más cambian y los que más se apartan de sus vecinos, y un salto es un píxel que cambia mucho más que los de al lado
        const raro = pasos.map(([d, k], j) => [d / (((pasos[j - 1] || pasos[j + 1])[0] + (pasos[j + 1] || pasos[j - 1])[0]) / 2 + .5), k]), mas = l => [...l].sort((a, b) => b[0] - a[0]).slice(0, 2).map(q => q[1]);
        for (const k of new Set([...mas(pasos), ...mas(raro)])) { const l = []; let antes = null; const n = Math.ceil(innerHeight / P); for (let q = 0; q <= n; q++) { const f = (k - 1 + q / n) / P; if (f < .003 || f > .997) continue; /* ahí ya se comparó la pantalla entera: el lienzo toma el lugar de la página */ await __va(i, f); const z = __lee(); if (antes) l.push([__difiere(antes, z).media, f]); antes = z; } const medio = l.map(q => q[0]).sort((a, b) => a - b)[l.length >> 1]; for (const [d, f] of l) if (d - medio > peor.media) { peor = { media: d - medio, de: medio }; en = f; } }
        for (let k = P; k >= 0; k -= 4) { await __va(i, k / P); const d = __difiere(__lee(), ida[k]); if (d.media > vuelta.media) { vuelta = d; donde = k / P; } } quieta = __difiere(ida[P / 2], ida[P / 4]).media; return { peor, en, vuelta, donde, quieta };
      }, i);
      const salto = `${r.peor.media.toFixed(2)} de 255 sobre los ${(r.peor.de || 0).toFixed(2)} de sus vecinos`; ok(`${TRAMOS[i]} salta en f = ${r.en.toFixed(3)}:`, r.peor.media < Math.max(1.5, r.peor.de), salto); ok(`${TRAMOS[i]} vuelve distinto en f = ${r.donde.toFixed(2)}:`, r.vuelta.media < .05, nota(r.vuelta)); ok(`${TRAMOS[i]} no se mueve`, r.quieta > .5); if (process.env.DETALLE) console.log(`     ${q} ${tn} ${TRAMOS[i]}: lo que más se aparta un píxel de scroll: ${salto}, en ${r.en.toFixed(3)}`);
    }
    if (F) for (let i = 0; i < TRAMOS.length; i++) for (const f of [.25, .5, .75]) { await p.evaluate(([i, f]) => __va(i, f), [i, f]); await p.waitForTimeout(60); await p.screenshot({ path: path.join(F, `${q}-${tn}-${i + 1}-${f * 100}.jpg`), type: 'jpeg', quality: 82 }); }
  });
  prueba(`${q} ${tn}: reducido, nada se desplaza`, { ...op, reducedMotion: 'reduce' }, tema, async (p, ok) => {
    const r = await p.evaluate(async n => { const l = []; for (let i = 0; i < n; i++) for (const f of [.1, .4, .6, .9]) { await __va(i, f); document.querySelectorAll('.vb-casa, #foto, #vi-hoja, .vi-aqui, .vi-ficha').forEach(e => { if (e.style.transform) l.push(`${i} ${f} ${e.className || e.id}`); }); } return { l, tejidos: __tejidos }; }, TRAMOS.length);
    ok('se movió', !r.l.length, r.l.join(', ')); ok('el motor tejió líneas', !r.tejidos, String(r.tejidos));
  });
}
/* Bajar mientras una historia todavía corre: cada una se deja a los segundos que se piden y se congela ahí. Tiene que calzar con lo que se veía, no saltar y volver por el mismo camino. */
const MEDIAS = [['voybus', .5, 0], ['voybus', 1.6, 0], ['divine', 0, 0], ['divine', 1.5, 0], ['divine', 1.5, 1], ['ufc', 0, 1], ['ufc', 2.9, 1], ['ufc', 2.9, 2], ['velo', 1.4, 2], ['velo', 1.4, 3], ['rocas', 0, 3], ['rocas', 1.7, 3], ['rocas', 1.7, 4], ['algo', .6, 4], ['algo', .6, 5], ['sobre', .9, 5], ['visitas', .3, 6]];
for (const [q, op] of [['computador', PC], ['celular', CEL]]) prueba(`${q} claro: con las historias a medio camino`, op, 'light', async (p, ok) => {
  await p.addStyleTag({ content: '#barra,#menu,#lista,.texto,.vi-muro,.vi-punta{visibility:hidden!important}#sobre .sb-parte *{color:transparent!important;background-image:none!important}.sb-camino li{border-color:transparent!important}*{transition:none!important;animation:none!important}' });
  for (const [id, seg, i] of MEDIAS) {
    const r = await p.evaluate(async ([id, seg, i]) => {
      const { M } = await import('/sitio/motor.js'), e = M.escenas[id], j = M.secciones.findIndex(s => s.id === id), en = j === i ? 0 : 1; await __va(i, en); e.arranca(); if (id === 'voybus') e.arranca(); /* dos veces: la primera parte con las rutas ya dibujadas */ if (id === 'divine') for (let k = 0; k < 90 && e.lineas()[0].tela.w < innerWidth / 50; k++) e.avanza(1 / 60, 0); // primero se cierra la cortina
      for (let s = 0; s < seg; s += 1 / 60) { e.avanza(1 / 60, 0); if (s % .1 < 1 / 60) await new Promise(requestAnimationFrame); } window.__anda ||= {}; __anda[id] ||= e.avanza; e.avanza = () => false; e.contada = true;
      const P = 40, ida = [], pasos = []; let peor = 0, donde = 0, vuelta = 0;
      for (let k = 0; k <= P; k++) { await __va(i, k / P); ida.push(__lee()); if (k) pasos.push(__difiere(ida[k], ida[k - 1]).media); } const mayor = pasos.indexOf(Math.max(...pasos)); // el pedazo que más cambia, de a un píxel de scroll
      let antes = null; const l = []; for (let q = 0; q <= innerHeight / P; q++) { const f = (mayor + q * P / innerHeight) / P; if (f < .003 || f > .997) continue; await __va(i, f); const z = __lee(); if (antes) l.push([__difiere(antes, z).media, f]); antes = z; } const medio = l.map(v => v[0]).sort((a, b) => a - b)[l.length >> 1] || 0; for (const [d, f] of l) if (d - medio > peor) { peor = d - medio; donde = f; }
      for (let k = P; k >= 0; k -= 8) { await __va(i, k / P); vuelta = Math.max(vuelta, __difiere(__lee(), ida[k]).media); } return { peor, donde, vuelta, medio, lineas: e.lineas().length, piezas: e.piezas().length };
    }, [id, seg, i]);
    const n = `${TRAMOS[i]}, ${id} a los ${seg} s`, en = TRAMOS[i].startsWith(id) ? 0 : 1; await p.evaluate(([i, f]) => __va(i, f), [i, en]); await p.waitForTimeout(150); const casa = await p.screenshot(); await p.evaluate(([i, f]) => __va(i, f), [i, en ? .997 : .003]); r.calza = await comparaFotos(p, casa, await p.screenshot()); ok(`${n}: calza`, r.calza.media < 2 && r.calza.cambia < .004, nota(r.calza)); ok(`${n}: salta en f = ${r.donde.toFixed(3)}`, r.peor < Math.max(1.5, r.medio), r.peor.toFixed(2)); ok(`${n}: vuelve distinto`, r.vuelta < .05, r.vuelta.toFixed(2)); ok(`${n}: sin material`, r.lineas && r.piezas);
    if (F) for (const f of [.25, .5, .75]) { await p.evaluate(([i, f]) => __va(i, f), [i, f]); await p.screenshot({ path: path.join(F, `medias-${q}-${id}-${seg}-${i + 1}-${f * 100}.jpg`), type: 'jpeg', quality: 70 }); }
    await p.evaluate(async id => { const { M } = await import('/sitio/motor.js'); M.escenas[id].avanza = __anda[id]; M.escenas[id].final(); }, id);
  }
});
prueba('computador claro: cualquiera de las 13 líneas de VoyBus', PC, 'light', async (p, ok) => {
  await p.addStyleTag({ content: '#voybus .texto{visibility:hidden!important}*{transition:none!important}' }); await p.evaluate(() => { document.querySelector('[data-abrir=voybus]').click(); }); await p.waitForTimeout(1500);
  for (const l of [0, 3, 7, 12]) { await p.evaluate(l => document.querySelector(`[data-linea="${l}"]`).click(), l); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#volver').click()); await p.waitForTimeout(1500); await p.evaluate(() => __va(0, 0)); const u = await p.screenshot(); await p.evaluate(() => __va(0, .003)); const a = await comparaFotos(p, u, await p.screenshot()); ok(`línea ${l}:`, a.media < .7, nota(a)); if (F) { await p.evaluate(() => __va(0, .5)); await p.screenshot({ path: path.join(F, `linea-${l}.jpg`), type: 'jpeg' }); } await p.evaluate(() => __va(0, 0)); await p.evaluate(() => document.querySelector('[data-abrir=voybus]').click()); await p.waitForTimeout(1000); }
});
prueba('computador claro: girar, cambiar el tema y abrir a mitad de camino', PC, 'light', async (p, ok) => {
  await p.evaluate(() => __va(0, .5)); await p.setViewportSize({ width: 900, height: 1200 }); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('button[data-tema]').click()); await p.waitForTimeout(300); await p.evaluate(() => __va(0, 0)); await p.waitForTimeout(300);
  const r = await p.evaluate(() => { const c = document.querySelector('.vb-casa'); return { t: c.style.transform, o: getComputedStyle(c).opacity }; }); ok('el teléfono vuelve a su lugar', !r.t && r.o === '1', JSON.stringify(r));
  await p.evaluate(() => __va(2, .5)); await p.evaluate(() => import('/sitio/motor.js').then(m => m.abrir('velo'))); await p.waitForTimeout(1500); ok('abre', await p.evaluate(() => document.documentElement.classList.contains('abierto'))); await p.keyboard.press('Escape'); await p.waitForTimeout(1500); ok('cierra', await p.evaluate(() => !document.documentElement.classList.contains('abierto')));
});
prueba('computador claro: salto lejano directo, vecinas con clic y redirección', PC, 'light', async (p, ok) => {
  await p.evaluate(() => { document.documentElement.style.scrollSnapType = ''; scrollTo({ top: 0, behavior: 'instant' }); });
  await p.waitForTimeout(120);
  const r = await p.evaluate(async () => {
    const { M, ir } = await import('/sitio/motor.js');
    const espiar = prohibidas => {
      const tocadas = new Set(), orig = new Map();
      for (const id of prohibidas) { const e = M.escenas[id]; if (!e) continue; orig.set(id, e.puntos); e.puntos = function (...a) { tocadas.add(id); return orig.get(id).apply(this, a); }; }
      return () => { for (const [id, fn] of orig) M.escenas[id].puntos = fn; return [...tocadas]; };
    };
    const mideViaje = (dispara, listo, msMax = 2500) => new Promise(res => {
      const t0 = performance.now(), pasos = []; let prev = __lee(), inmediato = null;
      dispara(); inmediato = document.querySelector('#lista [aria-current]')?.dataset.ir;
      const tick = () => {
        const ahora = __lee(); pasos.push(__difiere(prev, ahora).media); prev = ahora;
        const t = performance.now() - t0;
        if ((t > 120 && listo()) || t > msMax) {
          const ord = [...pasos].sort((a, b) => a - b), med = ord[ord.length >> 1] || 0;
          let peor = 0; for (let i = 1; i < pasos.length - 1; i++) { const vec = (pasos[i - 1] + pasos[i + 1]) / 2; peor = Math.max(peor, pasos[i] - vec); }
          res({ dura: t, med, peor, max: Math.max(0, ...pasos), inmediato, y: scrollY });
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    // 1. Salto lejano: VoyBus -> Contacto
    const finEsp1 = espiar(['divine', 'ufc', 'velo', 'rocas', 'algo', 'sobre', 'visitas']);
    const sContacto = () => document.querySelector('#contacto').offsetTop; // se pregunta en cada cuadro: al llegar los dibujos (aquí, ninguno) Visitas se encoge y Contacto sube
    const lejos = await mideViaje(() => document.querySelector('#lista [data-ir=contacto]').click(), () => !M.saltando && Math.abs(scrollY - sContacto()) < 3);
    lejos.medio = finEsp1();
    await new Promise(r => setTimeout(r, 150));

    // 2. Redirección a mitad de camino: Contacto -> VoyBus, redirigido a UFC a los 420 ms
    const finEsp2 = espiar(['divine', 'velo', 'rocas', 'algo', 'sobre', 'visitas']);
    const sUfc = document.querySelector('#ufc').offsetTop;
    const redir = await mideViaje(() => { ir('voybus'); setTimeout(() => ir('ufc'), 420); }, () => !M.saltando && Math.abs(scrollY - sUfc) < 3, 3500);
    redir.medio = finEsp2();
    redir.actual = document.querySelector('#lista [aria-current]')?.dataset.ir;
    await new Promise(r => setTimeout(r, 150));

    // 3. Entre vecinas con clic: UFC -> Velo
    const finEsp3 = espiar(['voybus', 'divine', 'rocas', 'algo', 'sobre', 'visitas', 'contacto']);
    const sVelo = document.querySelector('#velo').offsetTop;
    const vecina = await mideViaje(() => document.querySelector('#lista [data-ir=velo]').click(), () => Math.abs(scrollY - sVelo) < 3 && Math.abs(M.u.v - 3) < .01);
    vecina.medio = finEsp3();
    vecina.actual = document.querySelector('#lista [aria-current]')?.dataset.ir;

    // 4. Redirección entre vecinas con clic: Velo -> Rocas, redirigido a UFC a los 320 ms
    const redirVec = await mideViaje(() => { document.querySelector('#lista [data-ir=rocas]').click(); setTimeout(() => document.querySelector('#lista [data-ir=ufc]').click(), 320); }, () => !M.saltando && Math.abs(scrollY - sUfc) < 3 && Math.abs(M.u.v - 2) < .02, 3000);
    redirVec.actual = document.querySelector('#lista [aria-current]')?.dataset.ir;
    return { lejos, redir, vecina, redirVec };
  });
  ok('salto VoyBus->Contacto sin escenas del medio', !r.lejos.medio.length, r.lejos.medio.join(', '));
  ok('salto VoyBus->Contacto dura 0,9 a 1,3 s', r.lejos.dura >= 900 && r.lejos.dura <= 1300, `${Math.round(r.lejos.dura)} ms`);
  ok('salto VoyBus->Contacto marca destino de inmediato', r.lejos.inmediato === 'contacto', r.lejos.inmediato);
  ok('salto VoyBus->Contacto sin cuadro brusco', r.lejos.peor < Math.max(12, r.lejos.med * 5), `peor +${r.lejos.peor.toFixed(1)} (med ${r.lejos.med.toFixed(1)})`);
  ok('redirección a UFC llega bien y sin escenas extra', r.redir.actual === 'ufc' && !r.redir.medio.length, JSON.stringify(r.redir));
  ok('vecina UFC->Velo sin escenas extra', !r.vecina.medio.length && r.vecina.actual === 'velo', JSON.stringify(r.vecina));
  ok('vecina UFC->Velo dura ~0,85 s', r.vecina.dura >= 700 && r.vecina.dura <= 1100, `${Math.round(r.vecina.dura)} ms`);
  ok('vecina UFC->Velo sin cuadro brusco', r.vecina.peor < Math.max(12, r.vecina.med * 5), `peor +${r.vecina.peor.toFixed(1)} (med ${r.vecina.med.toFixed(1)})`);
  ok('redirección entre vecinas llega a UFC', r.redirVec.actual === 'ufc', JSON.stringify(r.redirVec));
});
let q = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (q < cola.length) await cola[q++](); })); console.log(mal ? `${mal} de ${cola.length} con fallas` : `${cola.length} pruebas bien`); await b.close(); srv.cerrar(); process.exit(mal ? 1 : 0);
