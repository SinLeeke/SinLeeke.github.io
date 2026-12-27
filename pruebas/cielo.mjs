// El muro de punta a punta, con el servidor de verdad corriendo en este computador: node pruebas/cielo.mjs
// Una visita firma, otra no la ve, Juan la aprueba desde el celular y recién ahí aparece. Usa las llaves de prueba públicas de Turnstile y una base temporal.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import { spawn, spawnSync, execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { servir } from './servidor.mjs';
import '../cielo/tarjeta.js';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), nube = path.join(raiz, 'nube'), cap = path.join(raiz, 'pruebas', 'capturas'), PUERTO = 8799, API = `http://localhost:${PUERTO}`, CLAVE = 'clave-solo-de-prueba'; fs.mkdirSync(cap, { recursive: true });
const { chromium } = createRequire(pathToFileURL((process.env.PW || 'C:/Users/Juan/.agents/skills/diseno-pasadas/scripts') + '/'))('playwright-core');
const malo = [], ok = [], chk = (n, v, d = '') => v ? ok.push(n) : malo.push(`${n} ${d}`), foto = (p, n) => p.screenshot({ path: path.join(cap, `cielo-${n}.png`) });

/* ---------- la validación, sola ---------- */
const V = d => { try { return Tarjeta.validar(d); } catch (e) { return e.code; } }, tr = (...n) => ({ trazos: [n] });
chk('Vacía no pasa', V({ mensaje: ' \n ' }) === 'VACIA' && V(null) === 'VACIA' && V({ dibujo: { trazos: 'x' } }) === 'VACIA');
chk('El texto se limpia y se corta', V({ mensaje: 'a\u202Eb\n\u200Bc ' + 'x'.repeat(200) }).mensaje === 'ab c ' + 'x'.repeat(85) && V({ mensaje: '👨‍👩‍👧' }).mensaje === '👨‍👩‍👧');
chk('Un dibujo inválido se descarta', V({ dibujo: tr(99, 6, 1, 1) }) === 'VACIA' && V({ dibujo: tr(1, 900, 1, 1) }) === 'VACIA' && V({ dibujo: tr(1, 6, 1.5, 1) }) === 'VACIA');
chk('Un punto fuera de la hoja vuelve al borde', JSON.stringify(V({ dibujo: tr(1, 6, 250, 10, 9999, 0) }).dibujo.trazos) === '[[1,6,250,10,6,0]]');
chk('Un dibujo enorme no pasa', V({ dibujo: { trazos: Array.from({ length: 200 }, (_, i) => [1, 6, ...Array.from({ length: 40 }, (_, k) => (i + k) % 7 + 1)]) } }) === 'GRANDE');

/* ---------- direcciones permitidas: el Worker solo, con el freno de robots y la base de mentira ---------- */
{
  const fuente = fs.readFileSync(path.join(nube, 'src', 'index.js'), 'utf8').replace(/^import .*$/gm, ''), { default: W } = await import('data:text/javascript,' + encodeURIComponent("const PAGINA = '';\n" + fuente));
  const env = { SITIO: 'https://uno.cl', OTROS: 'https://dos.cl https://tres.dev', ROBOT_SECRETA: 'x', CIELO: { prepare: () => ({ first: async () => ({ n: 0 }), bind: () => ({ run: async () => ({}) }) }) } };
  const red = globalThis.fetch; let dice = ''; globalThis.fetch = async () => Response.json({ success: true, hostname: dice }); // lo que respondería Turnstile: dónde se sacó el token
  const firma = async (origin, hostname, e = env) => { dice = hostname; const r = await W.fetch(new Request('https://cielo.local/tarjetas', { method: 'POST', headers: { origin }, body: JSON.stringify({ mensaje: 'hola', token: 't' }) }), e); return [r.status, r.headers.get('access-control-allow-origin'), r.headers.get('vary'), (await r.json()).error || ''].join(); };
  try {
    let r = await firma('https://dos.cl', 'dos.cl'); chk('Acepta una dirección de OTROS y le responde a ella', r === '201,https://dos.cl,Origin,', r);
    r = await firma('https://uno.cl', 'uno.cl'); chk('El sitio sigue entrando', r === '201,https://uno.cl,Origin,', r);
    r = await firma('https://otro.cl', 'otro.cl'); chk('Una dirección desconocida no entra', r === '403,https://uno.cl,Origin,ORIGEN', r);
    r = await firma('https://dos.cl', 'uno.cl'); chk('Un token sacado en otra dirección no sirve, aunque esté permitida', r === '403,https://dos.cl,Origin,ROBOT', r);
    r = await firma('https://dos.cl', 'dos.cl', { ...env, OTROS: undefined }); chk('Sin OTROS, solo entra el sitio', r === '403,https://uno.cl,Origin,ORIGEN', r);
  } finally { globalThis.fetch = red; }
}

/* ---------- servidor y base temporales ---------- */
const srv = await servir(raiz), SITIO = srv.url.slice(0, -1), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cielo-')), wr = path.join(nube, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1' };
execFileSync(process.execPath, [wr, 'd1', 'execute', 'cielo', '--local', '--persist-to', tmp, '--file', 'esquema.sql', '--yes'], { cwd: nube, env, stdio: 'pipe' });
let log = ''; const w = spawn(process.execPath, [wr, 'dev', '--local', '--port', PUERTO, '--persist-to', tmp, '--show-interactive-dev-session=false', '--var', `SITIO:${SITIO}`, '--var', `CLAVE:${CLAVE}`, '--var', 'ROBOT_SECRETA:1x0000000000000000000000000000000AA', '--var', 'PRUEBA:1'], { cwd: nube, env });
w.stdout.on('data', d => { log += d; }); w.stderr.on('data', d => { log += d; });
for (let i = 0; i < 80; i++) { if (await fetch(API + '/tarjetas').then(r => r.ok, () => false)) break; await new Promise(o => setTimeout(o, 250)); }

const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const abre = async (n, o, prefs, cfg = { api: API, llave: '1x00000000000000000000AA' }) => {
  const cx = await b.newContext({ locale: 'es-CL', ...o }), p = await cx.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => malo.push(`${n}: ${e.message}`)); p.on('console', m => m.type() === 'error' && !/ERR_CONNECTION_REFUSED/.test(m.text()) && !/challenges\.cloudflare/.test(m.location().url) && malo.push(`${n}: consola: ${m.text().slice(0, 200)}`));
  await p.addInitScript(([c, s]) => { window.CIELO = c; if (s && !localStorage.getItem('jj-prefs')) localStorage.setItem('jj-prefs', JSON.stringify(s)); }, [cfg, prefs]); return p;
};
const va = async p => { await p.goto(`${SITIO}/cielo/`, { waitUntil: 'load' }); await p.waitForTimeout(900); }, tarjetas = p => p.evaluate(() => [...document.querySelectorAll('.tarjeta')].map(t => ({ texto: t.innerText.replace(/\s+/g, ' ').trim(), espera: t.classList.contains('pendiente') })));
const raya = async (p, puntos) => { const r = await p.locator('#trazo').boundingBox(), P = ([x, y]) => [r.x + x * r.width, r.y + y * r.height]; await p.mouse.move(...P(puntos[0])); await p.mouse.down(); for (const q of puntos.slice(1)) await p.mouse.move(...P(q), { steps: 6 }); await p.mouse.up(); };
const CEL = { viewport: { width: 390, height: 794 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
try {
  const [A, B] = await Promise.all([abre('visita A', { viewport: { width: 1440, height: 900 } }, { theme: 'dark', lang: 'es' }), abre('visita B', CEL, { theme: 'light', lang: 'en' })]); await Promise.all([va(A), va(B)]);
  chk('El cielo vacío invita, sin ejemplos falsos', await A.locator('#vacio').isVisible() && !(await tarjetas(A)).length); await foto(A, 'vacio');
  chk('Toma el tema y el idioma del sitio', await B.locator('h1').textContent() === 'Sign the sky' && await B.evaluate(() => document.documentElement.dataset.theme) === 'light');
  await A.locator('[name=color]').nth(3).check({ force: true }); await raya(A, [[.3, .7], [.3, .4], [.5, .2], [.7, .4], [.7, .7], [.3, .7]]); await A.fill('#mensaje', 'Saludos desde Calama'); await A.fill('#autor', 'Ana');
  await A.click('#enviar'); await A.waitForFunction(() => /ya está en el cielo/.test(document.querySelector('#aviso').textContent), null, { timeout: 25000 }); let ta = await tarjetas(A);
  chk('La visita A firma y ve su estrella pendiente', ta.length === 1 && ta[0].espera && /Saludos desde Calama Ana Solo tú la ves/.test(ta[0].texto), JSON.stringify(ta)); await foto(A, 'pendiente');
  await va(A); chk('Al recargar la sigue viendo', (await tarjetas(A)).length === 1); await va(B); chk('La visita B todavía no la ve', !(await tarjetas(B)).length);
  await B.locator('#mensaje').tap(); await B.fill('#mensaje', '<img src=x onerror=alert(1)> hola'); await B.locator('#enviar').tap(); await B.waitForFunction(() => /is in the sky/.test(document.querySelector('#aviso').textContent), null, { timeout: 25000 });
  chk('El HTML de un mensaje queda como texto', (await tarjetas(B))[0]?.texto.startsWith('<img src=x') && !await B.locator('.tarjeta img').count()); await foto(B, 'cel-pendiente');

  /* ---------- por la puerta de atrás ---------- */
  const manda = (o, h = {}) => fetch(API + '/tarjetas', { method: 'POST', headers: { origin: SITIO, 'content-type': 'application/json', ...h }, body: typeof o === 'string' ? o : JSON.stringify(o) }).then(async r => [r.status, (await r.json()).error]);
  chk('Desde otro sitio no se puede firmar', String(await manda({ mensaje: 'x' }, { origin: 'https://otro.cl' })) === '403,ORIGEN');
  chk('Sin pasar el freno de robots no se puede firmar', String(await manda({ mensaje: 'x' })) === '403,ROBOT');
  const r4 = await manda('{'), r5 = await manda({ mensaje: 'x' }); chk('A la quinta seguida, se frena', r4[0] === 400 && String(r5) === '429,MUCHAS', JSON.stringify([r4, r5]));
  const cors = o => fetch(API + '/tarjetas', { method: 'OPTIONS', headers: { origin: o } }).then(r => r.headers.get('access-control-allow-origin'));
  chk('El servidor de verdad lee OTROS', await cors('https://sinleeke.dev') === 'https://sinleeke.dev' && await cors('https://otro.cl') === SITIO, JSON.stringify([await cors('https://sinleeke.dev'), await cors('https://otro.cl')]));
  chk('Lo pendiente no sale en público', (await fetch(API + '/tarjetas').then(r => r.json())).length === 0);
  chk('Sin clave no se ve ni se aprueba nada', (await fetch(API + '/revisar/tarjetas')).status === 401 && (await fetch(API + '/revisar/tarjetas/' + '0'.repeat(36), { method: 'POST', headers: { origin: API }, body: '{"estado":"aprobada"}' })).status === 401 && (await fetch(API + '/revisar/tarjetas', { headers: { cookie: 'revisa=9999999999999.falsa' } })).status === 401);

  /* ---------- Juan, desde el celular ---------- */
  const J = await abre('Juan', { ...CEL, colorScheme: 'dark' }); J.removeAllListeners('console'); await J.goto(API + '/revisar'); await J.locator('#clave').waitFor(); await foto(J, 'revisar-clave');
  await J.fill('#clave', 'otra-cosa-mala'); await J.locator('#puerta button').tap(); await J.waitForFunction(() => document.querySelector('#malo').textContent); chk('Una clave mala no entra', await J.locator('#malo').textContent() === 'Esa no es la clave.');
  await J.fill('#clave', CLAVE); await J.locator('#puerta button').tap(); await J.locator('.t').first().waitFor(); chk('Con la clave ve las dos pendientes', await J.locator('.t').count() === 2 && await J.locator('#tp').textContent() === 'Por revisar (2)'); await J.waitForTimeout(500); await foto(J, 'revisar');
  chk('Ve el dibujo', await J.evaluate(() => { const c = document.querySelector('.t canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n > 500; }));
  const av = t => J.waitForFunction(t => document.querySelector('#aviso').textContent.includes(t), t);
  await J.locator('.t').first().getByRole('button', { name: 'Aprobar' }).tap(); await av('Aprobada'); await J.locator('.t').first().getByRole('button', { name: 'Rechazar' }).tap(); await av('Rechazada'); chk('Sin pendientes lo dice', await J.locator('.nota').textContent() === 'No hay tarjetas por revisar.');
  await J.locator('#aviso button').tap(); await J.locator('.t').first().waitFor(); chk('Deshacer la trae de vuelta', await J.locator('.t').count() === 1); await J.locator('.t').first().getByRole('button', { name: 'Rechazar' }).tap(); await av('Rechazada');
  await J.locator('#ta').tap(); chk('La aprobada está en la otra pestaña', await J.locator('.t').count() === 1 && await J.locator('#ta').textContent() === 'En el cielo (1)'); await foto(J, 'revisar-cielo');
  await J.reload(); await J.locator('#dentro').waitFor(); chk('El teléfono recuerda la clave', !await J.locator('#puerta').isVisible());

  /* ---------- ya aprobada ---------- */
  await B.evaluate(() => localStorage.removeItem('jj-cielo-mias')); await new Promise(o => setTimeout(o, 200));
  const C = await abre('visita C', CEL, { theme: 'dark', lang: 'es' }); await Promise.all([va(C), va(A)]); const tc = await tarjetas(C); ta = await tarjetas(A);
  chk('Aprobada, la ve todo el mundo', tc.length === 1 && !tc[0].espera && tc[0].texto === 'Saludos desde Calama Ana', JSON.stringify(tc)); chk('A la suya ya no le dice pendiente ni sale doble', ta.length === 1 && !ta[0].espera, JSON.stringify(ta)); await foto(C, 'cel-aprobada');
  await J.locator('#ta').tap(); await J.getByRole('button', { name: 'Quitar del cielo' }).tap(); await av('Rechazada'); chk('Quitar la saca del cielo', (await fetch(API + '/tarjetas').then(r => r.json())).length === 0);

  /* ---------- servidor caído y movimiento reducido ---------- */
  const X = await abre('caído', { viewport: { width: 1280, height: 860 } }, { theme: 'light', lang: 'es', motion: 'reduce' }, { api: 'http://localhost:47999', llave: '1x00000000000000000000AA' }); await va(X); await X.locator('#caido').waitFor(); chk('Si el servidor no responde, lo dice', !await X.locator('#vacio').isVisible());
  await raya(X, [[.2, .2], [.8, .8]]); await X.click('#enviar'); await X.waitForFunction(() => document.querySelector('#aviso').textContent, null, { timeout: 25000 }); chk('Y no pierdes tu dibujo', /Tu tarjeta sigue aquí/.test(await X.locator('#aviso').textContent()) && !await X.locator('#borrar').isDisabled()); await foto(X, 'caido');
} catch (e) { malo.push('se cortó: ' + e.message.split('\n').slice(0, 3).join(' ')); }
await b.close(); srv.cerrar(); spawnSync('taskkill', ['/T', '/F', '/PID', String(w.pid)]); // solo el que abrí yo, con sus hijos
console.log(ok.map(n => '  OK   ' + n).join('\n')); console.log(malo.length ? 'FALLA\n- ' + malo.join('\n- ') + '\n\n' + log.slice(-1500) : `${ok.length} de ${ok.length} puntos OK`); process.exit(malo.length ? 1 : 0);
