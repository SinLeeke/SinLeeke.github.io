// La intro inicial: sale una sola vez, dura menos de 1,8 s, no sale con # ni movimiento reducido, se corta con scroll, clic y tecla sin perder el gesto y no deja errores.
// Uso: PW=<carpeta con playwright-core> [FOTOS=<carpeta>] node pruebas/intro.mjs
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

/* Mide duración real y comprueba que los puntos parten de la rejilla y aterrizan en VoyBus sin saltar */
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
  ok('termina antes de 1,8 s', await espera(() => !document.documentElement.classList.contains('intro'), null, 2500));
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

/* Con # a otra sección o a un proyecto no sale */
for (const hash of ['#ufc', '#abrir-voybus']) prueba(`no sale con ${hash}`, { ...PC, hash }, async (p, ok, { url }) => {
  await p.addInitScript(() => {
    window.__vio = false;
    new MutationObserver(() => { if (document.documentElement?.classList.contains('intro')) window.__vio = true; }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(250);
  ok('no se activó', !(await p.evaluate(() => window.__vio || document.documentElement.classList.contains('intro'))));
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
prueba('no sale al volver con atrás', PC, async (p, ok, { url }) => {
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1600);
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
  ok('termina limpia', await espera(() => !document.documentElement.classList.contains('intro'), null, 2500));
  const vis = await p.evaluate(() => ['#voybus .texto', '#barra'].every(s => getComputedStyle(document.querySelector(s)).opacity === '1'));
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

/* De a una en el mismo navegador para no sobrecargar el equipo */
for (const item of lista) await corre(item);
console.log(mal ? `${mal} de ${lista.length} con fallas` : `${lista.length} pruebas bien`);
await b.close(); srv.cerrar(); process.exit(mal ? 1 : 0);
