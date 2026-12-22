// Juega de verdad: node pruebas/juego.mjs <ultima-vuelta|cuota-al-limite>. Tres partidas a la vez (mouse, dedo y teclado) y revisa puntos, récord, fluidez y repetir.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import { servir } from './servidor.mjs';
const id = process.argv[2], raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), cap = path.join(raiz, 'pruebas', 'capturas', id);
const { chromium } = createRequire(pathToFileURL((process.env.PW || 'C:/Users/Juan/.agents/skills/diseno-pasadas/scripts') + '/'))('playwright-core');
fs.mkdirSync(cap, { recursive: true });
const falla = [], notas = [], srv = await servir(raiz), b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const TOPE = 60000;

/* cada juego sabe jugarse con tres entradas; `e` lee window.Juego.estado() */
const JUEGOS = {
  'ultima-vuelta': {
    // tira hacia atrás y suelta; en vuelo gasta su único impulso
    async partida(p, modo, cdp, e) {
      const s = await e(), { x, y } = s.estrella || {};
      if (!(x > 0 && y > 0)) throw new Error('estado().estrella debe dar el centro de la estrella en px de la ventana');
      const fin = [x - 70, y + 46];
      if (modo === 'teclado') { for (const k of ['ArrowUp', 'ArrowUp', 'ArrowRight']) await p.keyboard.press(k); await p.screenshot({ path: path.join(cap, `partida-${modo}-1-apunta.png`) }); await p.keyboard.press(' '); }
      else if (modo === 'dedo') { const t = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] }); await t('touchStart', [x, y]); for (let i = 1; i <= 8; i++) await t('touchMove', [x + (fin[0] - x) * i / 8, y + (fin[1] - y) * i / 8]); await p.screenshot({ path: path.join(cap, `partida-${modo}-1-apunta.png`) }); await t('touchEnd'); }
      else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(...fin, { steps: 8 }); await p.screenshot({ path: path.join(cap, `partida-${modo}-1-apunta.png`) }); await p.mouse.up(); }
      await p.waitForTimeout(1300); if ((await e()).fase === 'jugando') { if (modo === 'teclado') await p.keyboard.press(' '); else if (modo === 'dedo') await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); }
    },
  },
  'cuota-al-limite': {
    // reparte según el peso: chico al 1, mediano al 2, grande al 3
    async partida(p, modo, cdp, e) {
      const manda = async n => { if (modo === 'teclado') return p.keyboard.press(String(n)); const c = p.locator(`[data-agente="${n}"]`); return modo === 'dedo' ? c.tap({ timeout: 2000 }) : c.click({ timeout: 2000 }); };
      await p.screenshot({ path: path.join(cap, `partida-${modo}-1-inicio.png`) }); await manda(1); const t0 = Date.now(); let foto = 0;
      while (Date.now() - t0 < TOPE) { const s = await e(); if (s.fase === 'fin') break; if (s.tarea) await manda(s.tarea.peso); if (!foto && Date.now() - t0 > 12000) { foto = 1; await p.screenshot({ path: path.join(cap, `partida-${modo}-2-en-juego.png`) }); } await p.waitForTimeout(140); }
    },
  },
};
const J = JUEGOS[id]; if (!J) { console.log('No sé jugar ' + id); process.exit(1); }

await Promise.all([['mouse', 1100, 860, 'dark', 'es'], ['dedo', 390, 780, 'light', 'es'], ['teclado', 1100, 860, 'light', 'en']].map(async ([modo, w, h, t, l]) => {
  const mal = x => falla.push(`${modo}: ${x}`), cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: modo === 'dedo', hasTouch: modo === 'dedo' }), p = await cx.newPage(), cdp = await cx.newCDPSession(p);
  try {
    p.setDefaultTimeout(8000); p.on('console', x => x.type() === 'error' && mal('consola: ' + x.text().slice(0, 160))); p.on('pageerror', x => mal(x.message));
    const url = `${srv.url}juegos/${id}/index.html?theme=${t}&lang=${l}&semilla=7`, e = () => p.evaluate(() => Juego.estado());
    await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(900);
    const alto = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight); if (alto > 4) mal(`el juego no cabe: sobran ${alto} px de alto`);
    if ((await e()).fase !== 'inicio') mal('al abrir debe estar en fase "inicio"');
    if (modo === 'dedo') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); // un celular modesto
    await p.evaluate(() => { const d = window.__d = []; let u = performance.now(); (function f(n) { d.push(n - u); u = n; requestAnimationFrame(f); })(u); });
    const t0 = Date.now(); await J.partida(p, modo, cdp, e); await p.waitForTimeout(700); await p.screenshot({ path: path.join(cap, `partida-${modo}-3-vuelo.png`) });
    // el estado se lee en el mismo cuadro en que termina: el final puede durar medio segundo
    const s = await p.waitForFunction(() => { const x = Juego.estado(); return x.fase === 'fin' && x; }, null, { timeout: TOPE, polling: 'raf' }).then(h => h.jsonValue()).catch(() => null); if (!s) return mal('la partida no termina en 60 s');
    const d = (await p.evaluate(() => __d)).slice(5).sort((a, b) => a - b), dur = (Date.now() - t0) / 1000;
    if (!(s.puntos > 0)) mal(`terminó con puntos = ${s.puntos}`); if (!(s.record >= s.puntos)) mal(`el récord (${s.record}) quedó bajo los puntos (${s.puntos})`);
    const p95 = d[Math.floor(d.length * .95)]; if (p95 > (modo === 'dedo' ? 34 : 18)) mal(`se traba: p95 ${p95.toFixed(1)} ms por cuadro`);
    await p.waitForTimeout(700); await p.screenshot({ path: path.join(cap, `partida-${modo}-4-fin.png`) });
    if (await p.evaluate(() => scrollX || scrollY)) mal('jugar desplazó la página');
    const anuncio = await p.evaluate(() => [...document.querySelectorAll('[aria-live]')].map(n => n.textContent.trim()).join(' ')); if (!/\d/.test(anuncio)) mal('el resultado no se anuncia en un aria-live');
    notas.push(`${modo.padEnd(8)} ${dur.toFixed(0)} s, ${s.puntos} puntos, p95 ${p95.toFixed(1)} ms, peor ${d.at(-1).toFixed(0)} ms. "${anuncio.slice(0, 110)}"`);
    // repetir con una sola acción
    const otra = p.locator('#otra'); if (await otra.count() && await otra.isVisible()) { if (modo === 'teclado') { if (await p.evaluate(() => document.activeElement?.id) !== 'otra') mal('al terminar, el foco debe quedar en #otra'); await p.keyboard.press('Enter'); } else if (modo === 'dedo') await otra.tap(); else await otra.click(); }
    await p.waitForFunction(() => Juego.estado().fase !== 'fin', null, { timeout: 1500 }).catch(() => mal('no se puede repetir al tiro'));
    await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(500); const r = (await e()).record; if (r !== s.record) mal(`al recargar se perdió el récord (${s.record} -> ${r})`);
  } catch (x) { mal('se cortó: ' + x.message.split('\n')[0].slice(0, 200)); } finally { await cx.close(); }
}));
await b.close(); srv.cerrar(); console.log(notas.sort().join('\n')); console.log(falla.length ? 'FALLA\n- ' + [...new Set(falla)].join('\n- ') : `OK ${id}: partidas completas con mouse, dedo y teclado`); process.exit(falla.length ? 1 : 0);
