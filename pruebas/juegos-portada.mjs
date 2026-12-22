// La sección Juegos de la portada: node pruebas/juegos-portada.mjs. Bucles, tema, idioma, movimiento reducido, récord, clic en el panel, teclado y volver desde el juego.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import { servir } from './servidor.mjs';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), cap = path.join(raiz, 'pruebas', 'capturas'); fs.mkdirSync(cap, { recursive: true });
const { chromium } = createRequire(pathToFileURL((process.env.PW || 'C:/Users/Juan/.agents/skills/diseno-pasadas/scripts') + '/'))('playwright-core');
const srv = await servir(raiz), b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), malo = [], ok = [];
const abre = async (n, w, h, prefs, dedo) => {
  const cx = await b.newContext({ viewport: { width: w, height: h }, locale: 'es-CL', isMobile: !!dedo, hasTouch: !!dedo }), p = await cx.newPage(); p.setDefaultTimeout(9000);
  p.on('console', m => m.type() === 'error' && malo.push(`${n}: consola: ${m.text().slice(0, 160)}`)); p.on('pageerror', e => malo.push(`${n}: ${e.message}`));
  await p.addInitScript(o => { if (!localStorage.getItem('jj-prefs')) localStorage.setItem('jj-prefs', JSON.stringify(o)); sessionStorage.setItem('jj-intro', '1'); }, prefs);
  await p.goto(srv.url, { waitUntil: 'load' }); return p;
};
const chk = (n, v, d = '') => v ? ok.push(n) : malo.push(`${n} ${d}`);
const baja = async p => { await p.evaluate(() => document.querySelector('#juegos').scrollIntoView({ behavior: 'instant' })); };
const videos = p => p.evaluate(() => [...document.querySelectorAll('.vista video')].map(v => ({ t: v.dataset.t, s: v.currentTime, anda: !v.paused, ve: +getComputedStyle(v).opacity })));
let medido; const listo = new Promise(o => { medido = o; setTimeout(o, 20000); });
await Promise.all([
  (async () => { // computador: bucles, tema y récord
    const p = await abre('pc', 1440, 900, { theme: 'dark', lang: 'es' }); await p.waitForTimeout(900); chk('No se baja ningún video antes de llegar', !(await videos(p)).length);
    await baja(p); await p.waitForFunction(() => document.querySelectorAll('.vista video.ya').length === 2).catch(() => {}); const a = await videos(p); await p.waitForTimeout(2000); const z = await videos(p);
    chk('Los dos bucles andan a velocidad normal', z.length === 2 && z.every((v, i) => v.anda && v.ve === 1 && v.s - a[i].s > 1.5 && v.s - a[i].s < 2.8), JSON.stringify([a, z]));
    medido();
    chk('Jugar se ve sin bajar más', await p.evaluate(() => document.querySelector('.j-pie .btn').getBoundingClientRect().bottom <= innerHeight)); await p.screenshot({ path: path.join(cap, 'juegos-pc.png') });
    await p.click('#theme-btn'); await p.waitForFunction(() => document.documentElement.dataset.theme === 'light' && !document.documentElement.dataset.vt); await p.waitForTimeout(900); const c = await videos(p);
    chk('Al cambiar de tema cambian los bucles', c.filter(v => v.t === 'light' && v.anda && v.ve === 1).length === 2 && c.filter(v => v.t === 'dark').every(v => !v.anda && v.ve === 0), JSON.stringify(c)); await p.screenshot({ path: path.join(cap, 'juegos-pc-claro.png') });
    chk('Sin récord no se muestra nada', await p.locator('[data-record]:visible').count() === 0);
    const r = await p.locator('.vista').first().boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + 60); await p.waitForURL(/ultima-vuelta/); await p.waitForFunction(() => window.Juego);
    chk('El juego abre con el tema y el idioma del sitio', await p.evaluate(() => document.documentElement.dataset.theme + document.documentElement.lang) === 'lightes');
    await p.locator('#tablero').focus(); for (const k of ['ArrowUp', 'ArrowRight', ' ']) await p.keyboard.press(k); await p.waitForFunction(() => Juego.estado().record > 0, null, { timeout: 30000 }); const rec = await p.evaluate(() => Juego.estado().record);
    await p.click('.barra .sitio'); await p.waitForURL(u => !/juegos/.test(u.pathname)); await baja(p); await p.waitForTimeout(500); const t = await p.locator('[data-record="jj-juego-vuelta"]').textContent();
    chk('Al volver, la portada muestra el récord', t === `Tu récord: ${rec.toFixed(1).replace('.', ',')} vueltas`, `"${t}" ${rec}`);
    await p.click('#lang-btn'); await p.waitForTimeout(500); chk('El récord y los botones pasan a inglés', /^Your best: [\d.]+ laps$/.test(await p.locator('[data-record="jj-juego-vuelta"]').textContent()) && await p.locator('.j-pie .btn').first().getAttribute('aria-label') === 'Play One more lap');
    await p.locator('.j-pie .btn').nth(1).focus(); await p.keyboard.press('Enter'); await p.waitForURL(/cuota-al-limite/); await p.waitForFunction(() => window.Juego); chk('Con teclado se entra, y el juego abre en inglés', await p.title() === 'Quota at the limit · Juan José Gómez' && await p.locator('.barra .otro').textContent() === 'One more lap', await p.title());
  })(),
  (async () => { // celular: el botón de la portada lleva a la sección y el panel abre el juego
    const p = await abre('celular', 390, 794, { theme: 'dark', lang: 'es' }, 1); await p.waitForTimeout(2600); await p.locator('.cta a[href="#juegos"]').tap(); await p.waitForTimeout(1500);
    chk('En celular, "Jugar un minijuego" lleva a la sección', await p.evaluate(() => { const y = document.querySelector('#juegos h2').getBoundingClientRect().top; return y > 60 && y < 260; }));
    await p.waitForFunction(() => document.querySelector('.vista video.ya')).catch(() => {}); chk('En celular solo corre el bucle que se ve', (await videos(p)).filter(v => v.anda).length === 1, JSON.stringify(await videos(p)));
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(500); chk('Al salir de la vista se pausa', (await videos(p)).every(v => !v.anda)); await baja(p); await p.waitForTimeout(400);
    await p.locator('.j-pie .btn').first().tap(); await p.waitForURL(/ultima-vuelta/); await p.waitForFunction(() => window.Juego); await p.screenshot({ path: path.join(cap, 'juegos-cel-dentro.png') });
    chk('En el celular el juego cabe sin moverse', await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth));
  })(),
  (async () => { // movimiento reducido
    const p = await abre('quieto', 1280, 800, { theme: 'light', lang: 'en', motion: 'reduce' }); await baja(p); await p.waitForTimeout(1500);
    chk('Con movimiento reducido quedan las imágenes', !(await videos(p)).length && await p.evaluate(() => [...document.querySelectorAll('[data-vista] .v-light')].every(i => i.complete && i.naturalWidth && getComputedStyle(i).opacity === '1')));
    await p.goto(srv.url + 'juegos/cuota-al-limite/'); await p.waitForFunction(() => window.Juego); chk('El juego hereda el movimiento reducido', await p.evaluate(() => document.documentElement.dataset.motion) === 'reduce');
    // celulares bajos: todo lo que se lee y se toca queda dentro de la pantalla. Va al final para no quitarle la tarjeta de video a la medición de los bucles
    await listo;
    for (const [w, h] of [[360, 600], [390, 664], [320, 568]]) for (const j of ['cuota-al-limite', 'ultima-vuelta']) {
      const cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), q = await cx.newPage(); await q.goto(`${srv.url}juegos/${j}/?lang=es`); await q.waitForFunction(() => window.Juego); await q.waitForTimeout(400);
      const f = await q.evaluate(() => [...document.querySelectorAll('.barra a,h1,#frase,.nombre,.estado,#record:not([hidden])')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < 0); }).map(e => e.textContent.trim().slice(0, 24))); chk(`${j} cabe en ${w}x${h}`, !f.length, f.join(', ')); await cx.close();
    }
  })(),
].map((f, i) => f.catch(e => malo.push(`grupo ${i + 1} se cortó: ${e.message.split('\n')[0]}`))));
await b.close(); srv.cerrar(); console.log(ok.map(n => '  OK   ' + n).join('\n')); console.log(malo.length ? 'FALLA\n- ' + malo.join('\n- ') : `${ok.length} de ${ok.length} puntos OK`); process.exit(malo.length ? 1 : 0);
