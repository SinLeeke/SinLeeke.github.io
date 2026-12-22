// Simulación pura de "Cuota al límite": paso fijo, semilla determinista, sin DOM.
(() => {
  'use strict';

  const DURACION = 45;
  const DT = 1 / 60;
  const CUOTA_MAX = 100;
  const CALOR_MAX = 100;
  const TIEMPO_FUERA = 3.0;
  const PACIENCIA = 2.6;
  const TIEMPO_ENTREGA = 0.42; // viaje al agente + paso por compuerta de luz

  // Costos de calor (agentes 1 y 2) y cuota (agente 3) por peso 1..3
  const AGENTES_DEF = [
    { id: 1, clave: 'barato', calor: [0, 64, 108, 140], enfria: 25.5, cuota: [0, 0, 0, 0] },
    { id: 2, clave: 'medio',  calor: [0, 62, 74, 96],   enfria: 22.5, cuota: [0, 0, 0, 0] },
    { id: 3, clave: 'pesado', calor: [0, 0, 0, 0],      enfria: 0,    cuota: [0, 8, 9, 10] },
  ];

  // PRNG Mulberry32 determinista
  function crearRng(semilla) {
    let a = (semilla >>> 0) || 1;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Genera la ola completa determinista para una semilla
  function generarOla(semilla) {
    const rng = crearRng(semilla);
    const ola = [];
    let t = 0;
    let id = 1;
    // Primera tarea lista en el cruce en t = 0, siempre peso 1 para entrada clara
    ola.push({ id: id++, peso: 1, llega: 0 });
    while (true) {
      const p = Math.min(1, t / DURACION);
      // Cadencia creciente: ~1.68s al inicio -> ~0.78s al final, con ráfagas en el cierre
      const base = 1.68 - 0.90 * Math.pow(p, 0.85);
      const jitter = (rng() - 0.5) * 0.22 * base;
      const rafaga = p > 0.44 && rng() < 0.25 ? 0.62 : 1;
      t += Math.max(0.46, (base + jitter) * rafaga);
      if (t > DURACION - 1.5) break;

      const r = rng();
      let peso;
      if (p < 0.35) {
        peso = r < 0.56 ? 1 : r < 0.94 ? 2 : 3;
      } else if (p < 0.68) {
        peso = r < 0.38 ? 1 : r < 0.78 ? 2 : 3;
      } else {
        peso = r < 0.20 ? 1 : r < 0.58 ? 2 : 3;
      }
      ola.push({ id: id++, peso, llega: Math.round(t * 1000) / 1000 });
    }
    return ola;
  }

  function crear(semilla = 7) {
    const ola = generarOla(semilla);
    const pesoOla = ola.reduce((s, x) => s + x.peso, 0);

    const estado = {
      semilla,
      fase: 'inicio', // 'inicio' | 'jugando' | 'fin'
      tiempo: 0,
      duracion: DURACION,
      cuota: CUOTA_MAX,
      cuotaMax: CUOTA_MAX,
      puntos: 0,
      perdidas: 0,
      recalentamientos: 0,
      totales: ola.length,
      pesoOla,
      siguienteIdx: 1, // ola[0] arranca en el cruce
      cruce: {
        id: ola[0].id,
        peso: ola[0].peso,
        espera: 0,
        paciencia: PACIENCIA,
        rebotada: false,
      },
      cola: [], // tareas ya llegadas o devueltas esperando entrar al cruce
      enVuelo: [], // tareas aceptadas viajando hacia el agente y la compuerta
      agentes: AGENTES_DEF.map(d => ({
        id: d.id,
        clave: d.clave,
        calor: 0,
        fuera: 0,
        trabaja: 0,
        usos: 0,
      })),
      ola,
      eventos: [],
    };

    return estado;
  }

  function predecir(estado, agenteId, peso) {
    const def = AGENTES_DEF[agenteId - 1];
    const ag = estado.agentes[agenteId - 1];
    if (!def || !ag || !peso) return null;
    if (agenteId === 3) {
      const costo = def.cuota[peso];
      const alcanza = estado.cuota >= costo;
      return {
        agente: 3,
        puede: alcanza,
        motivo: alcanza ? 'ok' : 'sin_cuota',
        cuotaDespues: Math.max(0, estado.cuota - costo),
        costoCuota: costo,
        calorDespues: 0,
        recalienta: false,
      };
    }
    if (ag.fuera > 0) {
      return {
        agente: agenteId,
        puede: false,
        motivo: 'fuera',
        fuera: ag.fuera,
        calorDespues: ag.calor,
        deltaCalor: def.calor[peso],
        recalienta: false,
      };
    }
    const delta = def.calor[peso];
    const despues = ag.calor + delta;
    return {
      agente: agenteId,
      puede: true,
      motivo: despues > CALOR_MAX ? 'recalienta' : 'ok',
      calorDespues: Math.min(CALOR_MAX, despues),
      calorBruto: despues,
      deltaCalor: delta,
      recalienta: despues > CALOR_MAX,
    };
  }

  function promoverCruce(estado) {
    if (estado.cruce) return;
    if (estado.cola.length > 0) {
      const next = estado.cola.shift();
      estado.cruce = {
        id: next.id,
        peso: next.peso,
        espera: next.espera || 0,
        paciencia: next.paciencia || PACIENCIA,
        rebotada: !!next.rebotada,
      };
      return;
    }
    if (estado.siguienteIdx < estado.ola.length && estado.ola[estado.siguienteIdx].llega <= estado.tiempo + 1e-9) {
      const next = estado.ola[estado.siguienteIdx++];
      estado.cruce = {
        id: next.id,
        peso: next.peso,
        espera: 0,
        paciencia: PACIENCIA,
        rebotada: false,
      };
    }
  }

  function mandar(estado, agenteId) {
    if (estado.fase === 'fin') return { ok: false, motivo: 'fin' };
    if (estado.fase === 'inicio') {
      estado.fase = 'jugando';
      estado.eventos.push({ tipo: 'inicio' });
    }
    if (!estado.cruce) {
      estado.eventos.push({ tipo: 'rechazo', agente: agenteId, motivo: 'sin_tarea' });
      return { ok: false, motivo: 'sin_tarea' };
    }
    const def = AGENTES_DEF[agenteId - 1];
    const ag = estado.agentes[agenteId - 1];
    if (!def || !ag) return { ok: false, motivo: 'invalido' };

    const tarea = estado.cruce;

    if (agenteId === 3) {
      const costo = def.cuota[tarea.peso];
      if (estado.cuota < costo) {
        estado.eventos.push({ tipo: 'rechazo', agente: 3, motivo: 'sin_cuota', costo });
        return { ok: false, motivo: 'sin_cuota' };
      }
      estado.cuota -= costo;
      ag.trabaja = Math.max(ag.trabaja, TIEMPO_ENTREGA);
      ag.usos++;
      estado.cruce = null;
      estado.enVuelo.push({
        id: tarea.id,
        peso: tarea.peso,
        agente: 3,
        edad: 0,
        duracion: TIEMPO_ENTREGA,
      });
      estado.eventos.push({ tipo: 'envio', id: tarea.id, peso: tarea.peso, agente: 3, costoCuota: costo });
      promoverCruce(estado);
      return { ok: true, resultado: 'aceptada', agente: 3, peso: tarea.peso };
    }

    if (ag.fuera > 0) {
      estado.eventos.push({ tipo: 'rechazo', agente: agenteId, motivo: 'fuera' });
      return { ok: false, motivo: 'fuera' };
    }

    const delta = def.calor[tarea.peso];
    if (ag.calor + delta > CALOR_MAX) {
      // Se recalienta: queda fuera 3s y devuelve la tarea a la fila un tamaño más grande
      ag.calor = CALOR_MAX;
      ag.fuera = TIEMPO_FUERA;
      ag.trabaja = 0;
      estado.recalentamientos++;
      const nuevoPeso = Math.min(3, tarea.peso + 1);
      estado.cruce = null;
      // Vuelve a la fila más grande y desgastada por el rebote
      estado.cola.push({
        id: tarea.id,
        peso: nuevoPeso,
        rebotada: true,
        espera: tarea.espera + 1.45,
        paciencia: tarea.paciencia,
      });
      estado.eventos.push({
        tipo: 'recalienta',
        id: tarea.id,
        agente: agenteId,
        pesoAntes: tarea.peso,
        pesoDespues: nuevoPeso,
      });
      promoverCruce(estado);
      return { ok: true, resultado: 'recalienta', agente: agenteId, pesoAntes: tarea.peso, pesoDespues: nuevoPeso };
    }

    ag.calor += delta;
    ag.trabaja = Math.max(ag.trabaja, TIEMPO_ENTREGA);
    ag.usos++;
    estado.cruce = null;
    estado.enVuelo.push({
      id: tarea.id,
      peso: tarea.peso,
      agente: agenteId,
      edad: 0,
      duracion: TIEMPO_ENTREGA,
    });
    estado.eventos.push({ tipo: 'envio', id: tarea.id, peso: tarea.peso, agente: agenteId, deltaCalor: delta });
    promoverCruce(estado);
    return { ok: true, resultado: 'aceptada', agente: agenteId, peso: tarea.peso };
  }

  function paso(estado, dt = DT) {
    if (estado.fase !== 'jugando') return;

    estado.tiempo = Math.min(DURACION, estado.tiempo + dt);

    // 1. Enfriamiento y recuperación de agentes
    for (let i = 0; i < 3; i++) {
      const ag = estado.agentes[i];
      const def = AGENTES_DEF[i];
      if (ag.trabaja > 0) ag.trabaja = Math.max(0, ag.trabaja - dt);
      if (ag.fuera > 0) {
        ag.fuera = Math.max(0, ag.fuera - dt);
        ag.calor = (ag.fuera / TIEMPO_FUERA) * 35; // ceniza enfriándose visualmente
        if (ag.fuera === 0) {
          ag.calor = 0;
          estado.eventos.push({ tipo: 'despierta', agente: ag.id });
        }
      } else if (def.enfria > 0 && ag.calor > 0) {
        ag.calor = Math.max(0, ag.calor - def.enfria * dt);
      }
    }

    // 2. Avance de tareas en vuelo hacia la compuerta de luz
    for (let i = estado.enVuelo.length - 1; i >= 0; i--) {
      const v = estado.enVuelo[i];
      v.edad += dt;
      if (v.edad >= v.duracion) {
        estado.enVuelo.splice(i, 1);
        estado.puntos++;
        estado.eventos.push({ tipo: 'prueba_ok', id: v.id, peso: v.peso, agente: v.agente });
      }
    }

    // 3. Llegada de tareas programadas a la cola
    while (estado.siguienteIdx < estado.ola.length && estado.ola[estado.siguienteIdx].llega <= estado.tiempo + 1e-9) {
      const next = estado.ola[estado.siguienteIdx++];
      estado.cola.push({ id: next.id, peso: next.peso, rebotada: false });
    }

    // 4. Promover al cruce si está libre
    promoverCruce(estado);

    // 5. Paciencia de la tarea en el cruce
    if (estado.cruce) {
      estado.cruce.espera += dt;
      if (estado.cruce.espera >= estado.cruce.paciencia) {
        const perdida = estado.cruce;
        estado.cruce = null;
        estado.perdidas++;
        estado.eventos.push({ tipo: 'perdida', id: perdida.id, peso: perdida.peso });
        promoverCruce(estado);
      }
    }

    // 6. Fin de partida a los 45 s
    if (estado.tiempo >= DURACION - 1e-9) {
      // Cualquier tarea ya aceptada por un agente termina de pasar la compuerta
      while (estado.enVuelo.length > 0) {
        const v = estado.enVuelo.shift();
        estado.puntos++;
        estado.eventos.push({ tipo: 'prueba_ok', id: v.id, peso: v.peso, agente: v.agente });
      }
      estado.fase = 'fin';
      estado.eventos.push({ tipo: 'fin' });
    }
  }

  // Devuelve las próximas 3 tareas visibles en la línea de luz (primero cola, luego próximas de la ola)
  function siguientes(estado, n = 3) {
    const out = [];
    for (let i = 0; i < estado.cola.length && out.length < n; i++) {
      const t = estado.cola[i];
      out.push({ id: t.id, peso: t.peso, falta: 0, rebotada: !!t.rebotada });
    }
    for (let i = estado.siguienteIdx; i < estado.ola.length && out.length < n; i++) {
      const t = estado.ola[i];
      out.push({ id: t.id, peso: t.peso, falta: Math.max(0, t.llega - estado.tiempo), rebotada: false });
    }
    return out;
  }

  function resumen(estado) {
    return {
      fase: estado.fase,
      puntos: estado.puntos,
      totales: estado.totales,
      cuota: Math.round(estado.cuota),
      quedan: Math.max(0, Math.round((DURACION - estado.tiempo) * 10) / 10),
      tarea: estado.cruce ? { peso: estado.cruce.peso } : null,
    };
  }

  globalThis.Reglas = {
    DURACION,
    DT,
    CUOTA_MAX,
    CALOR_MAX,
    TIEMPO_FUERA,
    PACIENCIA,
    TIEMPO_ENTREGA,
    AGENTES_DEF,
    crearRng,
    crear,
    predecir,
    mandar,
    paso,
    siguientes,
    resumen,
  };
})();
