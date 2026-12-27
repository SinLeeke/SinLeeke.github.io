// Activa el muro: node nube/activar.mjs
// Lo corre Juan. Pide dos cosas (el nombre para la dirección y la clave para aprobar) y el resto lo hace solo.
// Ninguna clave se muestra ni se guarda en este computador: van directo a Cloudflare. Se puede repetir sin problema.
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const aqui = path.dirname(fileURLToPath(import.meta.url)), wr = path.join(aqui, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), DOMINIOS = ['sinleeke.github.io', 'portafolio-prueba.sinleeke.workers.dev', 'sinleeke.dev'];
const salida = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cielo-')), 'salida.ndjson'), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' };
const corre = (args, o = {}) => spawnSync(process.execPath, [wr, ...args], { cwd: aqui, env, encoding: 'utf8', ...o });
const fin = m => { console.error('\n' + m + '\nAvísale a Claude y pégale este mensaje.'); process.exit(1); };
const callado = (args, que, input) => { const r = corre(args, { input, env: { ...env, CI: '1' } }); if (r.status !== 0) fin(`No pude ${que}.\n${(r.stderr || '').slice(0, 600)}`); return r.stdout; };
const json = t => JSON.parse(t.slice(t.search(/[[{]/)));

const oculto = texto => new Promise(listo => { // muestra asteriscos en vez de lo que se escribe
  let v = ''; const e = process.stdin; process.stdout.write(texto); e.setRawMode(true); e.resume(); e.setEncoding('utf8');
  const oye = t => { for (const c of t) {
    if (c === '\u0003') { process.stdout.write('\n'); process.exit(1); }
    if (c === '\r' || c === '\n') { e.off('data', oye); e.setRawMode(false); e.pause(); process.stdout.write('\n'); return listo(v); }
    if (c === '\u007f' || c === '\b') { if (v) { v = v.slice(0, -1); process.stdout.write('\b \b'); } } else if (c >= ' ') { v += c; process.stdout.write('*'); }
  } }; e.on('data', oye);
});

if (!process.stdin.isTTY) fin('Este comando se corre en una terminal, porque te pide una clave.');
console.log('\n1 de 3. Subo el servidor. Si pregunta por "workers.dev subdomain", responde y, y escribe un nombre (por ejemplo: sinleeke).\n');
if (corre(['deploy'], { stdio: 'inherit', encoding: undefined, env: { ...env, WRANGLER_OUTPUT_FILE_PATH: salida } }).status !== 0) fin('El servidor no se pudo subir.');
const api = fs.readFileSync(salida, 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(l => l.type === 'deploy').flatMap(l => l.targets || []).find(t => /workers\.dev/.test(t))?.replace(/\/$/, '');
if (!api) fin('El servidor subió, pero no encontré su dirección.');

console.log('\n2 de 3. Elige la clave para aprobar los dibujos. Tiene que tener 10 letras o más. Guárdala: no se puede ver después.\n');
let clave; for (;;) {
  clave = await oculto('Clave: '); if (clave.length < 10) { console.log('Muy corta: usa 10 letras o más.'); continue; }
  if (await oculto('Otra vez: ') === clave) break; console.log('No son iguales. Empecemos de nuevo.');
}

console.log('\n3 de 3. Creo el freno a los robots y guardo todo. Tarda cerca de un minuto.');
const ya = json(callado(['turnstile', 'widget', 'list', '--json'], 'revisar el freno a los robots')), viejo = (Array.isArray(ya) ? ya : ya.result || []).find(w => w.name === 'cielo');
const robot = json(callado(viejo ? ['turnstile', 'widget', 'get', viejo.sitekey, '--json'] : ['turnstile', 'widget', 'create', 'cielo', ...DOMINIOS.flatMap(d => ['--domain', d]), '--mode', 'managed', '--json'], 'crear el freno a los robots'));
if (!robot.sitekey || !robot.secret) fin('Cloudflare no entregó las llaves del freno a los robots.');
callado(['secret', 'bulk'], 'guardar las claves', JSON.stringify({ ROBOT_SECRETA: robot.secret, CLAVE: clave }));

const cfg = path.join(aqui, '..', 'cielo', 'config.js'), t = fs.readFileSync(cfg, 'utf8');
fs.writeFileSync(cfg, t.replace(/window\.CIELO \?\?= .*/, `window.CIELO ??= { api: '${api}', llave: '${robot.sitekey}' };`));
console.log(`\nListo. Tu página para aprobar, guárdala en el celular:\n${api}/revisar\n\nAvísale a Claude para que publique el muro.`);
