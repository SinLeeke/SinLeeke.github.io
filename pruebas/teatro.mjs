// La sala en 3D: las 447 vistas (ninguna dentro de un objeto, en negro ni tapada), el viaje entre butacas, las manos, los topes,
// sin WebGL2, contexto perdido y la memoria que se suelta. Uso: PW=<carpeta con playwright-core> [FOTOS=<carpeta>] node pruebas/teatro.mjs
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path'; import { servir, chrome } from './servidor.mjs';
import { BUTACAS } from '../sitio/datos/divine.js';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core'), F = process.env.FOTOS; if (F) fs.mkdirSync(F, { recursive: true });
const raiz = new URL('../assets/teatro/', import.meta.url), inicio = Date.now();
let mal = 0; const ok = (q, v, d = '') => { if (!v) mal++; console.log(v ? `bien ${q}` : `MAL  ${q} ${d}`); };

/* ---------- la geometría, leída como la lee el visor: todos los triángulos en una rejilla ---------- */
const sala = JSON.parse(fs.readFileSync(new URL('sala.json', raiz))), bin = fs.readFileSync(new URL(sala.bin, raiz)), CELDA = 1, rejilla = new Map(), tris = [];
const F32 = o => bin.readFloatLE(o);
function mete(a, b, c, butaca) {
  const n = tris.push({ a, b, c, butaca }) - 1, de = [0, 1, 2].map(k => Math.floor(Math.min(a[k], b[k], c[k]) / CELDA)), a_ = [0, 1, 2].map(k => Math.floor(Math.max(a[k], b[k], c[k]) / CELDA));
  for (let x = de[0]; x <= a_[0]; x++) for (let y = de[1]; y <= a_[1]; y++) for (let z = de[2]; z <= a_[2]; z++) { const k = `${x},${y},${z}`; let l = rejilla.get(k); if (!l) rejilla.set(k, l = []); l.push(n); }
}
const inst = Array.isArray(sala.instancias) ? sala.instancias : [sala.instancias];
for (const [clave, m] of Object.entries(sala.mallas)) {
  const v = i => { const o = m.vOffset + i * 24; return [F32(o), F32(o + 4), F32(o + 8)]; }, ind = i => m.iStride === 2 ? bin.readUInt16LE(m.iOffset + i * 2) : bin.readUInt32LE(m.iOffset + i * 4);
  const g = inst.find(g => (g.malla ?? 'butaca') === clave);
  const pone = (mueve, butaca) => { for (let i = 0; i < m.iCount; i += 3) mete(mueve(v(ind(i))), mueve(v(ind(i + 1))), mueve(v(ind(i + 2))), butaca); };
  if (!g) { pone(p => p, -1); continue; }
  for (let n = 0; n < g.count; n++) { const o = g.offset + n * g.stride, t = [F32(o), F32(o + 4), F32(o + 8)], giro = F32(o + 20), c = Math.cos(giro), s = Math.sin(giro); pone(p => [c * p[0] - s * p[1] + t[0], s * p[0] + c * p[1] + t[1], p[2] + t[2]], n); }
}
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function cercanos(de, hasta, margen) {
  const r = new Set(), a = [0, 1, 2].map(k => Math.floor((Math.min(de[k], hasta[k]) - margen) / CELDA)), b = [0, 1, 2].map(k => Math.floor((Math.max(de[k], hasta[k]) + margen) / CELDA));
  for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) for (const n of rejilla.get(`${x},${y},${z}`) ?? []) r.add(n);
  return r;
}
/* distancia de un punto a un triángulo (Ericson) */
function distancia(p, { a, b, c }) {
  const ab = resta(b, a), ac = resta(c, a), ap = resta(p, a), d1 = punto(ab, ap), d2 = punto(ac, ap), L = q => Math.hypot(...resta(p, q)), en = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  if (d1 <= 0 && d2 <= 0) return L(a); const bp = resta(p, b), d3 = punto(ab, bp), d4 = punto(ac, bp); if (d3 >= 0 && d4 <= d3) return L(b);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return L(en(a, ab, d1 / (d1 - d3))); const cp = resta(p, c), d5 = punto(ab, cp), d6 = punto(ac, cp); if (d6 >= 0 && d5 <= d6) return L(c);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return L(en(a, ac, d2 / (d2 - d6))); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return L(en(b, resta(c, b), (d4 - d3) / (d4 - d3 + d5 - d6)));
  const k = 1 / (va + vb + vc); return L([0, 1, 2].map(i => a[i] + ab[i] * vb * k + ac[i] * vc * k));
}
function cruza(o, hasta, { a, b, c }) { // ¿el segmento atraviesa el triángulo?
  const d = resta(hasta, o), e1 = resta(b, a), e2 = resta(c, a), h = cruz(d, e2), det = punto(e1, h); if (Math.abs(det) < 1e-9) return false;
  const s = resta(o, a), u = punto(s, h) / det; if (u < 0 || u > 1) return false; const q = cruz(s, e1), v = punto(d, q) / det; if (v < 0 || u + v > 1) return false; const t = punto(e2, q) / det; return t > 0 && t < 1;
}

/* ---------- en el navegador ---------- */
const srv = await servir(), b = await chromium.launch(chrome(...(process.env.TARJETA ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']))), errores = [];
const escucha = (p, donde) => { p.on('pageerror', e => errores.push(`${donde}: ${e.message}`)); p.on('console', m => /error|warning/.test(m.type()) && !/GPU stall due to ReadPixels/.test(m.text()) && errores.push(`${donde}: ${m.text()}`)); }; // ese aviso lo da el navegador sin tarjeta de video, con cualquier lienzo WebGL
const p = await b.newPage({ viewport: { width: 192, height: 108 } }); escucha(p, 'prueba');
await p.goto(srv.url + 'pruebas/teatro/index.html?solo', { waitUntil: 'load' }); await p.waitForFunction(() => window.visor, null, { timeout: 90000 });

const vistas = await p.evaluate(n => { const v = window.visor, l = document.querySelector('#vista'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 48; c.height = 27; const r = [];
  for (let i = 0; i < n; i++) { v.sienta(i, { directo: true }); v.pinta(); g.drawImage(l, 0, 0, 48, 27); const d = g.getImageData(0, 0, 48, 27).data; let suma = 0, vivos = 0; for (let j = 0; j < d.length; j += 4) { const y = .299 * d[j] + .587 * d[j + 1] + .114 * d[j + 2]; suma += y; if (y > 12) vivos++; } r.push({ ojo: v.ojo(i), luz: suma / (d.length / 4), vivos: vivos / (d.length / 4), ...v.estado() }); }
  return r; }, BUTACAS.length);
const nombre = i => `${i} ${BUTACAS[i].zona} ${BUTACAS[i].fila}${BUTACAS[i].num}`;
ok(`las ${vistas.length} vistas se dibujan`, vistas.length === 447);
const negras = vistas.map((v, i) => [v, i]).filter(([v]) => v.luz < 6 || v.vivos < .12).map(([, i]) => nombre(i)); ok('ninguna en negro', !negras.length, `${negras.length}: ${negras.slice(0, 8).join(', ')}`);
const dentro = vistas.map((v, i) => [Math.min(9, ...[...cercanos(v.pos, v.pos, .2)].map(n => distancia(v.pos, tris[n]))), i]).filter(([d]) => d < .09).map(([d, i]) => `${nombre(i)} (${d.toFixed(2)} m)`); ok('ninguna dentro de un objeto ni pegada a él', !dentro.length, `${dentro.length}: ${dentro.slice(0, 8).join(', ')}`);
const tapa = (v, metas) => metas.every(m => [...cercanos(v.pos, m, 0)].some(n => cruza(v.pos, m, tris[n])));
const tablas = [[0, 2.2, .05], [-4, 3, .05], [4, 3, .05], [0, 4.5, .05], [0, 1.2, .05]], actores = [[0, 2.5, 1.7], [-3, 3, 1.7], [3, 3, 1.7], [0, 6, 3], [-4.5, 5, 1.2], [4.5, 5, 1.2]];
const sinPiso = vistas.filter(v => tapa(v, tablas)).length, ciegas = vistas.map((v, i) => [tapa(v, tablas) && tapa(v, actores), i]).filter(([t]) => t).map(([, i]) => nombre(i));
ok('desde todas se ve el escenario', !ciegas.length, `${ciegas.length}: ${ciegas.slice(0, 8).join(', ')}`); console.log(`      (en ${sinPiso} butacas no se ve el piso del escenario, solo a la altura de una persona)`);

/* el viaje entre butacas: no atraviesa nada. Se prueban 120 pares repartidos por toda la sala */
const pares = Array.from({ length: 120 }, (_, k) => k < 40 ? [k * 11 % 447, k * 11 % 447 + 1] : [k * 37 % 447, (k * 101 + 53) % 447]).filter(([a, z]) => a !== z && z < 447);
const caminos = await p.evaluate(ps => ps.map(([a, z]) => window.visor.camino(a, z)), pares);
const choques = pares.filter((par, k) => caminos[k].slice(1).some((q, j) => [...cercanos(caminos[k][j], q, 0)].some(n => !par.includes(tris[n].butaca) && cruza(caminos[k][j], q, tris[n])))).map(([a, z]) => `${nombre(a)} → ${nombre(z)}`);
ok(`el viaje entre butacas no atraviesa nada (${pares.length} pares)`, !choques.length, `${choques.length}: ${choques.slice(0, 6).join(', ')}`);

/* las manos */
await p.setViewportSize({ width: 240, height: 136 });
const e = () => p.evaluate(() => window.visor.estado()), quieta = () => p.waitForFunction(() => !window.visor.estado().moviendo, null, { timeout: 20000 });
await p.evaluate(() => window.visor.sienta(150, { directo: true })); await quieta(); const e0 = await e();
await p.mouse.move(120, 68); await p.mouse.down(); await p.mouse.move(170, 78, { steps: 5 }); const e1 = await e(); await p.waitForTimeout(150); await p.mouse.up(); await quieta();
ok('arrastrar mueve la cámara', Math.abs(e1.yaw - e0.yaw) > .1 && Math.abs(e1.pitch - e0.pitch) > .01, `${e0.yaw.toFixed(2)} → ${e1.yaw.toFixed(2)}`);
await p.focus('#vista'); for (const [tecla, campo, signo] of [['ArrowRight', 'yaw', 1], ['ArrowLeft', 'yaw', -1], ['ArrowUp', 'pitch', 1], ['ArrowDown', 'pitch', -1]]) { const a = await e(); await p.keyboard.down(tecla); await p.waitForTimeout(250); await p.keyboard.up(tecla); await quieta(); const z = await e(); ok(`${tecla} mueve la cámara`, (z[campo] - a[campo]) * signo > .03, `${a[campo].toFixed(2)} → ${z[campo].toFixed(2)}`); }
const R = 180 / Math.PI;
for (const dy of [1, -1]) { for (let i = 0; i < 4; i++) { await p.mouse.move(120, dy > 0 ? 4 : 132); await p.mouse.down(); await p.mouse.move(120, dy > 0 ? 132 : 4, { steps: 2 }); await p.waitForTimeout(120); await p.mouse.up(); } await quieta(); const z = await e(); ok(`tope ${dy > 0 ? 'arriba' : 'abajo'}`, Math.abs(Math.abs(z.pitch * R) - 72) < .5, `${(z.pitch * R).toFixed(1)}°`); }
for (let i = 0; i < 20; i++) await p.keyboard.press('+'); await quieta(); ok('acerca hasta 25°', Math.abs((await e()).fov - 25) < .1, (await e()).fov);
for (let i = 0; i < 20; i++) await p.keyboard.press('-'); await quieta(); ok('y vuelve hasta 50°', Math.abs((await e()).fov - 50) < .1, (await e()).fov);
await p.evaluate(() => window.visor.sienta(400)); await p.waitForTimeout(120); const via = (await e()).viaja; await p.evaluate(() => window.visor.sienta(20)); const via2 = await e(); await quieta(); const fin = await e(), o = await p.evaluate(() => window.visor.ojo(20));
ok('el viaje se puede interrumpir', via && via2.viaja && Math.hypot(...resta(fin.pos, o)) < .01);
ok('quieta, no dibuja', !(await e()).moviendo);
const info = await p.evaluate(() => window.visor.info()); console.log('     ', JSON.stringify(info));
if (F) { await p.setViewportSize({ width: 320, height: 180 }); for (let i = 0; i < 447; i += 7) { await p.evaluate(i => { window.visor.sienta(i, { directo: true }); window.visor.pinta(); }, i); await p.screenshot({ path: path.join(F, `${String(i).padStart(3, '0')}.png`) }); } }
await p.close();

/* dentro del sitio */
async function sitio(nombre, { sinWebGL = false, ...op } = {}, f) {
  const cx = await b.newContext({ locale: 'es-CL', viewport: { width: 640, height: 480 }, ...op }); if (sinWebGL) await cx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return t === 'webgl2' ? null : g.call(this, t, ...r); }; });
  const q = await cx.newPage(), pedidos = []; escucha(q, nombre); q.on('request', r => /assets\/teatro|teatro\/visor/.test(r.url()) && pedidos.push(r.url()));
  await q.goto(srv.url + '#abrir-divine', { waitUntil: 'load' }); await q.waitForTimeout(800);
  try { await f(q, pedidos); } catch (x) { ok(nombre, false, x.message.split('\n')[0]); } await cx.close();
}
const llega = q => q.waitForFunction(() => +document.querySelector('.dv-sala')?.style.opacity >= .999, null, { timeout: 60000 });
await sitio('sitio', {}, async (q, pedidos) => {
  ok('nada se baja antes de pedir la vista', !pedidos.length, pedidos.join(' '));
  await q.click('[data-dv=ver]'); await llega(q); ok('"Ver desde aquí" abre la sala', true);
  await q.click('[data-dv=despues]'); await q.click('[data-dv=plano]'); await q.waitForFunction(() => document.querySelector('.dv-sala').style.visibility === 'hidden', null, { timeout: 30000 }); ok('vuelve al plano', true);
  const antes = pedidos.length; await q.click('[data-dv=ver]'); await llega(q); ok('no se baja dos veces', pedidos.length === antes, `${antes} → ${pedidos.length}`);
  await q.evaluate(() => { window.__perder = document.querySelector('.dv-sala').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__perder.loseContext(); });
  await q.waitForFunction(() => +document.querySelector('.dv-sala').style.opacity === 0, null, { timeout: 20000 }); ok('sin contexto queda la sala dibujada', true);
  await q.evaluate(() => window.__perder.restoreContext()); await llega(q); ok('el contexto se recupera', true);
  await q.keyboard.press('Escape'); await q.waitForFunction(() => document.querySelector('#proyecto').hidden, null, { timeout: 30000 }); ok('al salir se suelta la sala', await q.locator('.dv-sala').count() === 0);
});
await sitio('sin WebGL2', { sinWebGL: true }, async q => {
  await q.click('[data-dv=ver]'); await q.waitForTimeout(2500); ok('sin WebGL2 queda la sala dibujada', await q.locator('.dv-sala').count() === 0 && await q.locator('[data-dv=plano]').isVisible());
});
await sitio('movimiento reducido', { reducedMotion: 'reduce' }, async q => {
  await q.click('[data-dv=ver]'); await llega(q); await q.click('[data-dv=despues]'); await q.waitForTimeout(400); ok('con movimiento reducido el cambio es directo', await q.evaluate(async () => !(await import('/sitio/teatro/vista.js')).visor().estado().viaja));
});
ok('sin errores de consola', !errores.length, [...new Set(errores)].join(' | ').slice(0, 600));
console.log(mal ? `${mal} fallas` : 'todo bien', `(${Math.round((Date.now() - inicio) / 1000)} s)`); await b.close(); srv.cerrar(); process.exit(mal ? 1 : 0);
