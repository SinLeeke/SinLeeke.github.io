// Graba y revisa la animación de cambio de tema: node pruebas/transicion.mjs <id> [a|b] [--solo 1440|390] [--abajo]
// Deja en propuestas/<id>/capturas/ una hoja por caso con 20 cuadros en orden y su tiempo en ms. Falla con errores, trabas o restos.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import { servir } from './servidor.mjs';
const [id, ...resto] = process.argv.slice(2), v = /^[ab]$/.test(resto[0]) ? resto[0] : '', solo = resto.includes('--solo') ? +resto[resto.indexOf('--solo') + 1] : 0, abajo = resto.includes('--abajo');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), cap = path.join(raiz, 'propuestas', id, 'capturas'); fs.mkdirSync(cap, { recursive: true });
const { chromium } = createRequire(pathToFileURL((process.env.PW || 'C:/Users/Juan/.agents/skills/diseno-pasadas/scripts') + '/'))('playwright-core');
const srv = await servir(raiz), b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), falla = [];
const url = srv.url + `propuestas/${id}/index.html${v ? '?v=' + v : ''}`, tema = p => p.evaluate(() => document.documentElement.dataset.theme);
const libre = p => p.waitForFunction(() => !document.documentElement.dataset.vt, null, { timeout: 9000 });
async function abre(w, h, theme, motion) {
  const cel = w < 700, cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: cel, hasTouch: cel, deviceScaleFactor: cel ? 2 : 1 });
  await cx.addInitScript(([t, m]) => { if (!localStorage.getItem('jj-prefs')) localStorage.setItem('jj-prefs', JSON.stringify({ theme: t, lang: 'es', ...(m ? { motion: 'reduce' } : {}) })); sessionStorage.setItem('jj-intro', '1'); }, [theme, motion]);
  const p = await cx.newPage(); p.on('pageerror', e => falla.push(`${w} ${theme}: ${e.message}`)); p.on('console', m => m.type() === 'error' && falla.push(`${w} ${theme}: consola: ${m.text().slice(0, 200)}`));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(2600); if (abajo) { await p.evaluate(() => document.querySelector('#proyectos, main section:nth-of-type(2)').scrollIntoView()); await p.waitForTimeout(900); }
  return p;
}
async function graba(w, h, desde) {
  const p = await abre(w, h, desde), cdp = await p.context().newCDPSession(p), fr = [], hacia = desde === 'dark' ? 'light' : 'dark', n = `${v || 'v'}-${w}-a-${hacia === 'light' ? 'claro' : 'oscuro'}${abajo ? '-abajo' : ''}`;
  // primero sin grabar, para que la medida de fluidez valga
  const m = await p.evaluate(() => new Promise(ok => { const t = []; const t0 = performance.now(); let u = t0, primero = 0; document.querySelector('#theme-btn').click(); const sigue = document.documentElement.dataset.vt; primero = performance.now() - t0;
    const k = x => { t.push(x - u); u = x; if (document.documentElement.dataset.vt && x - t0 < 8000) requestAnimationFrame(k); else { const o = t.slice(1).sort((a, b) => a - b); ok({ vt: !!sigue, bloqueo: primero, dura: x - t0, med: o[o.length >> 1], p95: o[Math.floor(o.length * .95)], max: o.at(-1), n: t.length }); } }; requestAnimationFrame(k); }));
  if (await tema(p) !== hacia) falla.push(`${n}: no cambió el tema`); if (!m.vt) falla.push(`${n}: falta data-vt en <html> mientras anima`); if (m.dura > 3200) falla.push(`${n}: dura ${m.dura.toFixed(0)} ms, el tope es 3200`);
  console.log(`${n}: dura ${m.dura.toFixed(0)} ms, clic ${m.bloqueo.toFixed(0)} ms, cuadro mediano ${m.med.toFixed(1)}, p95 ${m.p95.toFixed(1)}, peor ${m.max.toFixed(0)} ms`);
  await p.evaluate(t => { const s = JSON.parse(localStorage.getItem('jj-prefs')); s.theme = t; localStorage.setItem('jj-prefs', JSON.stringify(s)); }, desde); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2600); if (abajo) { await p.evaluate(() => document.querySelector('#proyectos, main section:nth-of-type(2)').scrollIntoView()); await p.waitForTimeout(900); }
  cdp.on('Page.screencastFrame', f => { fr.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: w < 700 ? 390 : 960, maxHeight: 844 }); await p.waitForTimeout(250); const t0 = Date.now(); await p.evaluate(() => document.querySelector('#theme-btn').click()); await libre(p).catch(() => falla.push(`${n}: no termina`)); await p.waitForTimeout(350); await cdp.send('Page.stopScreencast');
  const fin = Date.now() - 300, el = Array.from({ length: 20 }, (_, i) => { const t = t0 - 30 + (fin - t0) * i / 19; return fr.reduce((a, f) => Math.abs(f[0] - t) < Math.abs(a[0] - t) ? f : a, fr[0]); }), an = w < 700 ? 195 : 480;
  const q = await p.context().browser().newPage({ viewport: { width: an * (w < 700 ? 10 : 5), height: 100 } }); await q.setContent(`<style>*{margin:0}body{display:grid;grid-template-columns:repeat(${w < 700 ? 10 : 5},1fr);background:#555;gap:3px;font:12px monospace}div{position:relative}img{width:100%;display:block}b{position:absolute;left:0;top:0;background:#fff;color:#000;padding:1px 4px}</style>` + el.map(f => `<div><img src="data:image/jpeg;base64,${f[1]}"><b>${Math.round(f[0] - t0)}</b></div>`).join('')); await q.waitForTimeout(300); await q.screenshot({ path: path.join(cap, n + '.jpg'), type: 'jpeg', quality: 82, fullPage: true }); await q.close(); await p.context().close();
}
async function firmeza() {
  const p = await abre(1440, 900, 'dark'); for (const espera of [250, 900, 60]) { await p.evaluate(() => document.querySelector('#theme-btn').click()); await p.waitForTimeout(espera); } await libre(p).catch(() => falla.push('tres clics seguidos lo traban'));
  if (await tema(p) !== 'light') falla.push('tres clics seguidos dejan el tema equivocado'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({ lienzos: document.querySelectorAll('body > canvas:not(#net):not(#neb)').length, ov: getComputedStyle(document.body).overflow, attr: [...document.documentElement.attributes].map(a => a.name + '=' + a.value.slice(0, 40)).join(' '), ig: window.__bh && window.__bh.ig, gs: window.__bh && window.__bh.gs, clic: document.elementFromPoint(720, 450)?.tagName })); console.log('al terminar:', JSON.stringify(r)); if (window_mal(r)) falla.push('el agujero no quedó en su estado normal (ig y gs deben ser 1)');
  await p.context().close(); const q = await abre(390, 844, 'dark', true); await q.evaluate(() => document.querySelector('#theme-btn').click()); if (await tema(q) !== 'light' || await q.evaluate(() => document.documentElement.dataset.vt)) falla.push('con movimiento reducido el tema debe cambiar al instante, sin animación'); await q.context().close();
}
const window_mal = r => r.ig !== undefined && r.ig !== null && (r.ig !== 1 || r.gs !== 1);
// de a uno: así la medida de fluidez no compite con otra grabación
for (const [w, h] of [[1440, 900], [390, 844]]) if (!solo || solo === w) for (const d of ['dark', 'light']) await graba(w, h, d);
if (!solo && !abajo) await firmeza();
await b.close(); srv.cerrar(); console.log(falla.length ? 'FALLA\n- ' + [...new Set(falla)].join('\n- ') : `OK ${id} ${v}`); process.exit(falla.length ? 1 : 0);
