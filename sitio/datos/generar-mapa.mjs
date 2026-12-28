// Baja la costa y las calles de Antofagasta de OpenStreetMap y las deja en sitio/datos/mapa.js, en los mismos metros que voybus.js.
// Uso: node sitio/datos/generar-mapa.mjs [respuesta de Overpass ya guardada.json]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const aqui = path.dirname(fileURLToPath(import.meta.url)), CAJA = '(-23.80,-70.45,-23.42,-70.30)';
const PIDE = `[out:json][timeout:50];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian)(_link)?$"]${CAJA};way["natural"="coastline"](-23.95,-70.60,-23.30,-70.25);way["leisure"="park"]${CAJA};way["man_made"~"^(pier|breakwater|groyne)$"]${CAJA};);out tags geom;`;
const j = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : await (await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: PIDE }) })).json();
const LAT = -23.65, LON = -70.40, KX = 111320 * Math.cos(LAT * Math.PI / 180), KY = 110600, PASO = 2; // cada unidad son 2 metros
const NORTE = -19000, SUR = 14500, ESTE = 9000;
const m = g => [Math.round((g.lon - LON) * KX / PASO), Math.round((LAT - g.lat) * KY / PASO)];
const simple = (p, tol) => { // Douglas-Peucker sin recursión: la costa es larga
  const vale = new Uint8Array(p.length); vale[0] = vale[p.length - 1] = 1; const pila = [[0, p.length - 1]];
  while (pila.length) { const [i, f] = pila.pop(), a = p[i], b = p[f], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let k = 0, mx = 0; for (let q = i + 1; q < f; q++) { const e = L ? Math.abs((b[0] - a[0]) * (a[1] - p[q][1]) - (a[0] - p[q][0]) * (b[1] - a[1])) / L : Math.hypot(p[q][0] - a[0], p[q][1] - a[1]); if (e > mx) { mx = e; k = q; } } if (mx > tol / PASO) { vale[k] = 1; pila.push([i, k], [k, f]); } }
  return p.filter((_, i) => vale[i]);
};
const une = vias => { // junta los tramos que se tocan en la punta, para no repetir puntos
  const cab = new Map(), llave = q => q.join(), usa = new Set(), sale = []; vias.forEach((v, i) => [v[0], v.at(-1)].forEach(q => (cab.get(llave(q)) || cab.set(llave(q), []).get(llave(q))).push(i)));
  const sigue = (v) => { for (;;) { const i = cab.get(llave(v.at(-1)))?.find(i => !usa.has(i)); if (i === undefined) return v; usa.add(i); const w = llave(vias[i][0]) === llave(v.at(-1)) ? vias[i] : [...vias[i]].reverse(); v = v.concat(w.slice(1)); } };
  vias.forEach((v, i) => { if (usa.has(i)) return; usa.add(i); sale.push(sigue([...sigue([...v])].reverse())); }); return sale;
};
const area = p => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2 * PASO * PASO;
const dentro = p => p.some(q => q[1] * PASO > NORTE && q[1] * PASO < SUR && q[0] * PASO < ESTE);
const vias = f => j.elements.filter(w => f(w.tags)).map(w => w.geometry.map(m)), limpia = (l, tol) => l.filter(dentro).map(p => simple(p, tol)).filter(p => p.length > 1);
const GRANDE = /^(motorway|trunk|primary|secondary|tertiary)$/, CHICA = /^(unclassified|residential|living_street|pedestrian)$/;
// la costa viene en pedazos: la larga es la del continente y las cerradas son islotes
const costa = une(vias(t => t.natural === 'coastline')).map(p => p[0][1] > p.at(-1)[1] ? p.reverse() : p), larga = costa.reduce((a, b) => a.length > b.length ? a : b).filter(q => q[1] * PASO > NORTE - 9000 && q[1] * PASO < SUR + 9000);
const capas = {
  tierra: [simple(larga, 5)],
  islas: limpia(costa.filter(p => p[0].join() === p.at(-1).join() && area(p) > 1500), 5),
  muelles: limpia(vias(t => t.man_made), 3),
  parques: limpia(vias(t => t.leisure === 'park').filter(p => area(p) > 2500), 5),
  grandes: limpia(une(vias(t => GRANDE.test(t.highway))), 4),
  chicas: limpia(une(vias(t => CHICA.test(t.highway))), 5),
};
// cada número va como diferencia con el anterior, en uno o dos caracteres
const ABC = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => !'"\\`$'.includes(c)).join(''), B = ABC.length >> 1;
const num = v => { v = v < 0 ? -2 * v - 1 : 2 * v; let s = ''; while (v >= B) { s += ABC[B + v % B]; v = Math.floor(v / B); } return s + ABC[v]; };
const texto = l => { let x = 0, y = 0; return l.map(p => num(p.length) + p.map(q => { const s = num(q[0] - x) + num(q[1] - y); [x, y] = q; return s; }).join('')).join(''); };
const sale = Object.fromEntries(Object.entries(capas).map(([k, l]) => [k, texto(l)]));
fs.writeFileSync(path.join(aqui, 'mapa.js'), `/* Generado por generar-mapa.mjs. Datos del mapa © los colaboradores de OpenStreetMap, licencia ODbL (openstreetmap.org/copyright). */
const ABC = ${JSON.stringify(ABC)}, B = ABC.length >> 1, C = new Uint8Array(128); for (let i = 0; i < ABC.length; i++) C[ABC.charCodeAt(i)] = i;
function lee(s) { let i = 0, x = 0, y = 0; const num = () => { let v = 0, k = 1, c; while ((c = C[s.charCodeAt(i++)]) >= B) { v += (c - B) * k; k *= B; } v += c * k; return v & 1 ? -(v + 1) / 2 : v / 2; }, l = []; while (i < s.length) { const n = num(), p = new Float32Array(n * 2); for (let q = 0; q < n; q++) { x += num(); y += num(); p[2 * q] = x * ${PASO}; p[2 * q + 1] = y * ${PASO}; } l.push(p); } return l; }
const D = ${JSON.stringify(sale)};
export default Object.fromEntries(Object.entries(D).map(([k, s]) => [k, lee(s)]));
`);
for (const k in capas) console.log(k, capas[k].length, 'trazos', capas[k].reduce((s, p) => s + p.length, 0), 'puntos', (sale[k].length / 1024).toFixed(1), 'KB');
