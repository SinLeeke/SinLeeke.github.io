// Capturas del visor. Uso: PW=<carpeta> node pruebas/teatro/fotos.mjs <salida> [i[:yaw:pitch:fov] ...]  (ángulos en grados, relativos a la vista inicial)
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path'; import { servir, chrome } from '../servidor.mjs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core');
const [salida, ...lista] = process.argv.slice(2), [W, H] = (process.env.TAM || '1920x1080').split('x').map(Number);
fs.mkdirSync(salida, { recursive: true });
const srv = await servir(), b = await chromium.launch(chrome('--use-angle=swiftshader', '--enable-unsafe-swiftshader')), p = await b.newPage({ viewport: { width: W, height: H } });
p.on('console', m => /error|warn/.test(m.type()) && !/GPU stall/.test(m.text()) && console.log(m.type(), m.text())); p.on('pageerror', e => console.log('ERROR', e.message));
if (process.env.VISOR) await p.route('**/sitio/teatro/visor.json', r => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(process.env.VISOR, 'utf8') }));
await p.goto(srv.url + 'pruebas/teatro/index.html?solo', { waitUntil: 'load' });
await p.waitForFunction(() => window.visor, null, { timeout: 90000 });
for (const q of lista.length ? lista : ['0', '21', '130', '372', '192', '329']) {
  const [i, y = 0, pi = 0, fov] = q.split(':').map(Number), t0 = Date.now();
  await p.evaluate(([i, y, pi, fov]) => { const v = window.visor, R = Math.PI / 180; v.sienta(i, { directo: true }); const e = v.estado(); v.pon({ yaw: e.yaw + y * R, pitch: e.pitch + pi * R, fov: fov || e.fov }); v.pinta(); }, [i, y, pi, fov]);
  const n = q.replaceAll(':', '_'); await p.screenshot({ path: path.join(salida, `${n}.png`) }); console.log(n, `${Date.now() - t0} ms`);
}
console.log(await p.evaluate(() => window.visor.info()));
await b.close(); srv.cerrar();
