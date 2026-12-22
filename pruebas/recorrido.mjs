// El recorrido al bajar: node pruebas/recorrido.mjs [--contra <carpeta con otra versión>]
// Títulos que se estiran y se arman, luz de cada proyecto, agujero al final, idioma, movimiento reducido y fluidez en un celular lento.
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import path from 'path';
import { servir } from './servidor.mjs';
const { chromium } = createRequire(pathToFileURL((process.env.PW || 'C:/Users/Juan/.agents/skills/diseno-pasadas/scripts') + '/'))('playwright-core');
const k = process.argv.indexOf('--contra'), srv = await servir(), otro = k > 0 ? await servir(path.resolve(process.argv[k + 1])) : null, cap = path.resolve('pruebas/capturas');
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), malo = [], ok = [], chk = (n, v, d = '') => v ? ok.push(n) : malo.push(`${n} ${typeof d === 'string' ? d : JSON.stringify(d)}`);
const abre = async (n, url, w, h, prefs) => {
  const cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700, deviceScaleFactor: w < 700 ? 2 : 1 }), p = await cx.newPage(); p.on('pageerror', e => malo.push(`${n}: ${e.message}`)); p.on('console', m => m.type() === 'error' && malo.push(`${n}: ${m.text().slice(0, 160)}`));
  await p.addInitScript(s => { if (!localStorage.getItem('jj-prefs')) localStorage.setItem('jj-prefs', JSON.stringify(s)); sessionStorage.setItem('jj-intro', '1'); }, prefs); await p.goto(url, { waitUntil: 'load' }); await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' }); await p.waitForTimeout(1000); return p;
};
const baja = (p, px) => p.evaluate(async px => { for (let y = scrollY; y < document.documentElement.scrollHeight; y += px) { scrollTo(0, y); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); } }, px);
const enteros = (p, en) => p.evaluate(en => [...document.querySelectorAll('main h2, .project h3')].filter(h => h.offsetHeight && !h.closest('[data-moment]')).filter(h => h.querySelector('.le') || h.hasAttribute('aria-label') || getComputedStyle(h).opacity !== '1' || (en && h.dataset.en && h.textContent !== new DOMParser().parseFromString(h.dataset.en, 'text/html').body.textContent)).map(h => h.outerHTML.slice(0, 120)), en);

const grande = (async () => { // computador
  const p = await abre('pc', srv.url, 1440, 900, { theme: 'dark', lang: 'es' });
  chk('El orden es proyectos, juegos, sobre mí', (await p.evaluate(() => [...document.querySelectorAll('main section[id]')].map(s => s.id).join())).startsWith('proyectos,juegos,sobre-mi,experiencia,habilidades'));
  await p.evaluate(() => { const h = document.querySelector('.project:nth-of-type(3) h3'); scrollTo(0, h.getBoundingClientRect().top + scrollY - innerHeight * .8); }); await p.waitForTimeout(900);
  const e = await p.evaluate(() => [...document.querySelectorAll('.project:nth-of-type(3) .le')].map(l => new DOMMatrix(getComputedStyle(l).transform).d)); chk('Las letras llegan estiradas, más hacia el agujero', e.at(-1) > 2 && e.at(-1) > e[0], e.map(x => +x.toFixed(1))); chk('Mientras se arma, se lee entero con lector de pantalla', await p.evaluate(() => document.querySelector('.project:nth-of-type(3) h3').getAttribute('aria-label')) === 'Teatro La Divine');
  const luz = []; for (const i of [1, 2, 3, 4, 5]) { await p.evaluate(i => { const h = document.querySelector(`.project:nth-of-type(${i}) .cab`); scrollTo(0, h.getBoundingClientRect().top + scrollY - 200); }, i); await p.waitForTimeout(1600); luz.push(Math.round((await p.evaluate(() => __luz.h) + 720) % 360)); }
  chk('Cada proyecto tiñe el cielo con su color', luz.every((h, i) => Math.abs(((h - [350, 146, 40, 176, 216][i] + 540) % 360) - 180) < 14), luz);
  await p.evaluate(() => scrollTo(0, 0)); await baja(p, 160); await p.waitForTimeout(1500); let a = await enteros(p); chk('Al bajar todo, cada título vuelve a ser texto normal', !a.length, a); chk('El agujero vuelve al final', await p.evaluate(() => __bhPos.y > 0 && __bhPos.y < innerHeight && __bhPos.x > innerWidth / 2)); chk('El cielo vuelve al rojo', Math.abs(await p.evaluate(() => __luz.h % 360) - 350) < 12);
  await p.click('#lang-btn'); await p.waitForTimeout(800); a = await enteros(p, true); chk('En inglés los títulos cambian enteros', !a.length, a);
  await p.evaluate(() => { const c = document.querySelector('.project:nth-of-type(3) .media'); scrollTo(0, c.getBoundingClientRect().top + scrollY + 60); }); await p.waitForTimeout(500); chk('La explicación acompaña a la demo', await p.evaluate(() => { const t = document.querySelector('.project:nth-of-type(3) .copy').getBoundingClientRect().top; return t > 90 && t < 130; }));
  await p.context().close();
})(), medias = (async () => {
  const q = await abre('a medias', srv.url, 1440, 900, { theme: 'dark', lang: 'es' }), medio = s => q.evaluate(s => { const h = document.querySelector(s); scrollTo(0, h.getBoundingClientRect().top + scrollY - innerHeight * .8); return new Promise(o => setTimeout(() => o(h.querySelectorAll('.le').length), 700)); }, s);
  const n1 = await medio('#proyectos h2'); await q.click('#lang-btn'); await q.waitForTimeout(300); chk('Cambiar de idioma a media animación deja el título entero', n1 > 3 && await q.locator('#proyectos h2').innerHTML() === 'Projects');
  const n2 = await medio('.project:nth-of-type(2) h3'); await q.evaluate(() => document.querySelector('[data-pref="motion"]').click()); await q.waitForTimeout(300); chk('Y activar "reducir movimiento" también', n2 > 3 && !(await q.locator('.le').count()) && await q.locator('.project:nth-of-type(2) h3').innerHTML() === 'Velo'); await q.context().close();
  const r = await abre('reducido', srv.url, 1440, 900, { theme: 'light', lang: 'es', motion: 'reduce' }); chk('Con movimiento reducido no se parten letras', !(await r.locator('.le').count())); await r.context().close();
})();
await Promise.all([grande, medias]);

const fluidez = async (url) => { // celular lento: bajar toda la página a ritmo de dedo
  const p = await abre('cel', url, 390, 844, { theme: 'dark', lang: 'es' }), c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const d = await p.evaluate(() => new Promise(ok => { const d = [], fin = document.documentElement.scrollHeight - innerHeight; let u = 0, y = 0; requestAnimationFrame(function f(t) { if (u) { d.push(t - u); y += (t - u) * 1.9; } u = t; scrollTo(0, y); y < fin ? requestAnimationFrame(f) : ok(d); }); }));
  d.sort((x, y) => x - y); const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); await p.context().close(); return { p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), largos: +(100 * d.filter(x => x > 50).length / d.length).toFixed(1), sobra };
};
const N = [], V = []; { const p = await abre('ancho', srv.url, 390, 844, { theme: 'dark', lang: 'es' }); chk('En el celular nada se sale del ancho', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.context().close(); }
for (let i = 0; otro && i < 2; i++) { N.push(await fluidez(srv.url)); V.push(await fluidez(otro.url)); }
if (otro) console.log('celular 4x más lento, esta versión', JSON.stringify(N)); if (otro) console.log('celular 4x más lento, la otra    ', JSON.stringify(V));
await b.close(); srv.cerrar(); otro?.cerrar(); console.log(ok.map(n => '  OK   ' + n).join('\n')); console.log(malo.length ? 'FALLA\n- ' + malo.join('\n- ') : `${ok.length} de ${ok.length} puntos OK`); process.exit(malo.length ? 1 : 0);
