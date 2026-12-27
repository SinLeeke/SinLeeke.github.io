// La vista dentro del sitio, en varios tamaños y en claro y oscuro. Uso: PW=<carpeta> node pruebas/teatro/sitio-fotos.mjs <salida>
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path'; import { servir, chrome } from '../servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), F = process.argv[2]; fs.mkdirSync(F, { recursive: true });
const srv = await servir(), b = await chromium.launch(chrome('--use-angle=swiftshader', '--enable-unsafe-swiftshader'));
for (const [w, h, cel] of [[375, 812, true], [768, 1024, true], [1024, 768, false], [1440, 900, false]]) for (const tema of ['light', 'dark']) {
  const cx = await b.newContext({ locale: 'es-CL', viewport: { width: w, height: h }, ...(cel ? { isMobile: true, hasTouch: true } : {}) });
  await cx.addInitScript(t => localStorage.setItem('jj-prefs', JSON.stringify({ theme: t, size: 1 })), tema);
  const p = await cx.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => /error|warning/.test(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && err.push(m.text()));
  await p.goto(srv.url + '#abrir-divine', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  await p.click('[data-dv=ver]');
  await p.waitForSelector('.dv-sala', { timeout: 20000 }); await p.waitForFunction(() => +document.querySelector('.dv-sala')?.style.opacity >= .999, null, { timeout: 60000 }).catch(() => err.push('no llegó la sala'));
  await p.waitForTimeout(900); await p.screenshot({ path: path.join(F, `${w}-${tema}.png`) });
  console.log(w, tema, err.join(' | ') || 'bien'); await cx.close();
}
await b.close(); srv.cerrar();
