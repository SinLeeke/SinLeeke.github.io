// Verifica el balance de "Cuota al límite" con 500 semillas por estrategia.
import '../juegos/cuota-al-limite/reglas.js';

const { Reglas } = globalThis;
const SEMILLAS = 500;
const DT = Reglas.DT;

function simular(semilla, decidir) {
  const e = Reglas.crear(semilla);
  const rng = Reglas.crearRng(semilla * 9973 + 17);
  let enfriarDecision = 0;

  // Primera acción inicia la partida
  const primera = decidir(e, rng, true);
  Reglas.mandar(e, primera || 1);

  while (e.fase !== 'fin') {
    Reglas.paso(e, DT);
    e.eventos.length = 0;
    if (e.fase === 'fin') break;
    enfriarDecision -= DT;
    if (e.cruce && enfriarDecision <= 0) {
      const ag = decidir(e, rng, false);
      if (ag) {
        const res = Reglas.mandar(e, ag);
        // Pequeña cadencia humana entre intentos si fue rechazado
        enfriarDecision = res.ok ? 0.05 : 0.18;
      } else {
        enfriarDecision = 0.05;
      }
    }
  }
  return {
    pct: (e.puntos / e.totales) * 100,
    puntos: e.puntos,
    totales: e.totales,
    cuota: e.cuota,
    pesoOla: e.pesoOla,
  };
}

// 1. Al azar: para cada tarea que llega al cruce elige un agente 1..3 al azar
function crearStratAzar() {
  let ultimaClave = '';
  let eleccion = 1;
  return (e, rng) => {
    if (!e.cruce) return 1;
    const clave = `${e.cruce.id}-${e.cruce.peso}`;
    if (clave !== ultimaClave) {
      ultimaClave = clave;
      eleccion = 1 + Math.floor(rng() * 3);
    }
    return eleccion;
  };
}

// 2. Todo al pesado
function stratPesado() {
  return 3;
}

// 3. Todo al barato
function stratBarato() {
  return 1;
}

// 4. Por tamaño (chico->1, mediano->2, grande->3), sin mirar el calor ni la cuota
function stratTamano(e) {
  return e.cruce ? e.cruce.peso : 1;
}

// 5. Mirando el calor, la cuota y las próximas 3 tareas antes de cada envío
function stratPlaneada(e) {
  if (!e.cruce) return 1;
  const peso = e.cruce.peso;
  const sig = Reglas.siguientes(e, 3);
  const quedan = Reglas.DURACION - e.tiempo;
  const p1 = Reglas.predecir(e, 1, peso);
  const p2 = Reglas.predecir(e, 2, peso);
  const p3 = Reglas.predecir(e, 3, peso);
  const ok1 = p1.puede && !p1.recalienta;
  const ok2 = p2.puede && !p2.recalienta;
  const ok3 = p3.puede;
  const pacienciaRestante = e.cruce.paciencia - e.cruce.espera;

  // ¿Vienen tareas grandes pronto?
  const grandesPronto = sig.filter(x => x.peso === 3).length;
  const medianasPronto = sig.filter(x => x.peso === 2).length;
  const tiempoEnfriar = (agId, w) => {
    const ag = e.agentes[agId - 1];
    const def = Reglas.AGENTES_DEF[agId - 1];
    if (def.calor[w] > Reglas.CALOR_MAX) return Infinity;
    if (ag.fuera > 0) return ag.fuera;
    const exceso = ag.calor + def.calor[w] - Reglas.CALOR_MAX;
    return exceso <= 0 ? 0 : exceso / def.enfria;
  };

  if (peso === 1) {
    if (ok1) return 1;
    // Esperar un poco al barato si se enfría a tiempo y no urge
    const esp1 = tiempoEnfriar(1, 1);
    if (esp1 < pacienciaRestante - 0.25 && esp1 < 1.5 && e.cola.length < 2) return null;
    if (ok2 && (grandesPronto === 0 && medianasPronto === 0 || e.agentes[1].calor < 32)) return 2;
    if (esp1 < pacienciaRestante - 0.16) return null;
    if (ok2) return 2;
    if (ok3 && (pacienciaRestante < 0.40 || (quedan < 8 && e.cuota >= 18))) return 3;
    return null;
  }

  if (peso === 2) {
    if (ok2) return 2;
    const esp2 = tiempoEnfriar(2, 2);
    if (esp2 < pacienciaRestante - 0.25 && esp2 < 1.55 && e.cola.length < 2) return null;
    if (ok3 && (quedan < 12 && e.cuota >= 19)) return 3;
    if (esp2 < pacienciaRestante - 0.16) return null;
    if (ok3 && (e.cuota >= 29 || quedan < 15 || pacienciaRestante < 0.45)) return 3;
    return null;
  }

  // peso === 3
  // Si el medio está frío y la cuota es justa (queda mucha partida), ahorrar cuota usando medio
  const costo3 = Reglas.AGENTES_DEF[2].cuota[3];
  const cuotaNecesariaEstimada = (grandesPronto + Math.max(0, quedan / 4.2)) * costo3;
  if (ok2 && e.cuota < cuotaNecesariaEstimada && quedan > 8) return 2;
  if (ok3) return 3;
  if (ok2) return 2;
  const esp2 = tiempoEnfriar(2, 3);
  if (esp2 < pacienciaRestante - 0.18) return null;
  return null;
}

// 6. Mandar todo al agente más frío que aguante, sin planear la cuota
function stratMasFrio(e) {
  if (!e.cruce) return 1;
  const peso = e.cruce.peso;
  // Evalúa todos los agentes que aguantan sin recalentarse; el pesado tiene calor 0 y entra como opción fría
  const candidatos = [];
  for (const id of [1, 2, 3]) {
    const p = Reglas.predecir(e, id, peso);
    if (p.puede && !p.recalienta) {
      candidatos.push({ id, calor: e.agentes[id - 1].calor });
    }
  }
  if (candidatos.length > 0) {
    // Elige el de menor calor (desempata por id ascendente: 1, 2, 3)
    candidatos.sort((a, b) => a.calor - b.calor || a.id - b.id);
    return candidatos[0].id;
  }
  return null;
}

const pruebas = [
  { nombre: 'al azar', fn: () => crearStratAzar(), min: 40, max: 60 },
  { nombre: 'todo al pesado', fn: () => stratPesado, min: 0, max: 60 },
  { nombre: 'todo al barato', fn: () => stratBarato, min: 0, max: 40 },
  { nombre: 'por tamaño', fn: () => stratTamano, min: 65, max: 80 },
  { nombre: 'calor + cuota', fn: () => stratPlaneada, min: 85, max: 97 },
  { nombre: 'más frío sin plan', fn: () => stratMasFrio, min: 0, max: 100 },
];

const t0 = performance.now();
const resultados = {};
let pesoMedio = 0;

for (const pr of pruebas) {
  let suma = 0, sumaCuota = 0;
  for (let s = 1; s <= SEMILLAS; s++) {
    const r = simular(s, pr.fn());
    suma += r.pct;
    sumaCuota += r.cuota;
    if (pr.nombre === 'al azar') pesoMedio += r.pesoOla;
  }
  resultados[pr.nombre] = {
    pct: suma / SEMILLAS,
    cuota: sumaCuota / SEMILLAS,
  };
}
pesoMedio /= SEMILLAS;
const coberturaCuota = (Reglas.CUOTA_MAX / (Reglas.AGENTES_DEF[2].cuota[3] / 3)) / pesoMedio * 100;

const fallas = [];
console.log(`Balance (${SEMILLAS} semillas/estrategia, ${((performance.now() - t0) / 1000).toFixed(2)} s)`);
console.log(`Ola media: peso ${pesoMedio.toFixed(1)}, cobertura de cuota ~${coberturaCuota.toFixed(1)}%`);
for (const pr of pruebas) {
  const { pct, cuota } = resultados[pr.nombre];
  const ok = pct >= pr.min && pct <= pr.max;
  if (!ok) fallas.push(`${pr.nombre}: ${pct.toFixed(1)}% fuera de [${pr.min}%, ${pr.max}%]`);
  console.log(`  ${pr.nombre.padEnd(20)} ${pct.toFixed(1).padStart(5)}%  (cuota sobrante: ${cuota.toFixed(1)})  [${pr.min}..${pr.max}] ${ok ? 'OK' : 'FALLA'}`);
}

const brecha = resultados['calor + cuota'].pct - resultados['más frío sin plan'].pct;
console.log(`  brecha plan vs frío  ${brecha.toFixed(1)} pts (mínimo 8.0) ${brecha >= 8 ? 'OK' : 'FALLA'}`);
if (brecha < 8) fallas.push(`brecha calor+cuota vs más frío: ${brecha.toFixed(1)} pts (< 8)`);

if (fallas.length) {
  console.error('FALLA:\n- ' + fallas.join('\n- '));
  process.exit(1);
}
console.log('OK balance');
