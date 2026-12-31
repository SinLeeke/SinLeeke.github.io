// La entrada: el nombre de la pantalla de carga se vuelve la pantalla pedida, la portada o la de la dirección. Sale una vez por visita, dura menos de 1,8 s, no sale con movimiento reducido,
// se corta con scroll, clic y tecla sin salto y sin perder el gesto, y no deja errores.
// Uso: PW=<carpeta con playwright-core> [FOTOS=<carpeta>] node pruebas/intro.mjs [parte del nombre]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path'; import { servir, chrome } from './servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch(chrome()), F = process.env.FOTOS;
if (F) fs.mkdirSync(F, { recursive: true });
const PC = { viewport: { width: 1440, height: 900 } }, CEL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
let mal = 0; const lista = [];
const prueba = (nombre, op, f) => lista.push([nombre, op, f]);

async function corre([nombre, { prefs, hash = '', ...op }, f]) {
  const cx = await b.newContext({ locale: 'es-CL', ...op }), errores = [], fallas = [];
  if (prefs) await cx.addInitScript(p => { if (!localStorage.getItem('jj-prefs')) localStorage.setItem('jj-prefs', p); }, JSON.stringify(prefs));
  const p = await cx.newPage(); p.on('pageerror', e => errores.push(e.message)); p.on('console', m => /error|warning/.test(m.type()) && errores.push(m.text())); p.on('response', r => r.status() >= 400 && errores.push(`${r.status()} ${r.url()}`));
  const ok = (que, v, d = '') => { if (!v) fallas.push(`${que} ${d}`); };
  const espera = (fn, arg, ms = 6000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
  try { await f(p, ok, { espera, cx, url: srv.url + hash }); } catch (e) { fallas.push('se cayó: ' + e.message.split('\n')[0]); }
  if (errores.length) fallas.push('errores: ' + [...new Set(errores)].join(' | '));
  await cx.close(); if (fallas.length) mal++;
  console.log(fallas.length ? `MAL  ${nombre}\n     ${fallas.join('\n     ')}` : `bien ${nombre}`);
}

prueba('sale una sola vez y dura menos de 1,8 s', PC, async (p, ok, { espera, url }) => {
  await p.addInitScript(() => {
    window.__i = { vio: false, t0: 0, t1: 0 };
    const mo = new MutationObserver(() => {
      const d = document.documentElement; if (!d) return;
      const en = d.classList.contains('intro');
      if (en && !window.__i.vio) { window.__i.vio = true; window.__i.t0 = performance.now(); }
      if (!en && window.__i.vio && !window.__i.t1) window.__i.t1 = performance.now();
    });
    mo.observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  const alInicio = await p.evaluate(() => document.documentElement.classList.contains('intro'));
  ok('arranca con la intro', alInicio);
  ok('termina', await espera(() => !document.documentElement.classList.contains('intro'), null, 5000));
  const r = await p.evaluate(async () => {
    const { M } = await import('/sitio/motor.js');
    const st = ['voybus', 'barra', 'lista'].map(id => {
      const e = id === 'voybus' ? document.querySelector('#voybus .texto') : document.getElementById(id);
      const s = getComputedStyle(e); return [id, s.opacity, s.transform];
    });
    return { dura: window.__i.t1 - performance.getEntriesByName('intro')[0].startTime, /* desde su primer cuadro: la carga del código va aparte */ guardada: sessionStorage.getItem('jj-intro'), contada: M.escenas.voybus?.contada, st };
  });
  ok('dura menos de 1800 ms', r.dura > 800 && r.dura < 1800, `${Math.round(r.dura)} ms`);
  ok('marca la sesión', r.guardada === '1', String(r.guardada));
  ok('VoyBus toma la posta', r.contada === true);
  ok('todo queda visible y en su lugar', r.st.every(([, o, t]) => o === '1' && t === 'none'), JSON.stringify(r.st));
  /* Recarga en la misma pestaña: no vuelve a salir */
  await p.reload({ waitUntil: 'domcontentloaded' });
  const segunda = await p.evaluate(() => window.__i.vio || document.documentElement.classList.contains('intro'));
  ok('no sale una segunda vez en la misma visita', !segunda);
});

/* Al recargar en la misma pestaña no hay ceremonia. Si la página se demora, el nombre sí sale: hay algo que mirar */
prueba('al recargar no se ve el nombre, salvo que la página se demore', PC, async (p, ok, { espera, url }) => {
  await p.addInitScript(() => { sessionStorage.setItem('jj-intro', '1'); window.__n = 0; const g = () => { const e = document.querySelector('.cg-caja'); if (e && e.getClientRects().length && getComputedStyle(e).visibility === 'visible') __n++; requestAnimationFrame(g); }; requestAnimationFrame(g); });
  await p.goto(url, { waitUntil: 'load' }); ok('muestra la página', await espera(() => !document.documentElement.classList.contains('cargando'), null, 3000)); ok('sin nombre', (await p.evaluate(() => __n)) === 0);
  await p.route('**/sitio/escenas/voybus.js', async r => { await new Promise(q => setTimeout(q, 1100)); r.continue(); }); await p.reload({ waitUntil: 'domcontentloaded' });
  ok('con demora sale el nombre', await espera(() => window.__n > 3, null, 2500)); ok('y termina en la página', await espera(() => !/cargando|intro/.test(document.documentElement.className), null, 6000)); ok('con sus textos', await p.evaluate(() => getComputedStyle(document.querySelector('#voybus .texto')).opacity > .5));
});

/* Con # el nombre se vuelve esa pantalla, o ese proyecto abierto, y todo queda en su lugar */
for (const [hash, id] of [['#divine', 'divine'], ['#ufc', 'ufc'], ['#sobre', 'sobre'], ['#visitas', 'visitas'], ['#contacto', 'contacto'], ['#abrir-voybus', 'voybus'], ['#abrir-divine', 'divine']]) prueba(`llega a ${hash}`, { ...PC, hash }, async (p, ok, { espera, url }) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' }); ok('entra', await espera(() => performance.getEntriesByName('intro').length > 0, null, 7000)); await p.waitForTimeout(500);
  const medio = await p.evaluate(async id => { const { M } = await import('/sitio/motor.js'); const e = M.escenas[id], c = document.createElement('canvas').getContext('2d'); void c; return { corta: document.documentElement.classList.contains('intro-corta'), n: e.b.x.length, fuera: [...e.b.x].filter(v => !Number.isFinite(v)).length }; }, id);
  ok('no se corta sola', !medio.corta); ok('los puntos tienen lugar', medio.fuera === 0, JSON.stringify(medio)); ok('termina', await espera(() => !document.documentElement.classList.contains('intro'), null, 3000)); await p.waitForTimeout(250);
  const r = await p.evaluate(async ([id, abre]) => { const { M } = await import('/sitio/motor.js'); const s = M.secciones.find(s => s.id === id), t = document.querySelector(abre ? '#hoja' : `#${id} .texto`); return { va: Math.abs(scrollY - s.tope) < 3 || scrollY > document.documentElement.scrollHeight - innerHeight - 3, abierta: M.abierta, op: getComputedStyle(t).opacity, menu: getComputedStyle(document.querySelector('#menu')).opacity }; }, [id, hash.startsWith('#abrir')]);
  ok('en la pantalla pedida', r.va && (r.abierta || '') === (hash.startsWith('#abrir') ? id : ''), JSON.stringify(r)); ok('con sus textos', r.op === '1' && r.menu === '1', JSON.stringify(r));
});

/* Cortar en cualquier momento, también a medio escribir: los puntos siguen desde donde van. Ningún punto da un salto entre dos cuadros */
for (const [cuando, ms] of [['a medio escribir', -300], ['recién salido', 260], ['a mitad de camino', 620], ['casi al llegar', 1000]]) prueba(`cortar ${cuando} no da saltos`, PC, async (p, ok, { espera, url }) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.evaluate(async ms => {
    const { M } = await import('/sitio/motor.js'), listo = q => new Promise(si => { const g = () => q() ? si() : requestAnimationFrame(g); g(); }); window.__s = { peor: 0, cuadros: 0, tarda: 0 };
    if (ms < 0) await listo(() => document.documentElement.classList.contains('carga-viva') && M.escenas.voybus?.b.x[0] && performance.now() > 0 && M.secciones.length); else { await listo(() => performance.getEntriesByName('intro').length); await new Promise(q => setTimeout(q, ms)); }
    let x = null, y = null, t = 0, t1 = 0, v1 = null, v2 = null, lapso = 16; const b = (await import('/sitio/intro.js')).dibujados(), mira = ahora => { if (!document.documentElement.classList.contains('cargando')) { if (x) { const v = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { v[i] = Math.hypot(b.x[i] - x[i], b.y[i] - y[i]) / Math.max(4, lapso); if (v2) __s.peor = Math.max(__s.peor, v1[i] - 2.5 * Math.max(v[i], v2[i])); } v2 = v1; v1 = v; lapso = ahora - t; } /* px por ms, con el lapso del cuadro anterior, que es el que se está viendo: un salto es un cuadro mucho más rápido que el de antes y el de después */ __s.cuadros++; x = b.x.slice(); y = b.y.slice(); t = ahora; } if (!/cargando|intro/.test(document.documentElement.className)) { __s.fin = 1; __s.tarda = ahora - t1; return; } requestAnimationFrame(mira); };
    if (ms < 0) await new Promise(q => setTimeout(q, 350)); t1 = performance.now(); mira(t1); dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  }, ms);
  ok('termina', await espera(() => window.__s?.fin, null, 6000)); const r = await p.evaluate(() => __s); ok('miró varios cuadros', r.cuadros > 4, JSON.stringify(r)); ok('sin saltos', r.peor < 1.5, JSON.stringify(r)); ok('termina enseguida', r.tarda < 1500, JSON.stringify(r));
});

/* Si el código no llega, la página igual se puede leer */
prueba('sin código no se queda pegada', PC, async (p, ok, { espera, url }) => {
  await p.route('**/sitio/sitio.js', r => r.fulfill({ contentType: 'text/javascript', body: '' })); await p.goto(url, { waitUntil: 'domcontentloaded' });
  ok('se ve el nombre desde el HTML', await p.evaluate(() => [...document.querySelectorAll('.cg-n')].some(e => e.getBoundingClientRect().width > 300))); ok('se va sola', await espera(() => !/cargando|intro/.test(document.documentElement.className), null, 8000)); ok('se lee la portada', await p.evaluate(() => getComputedStyle(document.querySelector('#voybus .texto')).opacity === '1'));
});

/* Con movimiento reducido (sistema y preferencia guardada) no sale */
for (const [desc, op] of [['sistema', { ...PC, reducedMotion: 'reduce' }], ['preferencia', { ...PC, prefs: { motion: 'reduce' } }]]) {
  prueba(`no sale con movimiento reducido (${desc})`, op, async (p, ok, { url }) => {
    await p.addInitScript(() => {
      window.__vio = false;
      new MutationObserver(() => { if (document.documentElement?.classList.contains('intro')) window.__vio = true; }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ vio: window.__vio, en: document.documentElement.classList.contains('intro'), est: document.querySelector('#voybus [data-estado]').textContent }));
    ok('no se activó', !r.vio && !r.en, JSON.stringify(r));
    ok('muestra la imagen final', r.est.startsWith('La 102 se detuvo'), r.est);
  });
}

/* Al volver con atrás no sale */
prueba('no sale al volver con atrás', PC, async (p, ok, { espera, url }) => {
  await p.goto(url, { waitUntil: 'load' }); await espera(() => !/cargando|intro/.test(document.documentElement.className), null, 6000);
  await p.goto('about:blank');
  await p.goBack({ waitUntil: 'domcontentloaded' });
  const en = await p.evaluate(() => document.documentElement.classList.contains('intro'));
  ok('no se reactiva al volver', !en);
});

/* Interrupción con scroll sin perder el scroll */
prueba('se corta con scroll y el scroll baja', PC, async (p, ok, { espera, url }) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.documentElement.classList.contains('intro'));
  await p.waitForTimeout(180);
  await p.mouse.move(720, 450);
  await p.mouse.wheel(0, 900);
  ok('entra en corte rápido', await espera(() => document.documentElement.classList.contains('intro-corta') || !document.documentElement.classList.contains('intro'), null, 800));
  ok('la página baja', await espera(() => scrollY > 120, null, 2500), `scrollY=${await p.evaluate(() => scrollY)}`);
  ok('limpia la intro', await espera(() => !document.documentElement.classList.contains('intro'), null, 1500));
});

/* Interrupción con clic en botón sin perder el clic */
prueba('se corta con clic en un botón y el clic funciona', PC, async (p, ok, { espera, url }) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.documentElement.classList.contains('intro'));
  await p.waitForTimeout(180);
  await p.click('[popovertarget=p-cv]');
  ok('se abre el popover de CV', await espera(() => document.querySelector('#p-cv').matches(':popover-open'), null, 1500));
  ok('termina la intro', await espera(() => !document.documentElement.classList.contains('intro'), null, 1500));
});

/* Interrupción con tecla sin perder la tecla */
prueba('se corta con tecla y la tecla navega', PC, async (p, ok, { espera, url }) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.documentElement.classList.contains('intro'));
  await p.waitForTimeout(180);
  await p.keyboard.press('ArrowDown');
  ok('baja a La Divine', await espera(() => document.querySelector('#lista [aria-current]')?.dataset.ir === 'divine', null, 3000));
  ok('termina la intro', await espera(() => !document.documentElement.classList.contains('intro'), null, 1500));
});

/* Temas, alto contraste, inglés, A++ y celular */
for (const [desc, op] of [
  ['oscuro en computador', { ...PC, colorScheme: 'dark', prefs: { theme: 'dark' } }],
  ['alto contraste', { ...PC, prefs: { contrast: 'high' } }],
  ['inglés con A++', { ...PC, locale: 'en-US', prefs: { lang: 'en', size: 1.5 } }],
  ['celular claro', { ...CEL, prefs: { theme: 'light' } }],
  ['celular oscuro', { ...CEL, colorScheme: 'dark', prefs: { theme: 'dark' } }],
]) prueba(`funciona en ${desc}`, op, async (p, ok, { espera, url }) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  ok('arranca la intro', await espera(() => document.documentElement.classList.contains('intro'), null, 1000));
  ok('termina limpia', await espera(() => !document.documentElement.classList.contains('intro'), null, 5000));
  await p.waitForTimeout(250); const vis = await p.evaluate(() => ['#voybus .texto', '#barra'].every(s => getComputedStyle(document.querySelector(s)).opacity === '1'));
  ok('textos visibles', vis);
});

/* Capturas cuadro por cuadro si FOTOS está definida */
if (F) {
  for (const [nombre, op] of [['pc-claro', { ...PC, colorScheme: 'light', prefs: { theme: 'light' } }], ['pc-oscuro', { ...PC, colorScheme: 'dark', prefs: { theme: 'dark' } }], ['cel-claro', { ...CEL, colorScheme: 'light', prefs: { theme: 'light' } }], ['cel-oscuro', { ...CEL, colorScheme: 'dark', prefs: { theme: 'dark' } }]]) {
    prueba(`capturas ${nombre}`, op, async (p, ok, { url }) => {
      await p.goto(url, { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.documentElement.classList.contains('intro'));
      const tiempos = [40, 220, 420, 620, 820, 1020, 1240, 1480];
      const t0 = Date.now();
      for (let i = 0; i < tiempos.length; i++) {
        const falta = tiempos[i] - (Date.now() - t0);
        if (falta > 0) await p.waitForTimeout(falta);
        await p.screenshot({ path: path.join(F, `${nombre}-${String(i + 1).padStart(2, '0')}-${tiempos[i]}ms.png`) });
      }
      await p.waitForFunction(() => !document.documentElement.classList.contains('intro'), null, 2000);
      ok('terminó', true);
    });
  }
}

/* De a una en el mismo navegador para no sobrecargar el equipo. Con parte del nombre corren solo esas */
const cuales = process.argv[2] ? lista.filter(([n]) => n.includes(process.argv[2])) : lista; for (const item of cuales) await corre(item);
console.log(mal ? `${mal} de ${cuales.length} con fallas` : `${cuales.length} pruebas bien`);
await b.close(); srv.cerrar(); process.exit(mal ? 1 : 0);
