// Prueba punto por punto de lo que el sitio ya hacía antes de sumar las 5 ideas.
// Uso: node pruebas/inventario.mjs [url] [--solo Rocas]   (sin url levanta su propio servidor; necesita playwright-core: PW=<carpeta con node_modules>)
// Cada grupo corre en su propia pestaña, de a 3, para terminar en cerca de un minuto.
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { servir } from './servidor.mjs';
const args = process.argv.slice(2), k = args.indexOf('--solo'), solo = k < 0 ? '' : args.splice(k, 2)[1]; // --solo corre los grupos cuyo código nombra ese texto
const srv = args[0] ? null : await servir(), url = args[0] || srv.url;
const require = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const res = [], errores = [];

async function pagina({ w = 1440, h = 900, theme = 'dark', lang = 'es', motion = 'normal', intro = false, sinGL = false } = {}) {
  const cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700, locale: 'es-CL' });
  await cx.addInitScript(([t, l, m, intro, sinGL]) => {
    if (!localStorage.getItem('jj-prefs')) localStorage.setItem('jj-prefs', JSON.stringify({ theme: t, lang: l, ...(m === 'reduce' ? { motion: m } : {}) }));
    if (!intro) sessionStorage.setItem('jj-intro', '1');
    if (sinGL) { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; }
  }, [theme, lang, motion, intro, sinGL]);
  const p = await cx.newPage();
  p.on('console', m => { if (m.type() === 'error' && !(sinGL && /WebGL/i.test(m.text()))) errores.push(m.text().slice(0, 200)); });
  p.on('pageerror', e => errores.push('pageerror: ' + e.message));
  await p.goto(url, { waitUntil: 'load' });
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.waitForTimeout(intro ? 200 : 1200);
  return p;
}
const chk = async (g, n, fn) => { let ok = false, d = ''; try { const r = await fn(); ok = r === true || r === undefined; if (!ok) d = JSON.stringify(r); } catch (e) { d = e.message.split('\n')[0].slice(0, 160); } res.push([g, n, ok, d]); };
const es = (a, e) => a === e || { salio: a, esperado: e };
const ver = (p, s) => p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), s);
const txt = (p, s) => p.evaluate(s => document.querySelector(s).textContent.trim(), s);
const hasta = (p, f, a, t = 8000) => p.waitForFunction(f, a, { timeout: t }).then(() => true);

const grupos = [
async () => { const G = 'General', p = await pagina({ intro: true });
  await chk(G, 'La intro de carga se ve en la primera visita', async () => es(await p.locator('#intro').isVisible(), true));
  await chk(G, 'La intro se salta con una tecla', async () => { await p.keyboard.press('a'); return hasta(p, () => !document.querySelector('#intro'), null, 4000); });
  await chk(G, 'La intro no vuelve a salir en la misma sesión', async () => { await p.reload(); await p.waitForTimeout(500); return es(await p.locator('#intro').count(), 0); });
  await chk(G, 'El primer Tab llega a "Saltar al contenido"', async () => { await p.keyboard.press('Tab'); return es(await p.evaluate(() => document.activeElement.className), 'skip'); });
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  for (const s of ['sobre-mi', 'proyectos', 'experiencia', 'habilidades']) await chk(G, `El menú lleva a #${s}`, async () => { await p.click(`nav a[href="#${s}"]`); await p.waitForTimeout(400); const y = await p.evaluate(s => document.querySelector('#' + s + ' h2').getBoundingClientRect().top, s); return y > 40 && y < 260 || { y }; });
  await chk(G, 'La barra marca borde al bajar', async () => es(await p.evaluate(() => document.querySelector('nav').classList.contains('solid')), true));
  await chk(G, 'Cambia a inglés todo lo traducible', async () => { await p.click('#lang-btn'); await p.waitForTimeout(700); return p.evaluate(() => { const n = document.createElement('i'); const malos = [...document.querySelectorAll('[data-en]')].filter(e => { n.innerHTML = e.dataset.en; return e.textContent.trim() !== n.textContent.trim(); }).length; return document.documentElement.lang === 'en' && !malos || { malos }; }); });
  await chk(G, 'El idioma queda guardado', async () => { await p.reload(); await p.waitForTimeout(500); return es(await p.evaluate(() => document.documentElement.lang), 'en'); });
},
async () => { const G = 'Tema y fondo', p = await pagina();
  await chk(G, 'Agujero negro en WebGL activo', () => p.evaluate(() => !!window.__bh && getComputedStyle(document.querySelector('#net + canvas')).display === 'block'));
  await chk(G, 'La red de estrellas se mueve', async () => { const f = () => p.evaluate(() => { const c = document.querySelector('#net'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 997) h = (h * 31 + d[i]) | 0; return h; }); const a = await f(); await p.waitForTimeout(300); return a !== await f(); });
  await chk(G, 'Cambia a claro con la explosión', async () => { await p.click('#theme-btn'); await p.waitForTimeout(500); const en = await p.evaluate(() => document.documentElement.dataset.vt || ''); await hasta(p, () => !document.documentElement.dataset.vt, null, 6000); return en.startsWith('bh-out') && es(await p.evaluate(() => document.documentElement.dataset.theme), 'light') || { en }; });
  await chk(G, 'Mármol y agujero blanco en claro', () => p.evaluate(() => window.__neb.ok && document.querySelector('#neb').style.display === 'block' && window.__bh.wh === 1));
  await chk(G, 'Vuelve a oscuro con la absorción', async () => { await p.click('#theme-btn'); await p.waitForTimeout(500); const en = await p.evaluate(() => document.documentElement.dataset.vt || ''); await hasta(p, () => !document.documentElement.dataset.vt, null, 7000); return en.startsWith('bh-in') && es(await p.evaluate(() => document.documentElement.dataset.theme), 'dark') || { en }; });
  await chk(G, 'Dos cambios de tema seguidos no lo traban', async () => { await p.click('#theme-btn'); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#theme-btn').click()); await hasta(p, () => !document.documentElement.dataset.vt, null, 8000); return es(await p.evaluate(() => document.documentElement.dataset.theme + document.querySelectorAll('canvas[style*="bhfx"]').length), 'dark0'); });
  await chk(G, 'El tema queda guardado', async () => { await p.click('#theme-btn'); await hasta(p, () => !document.documentElement.dataset.vt, null, 6000); await p.reload(); await p.waitForTimeout(400); return es(await p.evaluate(() => document.documentElement.dataset.theme), 'light'); });
},
async () => { const G = 'Accesibilidad', p = await pagina();
  const D = k => p.evaluate(k => document.documentElement.dataset[k], k);
  await chk(G, 'Abre el panel', async () => { await p.click('#a11y-btn'); await p.waitForTimeout(350); return es(await p.locator('#a11y').isVisible(), true); });
  await chk(G, 'Tamaño de texto A+ y A++', async () => { await p.click('[data-size="1.25"]'); const a = await p.evaluate(() => getComputedStyle(document.body).zoom); await p.click('[data-size="1.5"]'); const c = await p.evaluate(() => getComputedStyle(document.body).zoom); return a === '1.25' && c === '1.5' || { a, c }; });
  await p.click('[data-size="1"]');
  await chk(G, 'Alto contraste', async () => { await p.click('[data-pref="contrast"]'); await p.waitForTimeout(900); return es(await D('contrast'), 'high'); });
  await chk(G, 'Subrayar enlaces', async () => { await p.click('[data-pref="links"]'); return es(await p.evaluate(() => getComputedStyle(document.querySelector('nav ul a')).textDecorationLine), 'underline'); });
  await chk(G, 'Más espacio entre líneas', async () => { await p.click('[data-pref="spacing"]'); return es(await D('spacing'), 'loose'); });
  await chk(G, 'Reducir movimiento', async () => { await p.click('[data-pref="motion"]'); return es(await D('motion'), 'reduce'); });
  await chk(G, 'Restablecer', async () => { await p.click('#prefs-reset'); return es([await D('contrast'), await D('links'), await D('spacing'), await D('motion')].join(), 'normal,normal,normal,normal'); });
  await chk(G, 'Escape cierra y devuelve el foco', async () => { await p.keyboard.press('Escape'); return hasta(p, () => document.querySelector('#a11y').hidden && document.activeElement.id === 'a11y-btn', null, 2500); });
  await chk(G, 'Tocar afuera lo cierra', async () => { await p.click('#a11y-btn'); await p.waitForTimeout(300); await p.mouse.click(300, 700); return hasta(p, () => document.querySelector('#a11y').hidden, null, 2500); });
  const r = await pagina({ motion: 'reduce' });
  await chk(G, 'Con movimiento reducido no hay intro ni nada escondido', () => r.evaluate(() => !document.querySelector('#intro') && [...document.querySelectorAll('h1,.lede,.about,.project,.skills')].every(e => +getComputedStyle(e).opacity === 1)));
  await chk(G, 'Con movimiento reducido el tema cambia al instante', async () => { await r.click('#theme-btn'); return es(await r.evaluate(() => document.documentElement.dataset.theme + (document.documentElement.dataset.vt || '')), 'light'); });
},
async () => { const G = 'Demo UFC', p = await pagina();
  await chk(G, 'La pelea se abre y arma el octágono', async () => { await ver(p, '#ufcfight'); await p.click('#ufcfight summary'); await p.waitForTimeout(1600); return p.evaluate(() => document.querySelector('#ufcfight').open && document.querySelector('.j-b [data-n]').textContent === '74,7 %'); });
  await chk(G, 'La pelea se cierra', async () => { await p.click('#ufcfight summary'); await p.waitForTimeout(700); return es(await p.evaluate(() => document.querySelector('#ufcfight').open), false); });
  await chk(G, 'Monte Carlo llega a 10.000 y da cerca de 74,7 %', async () => { await p.click('#ut1'); await ver(p, '.mc'); await hasta(p, () => document.querySelector('#mc-n').textContent === '10.000', null, 9000); const v = parseFloat((await txt(p, '#mc-p')).replace(',', '.')); return Math.abs(v - 74.7) < 2 || { v }; });
  await chk(G, 'Repetir vuelve a correr', async () => { await p.click('#mc-r'); await p.waitForTimeout(400); const n = await txt(p, '#mc-n'); return n !== '10.000' || { n }; });
  await chk(G, 'Las pestañas se cambian con flechas', async () => { await p.focus('#ut1'); await p.keyboard.press('ArrowLeft'); return es(await p.evaluate(() => document.querySelector('#ut0').getAttribute('aria-selected')), 'true'); });
},
async () => { const G = 'Demo Velo', p = await pagina();
  await chk(G, 'Cambia entre las dos capturas', async () => { await ver(p, '#veloshots'); await p.click('[data-shot="1"]'); return p.evaluate(() => document.querySelectorAll('#veloshots img')[1].classList.contains('on')); });
  const px = () => p.evaluate(() => { const c = document.querySelector('#vz-c'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; });
  await chk(G, 'El ecualizador mueve el visualizador', async () => { await ver(p, '#vz-c'); await p.waitForTimeout(600); const prom = async () => { let s = 0; for (let i = 0; i < 8; i++) { s += await px(); await p.waitForTimeout(60); } return s; }; await p.evaluate(() => document.querySelectorAll('#eq input').forEach(r => { r.value = -12; r.oninput(); })); await p.waitForTimeout(500); const a = await prom(); await p.evaluate(() => document.querySelectorAll('#eq input').forEach(r => { r.value = 12; r.oninput(); })); await p.waitForTimeout(500); const c = await prom(); return c > a * 1.2 || { a, c }; });
  await chk(G, 'Barras y ondas', async () => { await p.click('[data-mode="wave"]'); return es(await p.evaluate(() => document.querySelector('[data-mode="wave"]').getAttribute('aria-pressed')), 'true'); });
  await chk(G, 'Pausar y reproducir', async () => { await p.click('#vz-p'); const a = await txt(p, '#vz-p'); await p.click('#vz-p'); return es(a + '/' + await txt(p, '#vz-p'), 'Reproducir/Pausar'); });
},
async () => { const G = 'Demo La Divine', p = await pagina(); await ver(p, '#seats');
  await chk(G, 'Carga la sala 3D', () => hasta(p, () => window.__pov3d && document.querySelector('#pov canvas'), null, 12000));
  await chk(G, 'Pasar por un asiento cambia la vista', async () => { await p.hover('[data-k="4-3"]'); return es(await txt(p, '#povl'), 'Vista desde fila E, asiento 4'); });
  await chk(G, 'Elegir asientos habilita el pago', async () => { await p.click('[data-k="4-3"]'); await p.click('[data-k="4-4"]'); return es(await txt(p, '#seatmsg') + await p.evaluate(() => document.querySelector('#pay').disabled), '2 asientos seleccionados.false'); });
  await chk(G, 'Completar el pago confirma la reserva', async () => { await p.click('#pay'); await p.waitForTimeout(1300); const t = await txt(p, '#timer'); await p.click('#confirm'); return t !== '10:00' && es(await txt(p, '#seatmsg'), 'Pago aprobado. Reserva confirmada.'); });
  await chk(G, 'Si no pagas, se liberan los asientos', async () => { await p.click('#pay'); await p.click('[data-k="2-3"]'); await p.click('#pay'); await hasta(p, () => /liberó/.test(document.querySelector('#seatmsg').textContent), null, 25000); return es(await p.locator('.seat.lock').count(), 0); });
},
async () => { const G = 'Demo Rocas', p = await pagina(); await ver(p, '#viewer');
  await chk(G, 'Reconoce una roca con su confianza', async () => { await p.click('#snap'); await hasta(p, () => /Confianza/.test(document.querySelector('#rockres').textContent), null, 6000); return es(await txt(p, '#quota'), '1 de 10 reconocimientos'); });
  await chk(G, 'A los 10 usos pide cuenta y conserva el progreso', async () => { for (let i = 0; i < 9; i++) { await hasta(p, () => !document.querySelector('#snap').disabled); await p.click('#snap'); await p.waitForTimeout(100); } await hasta(p, () => document.querySelector('#snap').textContent === 'Crear cuenta'); await p.click('#snap'); return es(await txt(p, '#rockres'), 'Cuenta creada · progreso conservado'); });
},
async () => { const G = 'Demo VoyBus', p = await pagina(); await ver(p, '#vb');
  await chk(G, 'La parada le llega al conductor', async () => { await p.click('#vbask'); return es(await txt(p, '#vbreqs li b'), 'Av. Grecia / Sucre'); });
  await chk(G, 'El conductor la marca atendida', async () => { await p.click('#vbreqs li button'); return es(await txt(p, '#vbreqs'), 'Sin solicitudes por ahora'); });
  await chk(G, 'Mapa/Líneas y Oscuro/Claro', async () => { await p.click('.vb-ctl [data-tab="lineas"]'); await p.click('.vb-ctl [data-th="light"]'); return es(await p.evaluate(() => document.querySelector('.vb-shots img.on').dataset.s), 'lineas-light'); });
  const G2 = 'Clawd y momentos';
  await chk(G2, 'Clawd está vivo y saluda al tocarlo', async () => { await ver(p, '#clawd'); await p.waitForTimeout(2800); const f = () => p.evaluate(() => { const d = document.querySelector('#clawd canvas').getContext('2d').getImageData(0, 0, 192, 60).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 230 && d[i + 2] > 225) n++; return n; }); const a = await f(); await p.click('#clawd'); await p.waitForTimeout(400); const c = await f(); return c > a + 200 || { a, c }; });
  await chk(G2, 'Experiencia se abre con el iris', async () => { await ver(p, '#experiencia'); await p.waitForTimeout(1500); return p.evaluate(() => { const e = document.querySelector('#experiencia'); return getComputedStyle(e).visibility === 'visible' && +getComputedStyle(e).opacity === 1; }); });
  await chk(G2, 'La marquesina avanza', async () => { const f = () => p.evaluate(() => { scrollTo(0, 0); return new DOMMatrix(getComputedStyle(document.querySelector('.track')).transform).e; }); const a = await f(); await p.waitForTimeout(400); return a !== await f(); });
},
async () => { const G = 'Celular 390', p = await pagina({ w: 390, h: 844 });
  await chk(G, 'El menú abre, navega y se cierra', async () => { await p.tap('#menu-btn'); const a = await p.locator('#navbody').isVisible(); await p.tap('nav a[href="#habilidades"]'); await p.waitForTimeout(400); return a && es(await p.locator('#navbody').isVisible(), false); });
  await chk(G, 'Escape cierra el menú', async () => { await p.tap('#menu-btn'); await p.keyboard.press('Escape'); return es(await p.evaluate(() => document.querySelector('#navbody').classList.contains('open') + document.activeElement.id), 'falsemenu-btn'); });
  await chk(G, 'El botón de tema queda fuera del menú', async () => es(await p.locator('#theme-btn').isVisible(), true));
  for (const t of ['dark', 'light']) for (const l of ['es', 'en']) await chk(G, `Sin scroll horizontal (${t}, ${l})`, async () => { const q = await pagina({ w: 390, h: 844, theme: t, lang: l }); const s = await q.evaluate(() => { scrollTo(200, 0); return { x: scrollX, sw: document.body.scrollWidth }; }); await q.context().close(); return s.x === 0 || s; });
  await chk(G, 'Rocas funciona con el dedo', async () => { await ver(p, '#snap'); await p.tap('#snap'); return hasta(p, () => /Confianza/.test(document.querySelector('#rockres').textContent), null, 6000); });
},
async () => { const G = 'Enlaces y archivos', p = await pagina();
  await chk(G, 'Los enlaces internos existen', () => p.evaluate(() => { const m = [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => !document.querySelector(h)); return !m.length || m; }));
  await chk(G, 'Los dos CV se descargan', async () => { const h = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href$=".pdf"]')].map(a => a.href))]); const s = await Promise.all(h.map(async u => (await p.request.get(u)).status())); return h.length === 2 && s.every(x => x === 200) || { h, s }; });
  await chk(G, 'Todas las imágenes cargan', async () => { const h = await p.evaluate(() => [...document.images].map(i => i.src)); const s = await Promise.all(h.map(async u => [(await p.request.get(u)).status(), u])); const m = s.filter(x => x[0] !== 200); return !m.length || m; });
  await chk(G, 'Correo, WhatsApp, GitHub y LinkedIn están', () => p.evaluate(() => ['mailto:', 'wa.me', 'github.com/SinLeeke', 'linkedin.com/in'].every(s => document.querySelector(`#contacto a[href*="${s}"]`))));
  const q = await pagina({ sinGL: true });
  await chk(G, 'Sin WebGL el sitio sigue en pie', () => q.evaluate(() => window.__bh === null && !window.__neb.ok && document.querySelector('h1').offsetHeight > 0));
}
];
const t0 = Date.now(), cola = grupos.map((g, i) => [i, g]).filter(x => String(x[1]).includes(solo)); // de a 3: más pestañas con WebGL a la vez vuelven inestables los tiempos
await Promise.all([0, 1, 2].map(async () => { let x; while ((x = cola.shift())) { try { await x[1](); } catch (e) { res.push(['Grupo ' + x[0], 'se cortó', false, e.message.split('\n')[0]]); } } }));
await b.close(); srv?.cerrar();
const orden = [...new Set(res.map(r => r[0]))];
for (const g of orden) { console.log('\n' + g); for (const r of res.filter(r => r[0] === g)) console.log(`  ${r[2] ? 'OK  ' : 'FALLA'} ${r[1]}${r[3] ? '  -> ' + r[3] : ''}`); }
const mal = res.filter(r => !r[2]).length, errs = [...new Set(errores)];
console.log(`\n${res.length - mal} de ${res.length} puntos OK · errores en consola: ${errs.length} · ${Math.round((Date.now() - t0) / 1000)} s`);
errs.forEach(e => console.log('  consola: ' + e));
process.exit(mal || errs.length ? 1 : 0);
