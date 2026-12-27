// Publica SOLO la página de prueba: el Worker de solo archivos portafolio-prueba. Uso: node pruebas/publica.mjs [--seco]
// Sale lo que está en HEAD, no lo que hay en la carpeta. WRANGLER=<carpeta con node_modules/wrangler> (por defecto ./nube). Con --seco arma todo y no publica.
// DOMINIO=sinleeke.dev lo deja además en ese dominio propio, y las etiquetas de la vista previa apuntan a él.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), NOMBRE = 'portafolio-prueba', DOMINIO = process.env.DOMINIO, URL_PRUEBA = `https://${DOMINIO || `${NOMBRE}.sinleeke.workers.dev`}/`;
const VA = ['index.html', 'sitio', 'assets', 'juegos', 'cielo'], git = (...a) => execFileSync('git', ['-c', 'core.autocrlf=false', ...a], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const para = m => { console.error(m); process.exit(1); };

const raros = process.argv.slice(2).filter(a => a !== '--seco'), seco = process.argv.includes('--seco');
if (raros.length) para(`No conozco ${raros.join(' ')}. Solo existe --seco.`); // un --seco mal escrito no debe terminar publicando
if (DOMINIO !== undefined && !/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(DOMINIO)) para(`DOMINIO=${DOMINIO} no es un nombre de dominio. Va solo el nombre, en minúsculas, sin https:// ni barras: DOMINIO=sinleeke.dev`);
const sueltos = git('status', '--porcelain', '--untracked-files=all', '--', ...VA).trimEnd();
if (sueltos) para(`No publico: hay cambios sin commit en lo que se publica (${VA.join(', ')}):\n${sueltos}\nHaz el commit y vuelve a correrlo.`);
try { git('cat-file', '-e', 'HEAD:assets/vista-previa.png'); } catch { para('No publico: assets/vista-previa.png no está en HEAD y la página la anuncia como su imagen.'); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `${NOMBRE}-`)), sitio = path.join(tmp, 'sitio'); fs.mkdirSync(sitio);
git('archive', '--format=tar', `--output=${path.join(tmp, 'sitio.tar')}`, 'HEAD', ...VA);
execFileSync('tar', ['-xf', '../sitio.tar'], { cwd: sitio }); fs.rmSync(path.join(tmp, 'sitio.tar')); // ruta relativa: un tar de GNU lee "C:" como otro computador
const index = path.join(sitio, 'index.html'); // así la página de prueba muestra su propia imagen y no la del sitio publicado
fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace(/<meta (?:property|name)="(?:og|twitter):[^>]*>/g, m => m.replaceAll('https://sinleeke.github.io/', URL_PRUEBA)));
fs.writeFileSync(path.join(sitio, '_headers'), `https://${NOMBRE}.sinleeke.workers.dev/*\n  X-Robots-Tag: noindex, nofollow\n`);
const config = path.join(tmp, 'wrangler.jsonc');
fs.writeFileSync(config, JSON.stringify({ name: NOMBRE, compatibility_date: '2026-12-01', workers_dev: true, assets: { directory: './sitio' }, ...(DOMINIO ? { routes: [{ pattern: DOMINIO, custom_domain: true }] } : {}) }, null, 2) + '\n');

if (seco) { console.log(`En seco, sin publicar. Quedó armado en ${tmp}`); process.exit(0); }
const wrangler = path.resolve(raiz, process.env.WRANGLER || 'nube', 'node_modules/wrangler/bin/wrangler.js');
if (!fs.existsSync(wrangler)) para(`No encuentro wrangler en ${wrangler}. Pon WRANGLER=<carpeta con node_modules/wrangler>.`);
const env = { ...process.env }; delete env.CLOUDFLARE_ENV; // con un entorno puesto, wrangler le cambia el nombre al Worker
try { execFileSync(process.execPath, [wrangler, 'deploy', '--config', config, '--name', NOMBRE], { cwd: tmp, env, stdio: 'inherit' }); } catch { para(`wrangler falló. Lo armado quedó en ${tmp}`); }
fs.rmSync(tmp, { recursive: true, force: true }); console.log(`Publicado en ${URL_PRUEBA}`);
