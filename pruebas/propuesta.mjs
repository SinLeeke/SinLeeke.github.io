// Revisa una propuesta: node pruebas/propuesta.mjs <id>. Falla con errores de consola, scroll horizontal, pantalla vacía o tema/idioma/movimiento sin aplicar.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import { servir } from './servidor.mjs';
const id = process.argv[2], raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(raiz, 'propuestas', id), cap = path.join(dir, 'capturas');
const falla = [];
for (const f of ['index.html', 'propuesta.md']) if (!fs.existsSync(path.join(dir, f))) { console.log(`FALTA propuestas/${id}/${f}`); process.exit(1); }
const kb = fs.readdirSync(dir).filter(f => /\.(html|js|css)$/.test(f)).reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0) / 1024;
const tope = id === 'muro-cielo' ? 120 : 90; // el muro suma la gama de colores y a Clawd astronauta
if (kb > tope) falla.push(`pesa ${kb.toFixed(0)} KB de código, el tope es ${tope}`);
const externos = fs.readdirSync(dir).filter(f => /\.(html|js|css)$/.test(f)).flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').match(/(?:src|href)=["']https?:\/\/[^"']+|import[^;\n]*https?:\/\/[^"']+/g) || []).filter(u => !/fonts\.(googleapis|gstatic)\.com/.test(u));
if (externos.length) falla.push('recursos externos: ' + externos.join(', '));
const require = createRequire(pathToFileURL((process.env.PW || 'C:/Users/Juan/.agents/skills/diseno-pasadas/scripts') + '/'));
const { chromium } = require('playwright-core');
fs.mkdirSync(cap, { recursive: true });
const srv = await servir(raiz), b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const casos = [[1440, 900, 'dark', 'es', ''], [1440, 900, 'light', 'en', ''], [390, 844, 'dark', 'es', ''], [390, 844, 'light', 'es', ''], [390, 844, 'dark', 'en', 'reduce'], [1440, 900, 'dark', 'es', 'reduce']];
await Promise.all([0, 1, 2].map(async k => { for (let i = k; i < casos.length; i += 3) {
  const [w, h, t, l, m] = casos[i], n = `${w}-${t}-${l}${m ? '-quieto' : ''}`;
  const cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await cx.newPage();
  p.on('console', x => { if (x.type() === 'error') falla.push(`${n}: consola: ${x.text().slice(0, 160)}`); }); p.on('pageerror', e => falla.push(`${n}: ${e.message}`));
  await p.goto(`${srv.url}propuestas/${id}/index.html?theme=${t}&lang=${l}${m ? '&motion=reduce' : ''}`, { waitUntil: 'load' }); await p.waitForTimeout(m ? 1200 : 4500);
  const s = await p.evaluate(() => { scrollTo(300, 0); const x = scrollX; scrollTo(0, 0); return { x, ...document.documentElement.dataset }; });
  if (s.x) falla.push(`${n}: hay scroll horizontal (${s.x} px)`);
  if (s.theme !== t || s.lang !== l) falla.push(`${n}: no aplicó tema o idioma en <html>`);
  if (m && s.motion !== 'reduce') falla.push(`${n}: no aplicó data-motion="reduce"`);
  const img = await p.screenshot({ path: path.join(cap, n + '.png') });
  if (img.length < 9000) falla.push(`${n}: la pantalla sale casi vacía`);
  if (m) { const a = await p.screenshot(); await p.waitForTimeout(500); if (!a.equals(await p.screenshot())) falla.push(`${n}: se sigue moviendo con movimiento reducido`); }
  if (!m && w > 700 && t === 'dark') { await p.evaluate(() => postMessage({ theme: 'light', lang: 'en' }, '*')); await p.waitForTimeout(700); const d = await p.evaluate(() => ({ ...document.documentElement.dataset })); if (d.theme !== 'light' || d.lang !== 'en') falla.push('postMessage no cambia tema e idioma'); }
  // los muros tienen que enviar de verdad: escribir, mandar y ver una tarjeta más
  if (!m && id.startsWith('muro-')) { const q = '#lista .tarjeta, #muro-hiladas .ladrillo', antes = await p.locator(q).count(), abrir = p.locator('#btn-abrir-banco'); if (w < 700 && await abrir.count()) { await abrir.click(); await p.waitForTimeout(500); }
    await p.locator('#mensaje, #campo-mensaje').fill('hola', { timeout: 4000 }); await p.locator('form button[type=submit]').click({ timeout: 4000 }); await p.waitForTimeout(5000);
    const desp = await p.locator(q).count(), txt = await p.evaluate(() => document.body.innerText); if (desp !== antes + 1) falla.push(`${n}: enviar no agregó la tarjeta (${antes} -> ${desp})`); if (!/Juan (la apruebe|approves)/.test(txt)) falla.push(`${n}: no avisa que falta la aprobación`); }
  await cx.close();
} }));
await b.close(); srv.cerrar();
console.log(falla.length ? 'FALLA\n- ' + [...new Set(falla)].join('\n- ') : `OK ${id}: 6 casos, ${kb.toFixed(0)} KB de código. Capturas en propuestas/${id}/capturas/`);
process.exit(falla.length ? 1 : 0);
