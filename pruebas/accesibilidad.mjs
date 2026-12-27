// Accesibilidad: cuatro anchos, los dos idiomas y temas, con los ajustes normales y todos al máximo. Que nada se salga, se tape ni se corte, y que el panel se pueda usar entero.
// Uso: PW=<carpeta desde la que se resuelve playwright-core> node pruebas/accesibilidad.mjs [ancho]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import path from 'path'; import { servir, chrome } from './servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), srv = await servir(), b = await chromium.launch(chrome()), solo = +process.argv[2] || 0;
const MAXIMO = { size: 1.5, contrast: 'high', links: 'ul', spacing: 'loose', motion: 'reduce' }, INTERRUPTOR = { contrast: 'high', links: 'ul', spacing: 'loose', motion: 'reduce' }, PROYECTOS = ['voybus', 'divine', 'ufc', 'velo', 'rocas'];
const casos = [];
for (const [w, h] of [[375, 812], [768, 1024], [1024, 768], [1440, 900]]) for (const lang of ['es', 'en']) for (const theme of ['light', 'dark']) for (const max of [false, true]) if (!solo || solo === w) casos.push({ w, h, lang, theme, max });
if (!casos.length) { console.error(`No hay casos para el ancho ${solo}: 375, 768, 1024 o 1440.`); process.exit(1); }

const cuadros = (p, n = 2) => p.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, n);
const sobra = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

/* Una sección: textos tapados, cortados o montados. Corre dentro de la página. */
const revisa = async id => {
  const fallas = [], raiz = document.documentElement, sec = document.getElementById(id), lista = document.querySelector('#lista'), cuadro = () => new Promise(requestAnimationFrame);
  const nombre = e => `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : e.classList.length ? '.' + e.classList[0] : ''}> «${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 32)}»`;
  const caja = r => `[${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}]`;
  const textos = r => [...document.querySelectorAll(r)].filter(e => !e.closest('.oculto, .salta, svg, select, noscript, [popover]') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const hojas = textos(`#${id} *, #barra *, #lista > *`);
  const irA = async y => { scrollTo({ top: y, behavior: 'instant' }); for (let i = 0; i < 3; i++) await cuadro(); };
  await irA(sec.offsetTop); await new Promise(r => setTimeout(r, 200)); // al llegar, la escena cuenta su historia y su frase puede crecer: se mide después
  const arriba = sec.offsetTop, larga = sec.offsetHeight > innerHeight + 8, fin = arriba + Math.max(0, sec.offsetHeight - innerHeight);
  const visible = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 1;
  /* los antecesores que recortan sin dejar desplazar: lo que quede fuera de ellos no se ve */
  const recortes = e => { const l = []; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (/hidden|clip/.test(s.overflowX + s.overflowY)) l.push(a); if (s.position === 'fixed') break; } return l; };
  await irA(arriba);
  // en reposo, al principio de la sección: la lista no puede ir sobre el texto si no tiene fondo
  if (lista.checkVisibility() && !raiz.classList.contains('pasa-bajo')) { const enlaces = [...lista.children].map(a => a.getBoundingClientRect()); for (const e of hojas) if (sec.contains(e) && visible(e) && !e.closest('.vb-casa')) { const r = e.getBoundingClientRect(), l = enlaces.find(l => r.bottom > l.top + 2 && r.top < l.bottom - 2 && r.right > l.left + 2 && r.left < l.right - 2); if (l) fallas.push(`#lista va sobre ${nombre(e)} ${caja(r)}, enlace en ${caja(l)}`); } }
  // dos textos montados: se comparan los rectángulos de sus líneas, recortados a lo que se ve
  const lineas = [];
  for (const e of hojas) {
    if (!sec.contains(e) || !visible(e) || e.closest('.vb-casa')) continue;
    for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 1) lineas.push({ e, l: r.left, t: r.top, r: r.right, b: r.bottom }); }
  }
  const montados = new Set();
  for (let i = 0; i < lineas.length; i++) for (let j = i + 1; j < lineas.length; j++) { const a = lineas[i], c = lineas[j]; if (a.e === c.e) continue; const x = Math.min(a.r, c.r) - Math.max(a.l, c.l), y = Math.min(a.b, c.b) - Math.max(a.t, c.t), k = `${nombre(a.e)} y ${nombre(c.e)}`; if (x > 2 && y > 2 && !montados.has(k)) { montados.add(k); fallas.push(`se montan ${k}: ${Math.round(x)}×${Math.round(y)} px`); } }
  // cada texto, llevado a la vista
  for (const e of hojas) {
    const suyo = sec.contains(e);
    if (e.closest('.vb-casa')) continue; // el teléfono de la portada asoma cortado a propósito
    if (suyo && larga) { const r = e.getBoundingClientRect(), y = Math.max(arriba, Math.min(fin, scrollY + r.top + r.height / 2 - innerHeight / 2)); if (r.top < innerHeight * .25 || r.bottom > innerHeight * .75) await irA(y); }
    if (!visible(e)) continue;
    const s = getComputedStyle(e);
    if (/hidden|clip/.test(s.overflowX + s.overflowY) && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) && s.display !== 'inline') fallas.push(`cortado ${nombre(e)}: ${e.scrollWidth}×${e.scrollHeight} en ${e.clientWidth}×${e.clientHeight}`);
    const r = e.getClientRects()[0]; if (!r) continue;
    for (const a of recortes(e)) { const c = a.getBoundingClientRect(), d = Math.max(c.left - r.left, r.right - c.right, c.top - r.top, r.bottom - c.bottom); if (d > 2) { fallas.push(`cortado ${nombre(e)}: se sale ${Math.round(d)} px de ${nombre(a).split(' ')[0]}`); break; } }
    const x = r.left + r.width / 2, y = r.top + r.height / 2; if (!suyo && (y < 0 || y > innerHeight)) continue; // la barra que se fue con la página
    const antes = e.style.pointerEvents; e.style.pointerEvents = 'auto'; const q = document.elementFromPoint(x, y); e.style.pointerEvents = antes;
    if (!q) { fallas.push(`fuera de la pantalla ${nombre(e)} ${caja(r)}`); continue; }
    if (q === e || e.contains(q) || q.contains(e) || getComputedStyle(q).opacity === '0') continue; // lo transparente encima (el selector de color) no tapa
    if (suyo && lista.contains(q) && raiz.classList.contains('pasa-bajo')) continue;
    fallas.push(`tapado ${nombre(e)} ${caja(r)} por ${nombre(q)}`);
  }
  await irA(arriba); return fallas;
};

async function panel(p, falla) {
  const P = p.locator('#p-ajustes'), lee = () => p.evaluate(() => ({ ...document.documentElement.dataset }));
  const quieto = () => p.evaluate(async () => { const e = document.querySelector('#p-ajustes'); let a = '', n = 0; for (let i = 0; i < 90 && n < 4; i++) { await new Promise(requestAnimationFrame); const r = e.getBoundingClientRect(), v = [r.left, r.top, r.width, r.height].join(); n = v === a ? n + 1 : 0; a = v; } });
  const cabe = async cuando => {
    await quieto();
    const r = await p.evaluate(() => { const r = document.querySelector('#p-ajustes').getBoundingClientRect(), t = [...document.querySelectorAll('.tamano button')].map(b => b.getBoundingClientRect()); return { l: r.left, t: r.top, r: r.right, b: r.bottom, W: innerWidth, H: innerHeight, filas: t.map(x => Math.round(x.top)), altos: t.map(x => Math.round(x.height)) }; });
    if (r.l < -1 || r.t < -1 || r.r > r.W + 1 || r.b > r.H + 1) falla(`panel ${cuando}: no cabe, va de ${Math.round(r.l)},${Math.round(r.t)} a ${Math.round(r.r)},${Math.round(r.b)} en ${r.W}×${r.H}`);
    if (new Set(r.filas).size !== 1) falla(`panel ${cuando}: A, A+ y A++ en filas distintas, y=${r.filas}`);
    if (r.altos.some(h => h > 60)) falla(`panel ${cuando}: un botón de tamaño se parte, altos ${r.altos}`);
  };
  const aprieta = async (sel, que) => {
    const l = P.locator(sel);
    await l.scrollIntoViewIfNeeded(); await quieto();
    const m = await l.evaluate(e => { const r = e.getBoundingClientRect(), c = e.closest('[popover]').getBoundingClientRect(); return { fuera: Math.max(c.left - r.left, r.right - c.right, c.top - r.top, r.bottom - c.bottom), w: r.width, h: r.height }; });
    if (m.fuera > 1) falla(`panel: ${que} queda ${Math.round(m.fuera)} px fuera del panel`);
    if (m.w < 43.5 || m.h < 43.5) falla(`panel: ${que} mide ${Math.round(m.w)}×${Math.round(m.h)}`);
    try { await l.click({ timeout: 2000 }); } catch (e) { falla(`panel: ${que} no recibe el clic (${(e.message.match(/<[^\n]*intercepts pointer events/) || [e.message.split('\n')[0]])[0]})`); return false; }
    await cuadros(p, 3); await cabe(`tras ${que}`); return true;
  };
  const restablece = async () => {
    if (!await aprieta('#restablecer', 'Dejar como estaba')) return;
    const d = await lee(), bien = d.size === '1' && d.links === 'normal' && d.spacing === 'normal' && d.contrast === 'normal' && d.motion === 'reduce'; // reduce: es lo que pide el navegador de la prueba
    if (!bien) falla(`panel: Dejar como estaba deja ${JSON.stringify(d)}`);
    await marcas();
  };
  const marcas = async () => {
    const m = await p.evaluate(I => { const d = document.documentElement.dataset; return [...[...document.querySelectorAll('#p-ajustes [data-pref]')].filter(b => b.getAttribute('aria-checked') !== String(d[b.dataset.pref] === I[b.dataset.pref])).map(b => `aria-checked de ${b.dataset.pref}`), ...[...document.querySelectorAll('.tamano button')].filter(b => b.getAttribute('aria-pressed') !== String(b.dataset.size === d.size)).map(b => `aria-pressed de ${b.textContent}`)]; }, INTERRUPTOR);
    if (m.length) falla(`panel: no calza ${m.join(', ')}`);
  };
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await cuadros(p, 3);
  try { await p.click('[popovertarget=p-ajustes]', { timeout: 3000 }); } catch (e) { falla('no se puede abrir el panel: ' + e.message.split('\n')[0]); return; }
  await cabe('al abrir');
  await restablece(); // desde letra normal, y subiendo con el panel abierto
  for (const [n, v] of [['A', '1'], ['A+', '1.25'], ['A++', '1.5']]) if (await aprieta(`.tamano [data-size="${v}"]`, n)) { const d = await lee(); if (d.size !== v) falla(`panel: ${n} deja el tamaño en ${d.size}`); await marcas(); }
  for (const [k, si] of Object.entries(INTERRUPTOR)) { const antes = (await lee())[k]; if (await aprieta(`[data-pref=${k}]`, `interruptor ${k}`)) { const d = (await lee())[k]; if (d !== (antes === si ? 'normal' : si)) falla(`panel: el interruptor ${k} pasa de ${antes} a ${d}`); await marcas(); } }
  for (const [sel, k] of [['[data-idioma]', 'lang'], ['[data-tema]', 'theme']]) {
    if (!await P.locator(sel).isVisible()) { if (await p.evaluate(async () => (await import('/sitio/motor.js')).M.celular)) falla(`panel: falta el botón de ${k} en celular`); continue; }
    for (let vez = 0; vez < 2; vez++) { const antes = (await lee())[k]; if (await aprieta(sel, k === 'lang' ? 'Idioma' : 'Tema')) { const d = (await lee())[k]; if (d === antes) falla(`panel: ${k} no cambia`); } }
  }
  await restablece();
  if (process.env.FOTOS) { await aprieta('.tamano [data-size="1.5"]', 'A++'); for (const k of Object.keys(INTERRUPTOR)) if ((await lee())[k] !== INTERRUPTOR[k]) await aprieta(`[data-pref=${k}]`, k); }
}

async function proyectos(p, falla) {
  for (const id of PROYECTOS) {
    await p.evaluate(id => { location.hash = `#abrir-${id}`; }, id);
    if (!await p.waitForFunction(id => !document.querySelector('#proyecto').hidden && document.querySelector('#proyecto').dataset.id === id, id, { timeout: 5000 }).then(() => true, () => false)) { falla(`${id}: no abre`); continue; }
    await p.waitForTimeout(350);
    const f = await p.evaluate(async () => {
      const fallas = [], raiz = document.documentElement, c = document.querySelector('#proyecto'), cuadro = () => new Promise(requestAnimationFrame); c.scrollTop = 0; await cuadro();
      if (raiz.scrollWidth > innerWidth) fallas.push(`scroll horizontal de la página: sobran ${raiz.scrollWidth - innerWidth} px`);
      if (c.scrollWidth > c.clientWidth) fallas.push(`scroll horizontal del proyecto: sobran ${c.scrollWidth - c.clientWidth} px`);
      const nombre = e => `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : e.classList.length ? '.' + e.classList[0] : ''}> «${(e.textContent.trim() || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 24)}»`;
      const mira = e => { const r = e.getBoundingClientRect(), q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), m = `${nombre(e)} [${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}]`;
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return `${m} queda fuera de la pantalla`; return q && (q === e || e.contains(q) || q.contains(e)) ? '' : `${m} tapado por ${q ? nombre(q) : 'nada'}`; };
      const v = document.querySelector('#volver'), mv = v.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ? mira(v) : 'Volver no se ve'; if (mv) fallas.push(mv);
      for (const e of document.querySelectorAll('#ventana-dentro :is(button, select, input, [role=slider])')) {
        if (!e.checkVisibility({ visibilityProperty: true }) || !e.getBoundingClientRect().width || e.closest('.oculto')) continue;
        // si está en un panel o una fila que se desliza, se desliza hasta él; la página no
        for (let a = e.parentElement; a && a.id !== 'ventana'; a = a.parentElement) { const s = getComputedStyle(a), r = e.getBoundingClientRect(), t = a.getBoundingClientRect(); if (/auto|scroll/.test(s.overflowY)) a.scrollTop += r.top + r.height / 2 - t.top - t.height / 2; if (/auto|scroll/.test(s.overflowX)) a.scrollLeft += r.left + r.width / 2 - t.left - t.width / 2; }
        const m = mira(e); if (m) fallas.push(m);
      }
      return fallas;
    });
    f.forEach(x => falla(`${id}: ${x}`));
    try { await p.click('#volver', { timeout: 2000 }); } catch { falla(`${id}: Volver no recibe el clic`); await p.keyboard.press('Escape'); }
    await p.waitForFunction(() => document.querySelector('#proyecto').hidden, null, { timeout: 5000 }).catch(() => falla(`${id}: no cierra`));
  }
}

async function corre({ w, h, lang, theme, max }) {
  const nombre = `${w}×${h} ${lang} ${theme === 'dark' ? 'oscuro' : 'claro'} ${max ? 'al máximo' : 'normal'}`, fallas = [], falla = x => fallas.push(x), errores = new Set();
  const cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 768, locale: lang === 'es' ? 'es-CL' : 'en-US', colorScheme: theme, reducedMotion: 'reduce' });
  await cx.addInitScript(p => { if (!localStorage.getItem('jj-prefs')) localStorage.setItem('jj-prefs', p); }, JSON.stringify({ lang, theme, ...(max ? MAXIMO : {}) }));
  const p = await cx.newPage(); p.on('pageerror', e => errores.add(e.message)); p.on('console', m => m.type() === 'error' && errores.add(`${m.text()} ${m.location().url}`)); p.on('response', r => r.status() >= 400 && errores.add(`${r.status()} ${r.url()}`));
  try {
    await p.goto(srv.url, { waitUntil: 'load' });
    await p.waitForFunction(async () => { const { M } = await import('/sitio/motor.js'); return M.secciones.length && M.secciones.every(s => M.escenas[s.id]); }, null, { timeout: 15000 }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    await p.evaluate(() => { document.documentElement.style.scrollSnapType = 'none'; }); // si no, el navegador devuelve el scroll al inicio de la sección
    for (const id of await p.evaluate(() => [...document.querySelectorAll('section[data-escena]')].map(e => e.id))) {
      const f = await p.evaluate(revisa, id); f.forEach(x => falla(`${id}: ${x}`)); const s = await sobra(p); if (s > 0) falla(`${id}: scroll horizontal, sobran ${s} px`);
      if (process.env.FOTOS && lang === 'es') { await p.evaluate(id => scrollTo({ top: document.getElementById(id).offsetTop, behavior: 'instant' }), id); await cuadros(p, 4); await p.screenshot({ path: path.join(process.env.FOTOS, `${w}-${theme}-${max ? 'max' : 'normal'}-${id}.png`) }); }
    }
    await p.evaluate(() => { document.documentElement.style.scrollSnapType = ''; scrollTo({ top: 0, behavior: 'instant' }); });
    await panel(p, falla);
    if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `panel-${w}-${lang}-${theme}-${max ? 'max' : 'normal'}.png`) });
    if (max) { // el panel dejó los ajustes como estaban: se vuelve a cargar con todo al máximo
      await p.evaluate(p => localStorage.setItem('jj-prefs', p), JSON.stringify({ lang, theme, ...MAXIMO })); await p.reload({ waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400); await proyectos(p, falla);
    }
  } catch (e) { falla('se cayó: ' + e.message.split('\n')[0]); }
  if (errores.size) falla('errores: ' + [...errores].join(' | '));
  await cx.close();
  console.log(fallas.length ? `MAL  ${nombre}\n     ${[...new Set(fallas)].join('\n     ')}` : `bien ${nombre}`); return !!fallas.length;
}
// de a cuatro a la vez, en el mismo navegador
const cola = [...casos], t0 = Date.now(); let mal = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (cola.length) if (await corre(cola.shift())) mal++; }));
console.log(`${mal ? `${mal} de ${casos.length} casos con fallas` : `${casos.length} casos bien`} (${Math.round((Date.now() - t0) / 1000)} s)`); await b.close(); srv.cerrar(); process.exit(mal ? 1 : 0);
