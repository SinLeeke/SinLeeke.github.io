// Servidor estático mínimo para las pruebas: el de Python rechaza conexiones con varios navegadores a la vez.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { gzipSync } from 'zlib';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import '../cielo/tarjeta.js';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.json': 'application/json', '.woff2': 'font/woff2', '.webm': 'video/webm', '.mp4': 'video/mp4' };
/* Los dibujos de las visitas en este computador: la misma revisión que nube/src/index.js, pero en memoria. POST /__visitas/aprobar aprueba lo que espera. */
function visitas(q, r, l) {
  const di = (d, n = 200) => r.writeHead(n, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(d));
  if (q.method === 'GET') { di(l.filter(t => t.estado === 'aprobada')); return; } if (q.url.endsWith('/aprobar')) { l.forEach(t => { t.estado = 'aprobada'; }); di(l.length); return; }
  let c = ''; q.on('data', d => { c += d; if (c.length > 12000) q.destroy(); }).on('end', () => { try { const d = JSON.parse(c), t = { id: randomUUID(), ...globalThis.Tarjeta.validar(d), estado: 'pendiente', creada: new Date().toISOString() }; if (!d.token) { di({ error: 'ROBOT' }, 403); return; } l.push(t); di(t, 201); } catch (e) { di({ error: e.code || 'MAL' }, 400); } });
}
export const servir = (dir = raiz, puerto = 0) => new Promise(ok => {
  const dibujos = [], s = http.createServer((q, r) => {
    if (q.url.startsWith('/__visitas/')) { visitas(q, r, dibujos); return; }
    let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html';
    if (!f.startsWith(dir)) { r.writeHead(403).end(); return; }
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404).end(); return; } const t = TIPO[path.extname(f)] || 'application/octet-stream', z = /text|json|svg/.test(t) && /gzip/.test(q.headers['accept-encoding'] || ''); // comprime como GitHub Pages
      r.writeHead(200, { 'content-type': t, 'cache-control': 'max-age=600', ...(z ? { 'content-encoding': 'gzip' } : {}) }).end(z ? gzipSync(d) : d); });
  }).listen(puerto, '127.0.0.1', () => ok({ url: `http://localhost:${s.address().port}/`, dibujos, cerrar: () => { s.closeAllConnections(); s.close(); } }));
});
/* Cómo se abre el navegador de las pruebas: en Windows usa la tarjeta gráfica; en Linux (la nube) no. NAVEGADOR=<ruta> usa un Chromium ya instalado. */
export const chrome = (...mas) => ({ ...(process.env.NAVEGADOR ? { executablePath: process.env.NAVEGADOR } : { channel: 'chromium' }), args: [...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--no-sandbox']), ...mas] });
