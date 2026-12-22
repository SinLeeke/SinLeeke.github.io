// Mide la carga de una primera visita. Uso: node pruebas/carga.mjs [carpeta] [corridas] [--contra otra] (con --contra alterna las dos en celular y descarta la primera de cada una)
// Celular: 390 px, 4G lenta y CPU 4x más lenta. Escritorio: 1440 px sin límites. Corre de a una para no ensuciar los tiempos.
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import path from 'path';
import { servir } from './servidor.mjs';
const srv = await servir(process.argv[2] ? path.resolve(process.argv[2]) : undefined), N = +process.argv[3] || 5;
const require = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
async function una(movil, url = srv.url) {
  const cx = await b.newContext(movil ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-CL' } : { viewport: { width: 1440, height: 900 }, locale: 'es-CL' });
  const p = await cx.newPage(), c = await cx.newCDPSession(p); let bytes = 0, pet = 0;
  await c.send('Network.enable'); c.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; pet++; });
  if (movil) { await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
  await p.addInitScript(() => { window.__m = { lcp: 0, cls: 0, tbt: 0, portada: 0 };
    new PerformanceObserver(l => l.getEntries().forEach(e => { __m.lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) __m.cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(l => l.getEntries().forEach(e => { __m.tbt += Math.max(0, e.duration - 50); })).observe({ type: 'longtask', buffered: true });
    const t = setInterval(() => { if (document.body && document.querySelector('h1') && !document.documentElement.classList.contains('has-intro')) { __m.portada = performance.now(); clearInterval(t); } }, 30); });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(movil ? 3000 : 2600);
  const m = await p.evaluate(() => ({ ...__m, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0, load: performance.getEntriesByType('navigation')[0].loadEventEnd }));
  await cx.close(); return { ...m, kb: bytes / 1024, pet };
}
const vs = process.argv.indexOf('--contra');
if (vs > 0) {
  const otra = await servir(path.resolve(process.argv[vs + 1])), A = [], B = []; for (let i = 0; i <= N; i++) { const a = await una(true), z = await una(true, otra.url); if (i) { A.push(a); B.push(z); } }
  const f = (r, k) => `${med(r.map(x => x[k])).toFixed(k === 'cls' ? 3 : 0)} (${r.map(x => x[k].toFixed(k === 'cls' ? 3 : 0)).join(', ')})`; for (const k of ['lcp', 'portada', 'load', 'tbt', 'cls', 'kb']) console.log(k.padEnd(8), 'esta', f(A, k).padEnd(34), 'otra', f(B, k)); otra.cerrar();
} else for (const movil of [true, false]) {
  const r = []; for (let i = 0; i < N; i++) r.push(await una(movil));
  const f = (k, d = 0) => `${med(r.map(x => x[k])).toFixed(d)} (${Math.min(...r.map(x => x[k])).toFixed(d)}-${Math.max(...r.map(x => x[k])).toFixed(d)})`;
  console.log(`\n${movil ? 'Celular 390, 4G lenta, CPU 4x' : 'Escritorio 1440'} · mediana de ${N} (mín-máx)`);
  console.log(`  Primer texto        ${f('fcp')} ms\n  LCP                 ${f('lcp')} ms\n  Portada a la vista  ${f('portada')} ms\n  Carga completa      ${f('load')} ms\n  Bloqueo del hilo    ${f('tbt')} ms\n  Saltos (CLS)        ${f('cls', 4)}\n  Peso                ${f('kb')} KB\n  Peticiones          ${f('pet')}`);
}
await b.close(); srv.cerrar();
