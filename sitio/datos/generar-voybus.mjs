// Convierte la red de VoyBus (GTFS de Antofagasta) en sitio/datos/voybus.js, lo único que descarga la página.
// Uso: node sitio/datos/generar-voybus.mjs <ruta a VoyBusProyect/backend/src/database/data/antofagasta.json>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const aqui = path.dirname(fileURLToPath(import.meta.url)), d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// metros desde el centro de la ciudad: x hacia el este, y hacia el sur
const LAT = -23.65, LON = -70.40, KX = 111320 * Math.cos(LAT * Math.PI / 180), KY = 110600;
const m = (la, lo) => [Math.round((lo - LON) * KX), Math.round((LAT - la) * KY)];
const simple = (p, tol) => { // Douglas-Peucker: saca los puntos que no cambian la forma de la calle
  if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let k = 0, mx = 0;
  p.forEach((q, i) => { const e = L ? Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / L : Math.hypot(q[0] - a[0], q[1] - a[1]); if (e > mx) { mx = e; k = i; } });
  return mx > tol ? [...simple(p.slice(0, k + 1), tol).slice(0, -1), ...simple(p.slice(k), tol)] : [a, b];
};
const plano = p => p.flatMap((q, i) => i ? [q[0] - p[i - 1][0], q[1] - p[i - 1][1]] : q); // el primero entero, el resto como diferencia
// el GTFS viene sin tildes; aquí van solo las palabras que se escriben con tilde o eñe
const T = `América:America Andrés:Andres Araucanía:Araucania Ascotán:Ascotan Ávila:Avila Aysén:Aysen Azúcar:Azucar Bolívar:Bolivar Borgoño:Borgono Caamaño:Caamano Chañares:Chanares Chillán:Chillan Chiloé:Chiloe Circunvalación:Circunvalacion Colón:Colon Concepción:Concepcion Cóndores:Condores Copiapó:Copiapo Cortés:Cortes Cristóbal:Cristobal Cúpula:Cupula Curicó:Curico Díaz:Diaz Doñihue:Donihue Ejército:Ejercito Eleuterio:Eleuterio Errázuriz:Errazuriz Estación:Estacion Farías:Farias Faúndez:Faundez Félix:Felix Fermín:Fermin Fernández:Fernandez García:Garcia Génesis:Genesis González:Gonzalez Gutenberg:Gutemberg Guzmán:Guzman Héctor:Hector Henríquez:Henriquez Hermógenes:Hermogenes Héroes:Heroes Huáscar:Huascar Inés:Ines Irarrázabal:Irarrazabal Irarrázaval:Irarrazaval Jerusalén:Jerusalen José:Jose Lapislázuli:Lapislazuli León:Leon López:Lopez Máfil:Mafil Maipú:Maipu Mamiña:Mamina Mañío:Manio María:Maria Martín:Martin Martínez:Martinez Mehuín:Mehuin Meléndez:Melendez Méndez:Mendez México:Mexico Minería:Mineria Muñoz:Munoz Ñandú:Nandu Ñandú:Ñandu Naranjos:Narajos Nicolás:Nicolas Níquel:Niquel Ónix:Onix Ollagüe:Ollague Ongolmo:Ongolmo Panamá:Panama Pantaleón:Pantaleon Peñuela:Penuela Peñuelas:Penuelas Pérez:Perez Pilmaiquén:Pilmaiquen Ramírez:Ramirez Ramón:Ramon Raúl:Raul República:Republica Riñihue:Rinihue Río:Rio Rodríguez:Rodriguez Rubíes:Rubies Sargento:Srgento Simón:Simon Tarapacá:Tarapaca Toltén:Tolten Travesía:Travesia Unión:Union Urzúa:Urzua Velásquez:Velasquez Véliz:Veliz Víctor:Victor Vicuña:Vicuna O'Higgins:Ohiggins O'Higgins:O'higgins Av.:Avenida de:De del:Del la:La y:Y a:A UCN:Ucn`.split(' ').map(x => x.split(':'));
const TILDES = new Map(T.map(([bien, mal]) => [mal, bien]));
const sube = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const nombre = s => s.split(' esq. ').map(c => sube(c.trim().replace(/[A-Za-zÀ-ÿ']+\.?/g, w => TILDES.get(w) ?? w))).filter(c => c && !/^Sin Interseccion$/i.test(c)).join(' con ');
const idx = new Map(d.paraderos.map((p, i) => [p.id, i])), L = d.lineas.map(l => l.codigo);
const pasan = d.paraderos.map(() => new Set()); // qué líneas pasan por cada paradero
d.recorridos.forEach(r => r.paraderos.forEach(p => pasan[idx.get(p)].add(L.indexOf(r.linea))));
const r102 = d.recorridos.find(r => r.linea === '102' && r.sentido === 'Ida' && r.variante === 0);
const sale = {
  fuente: d.version,
  xy: d.paraderos.flatMap(p => m(p.latitud, p.longitud)),
  nombres: d.paraderos.map(p => nombre(p.nombre)).join('|'),
  pasan: pasan.map(s => [...s].map(k => k.toString(36)).join('')).join('|'),
  lineas: d.lineas.map(l => [l.codigo, l.color, l.nombre]),
  recorridos: d.recorridos.filter(r => r.variante === 0).map(r => [L.indexOf(r.linea), r.sentido === 'Ida' ? 0 : 1, plano(simple(r.shape.map(q => m(...q)), 6))]),
  r102: r102.paraderos.map(p => idx.get(p)),
};
fs.writeFileSync(path.join(aqui, 'voybus.js'), `/* Generado por generar-voybus.mjs con la red de VoyBus (${d.fuente}). Metros desde el centro: x al este, y al sur. */\nexport default ${JSON.stringify(sale)};\n`);
console.log('paraderos', sale.xy.length / 2, 'recorridos', sale.recorridos.length, 'KB', (fs.statSync(path.join(aqui, 'voybus.js')).size / 1024).toFixed(1));
