/* Pantalla de carga inicial y en direcciones directas (#divine, #abrir-divine, etc.).
   746 puntos (los mismos del portafolio) fluyen con física de resorte hacia un anillo de precisión al ritmo real de carga,
   se recogen suavemente al llegar a 100 y abren un portal circular continuo que revela la página en vivo. */
import { t } from './textos.js';
import { mezcla } from './colores.js';
import { precarga as precargaTeatro } from './teatro/vista.js';
import { trae as traeMapa } from './escenas/voybus-mapa.js';

const raiz = document.documentElement, TAU = Math.PI * 2, N = 746, PHI = 2.399963229728653;
const NOMBRE = { voybus: 'voybus.nombre', divine: 'divine.nombre', ufc: 'ufc.nombre', velo: 'velo.nombre', rocas: 'rocas.nombre', sobre: 'sobre.titulo', visitas: 'visitas.titulo', contacto: 'contacto.titulo' };
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const tramo = (a, b, v) => limita((v - a) / (b - a));
const suave = k => k * k * (3 - 2 * k);
const mete = (a, b, k) => a + (b - a) * k;
const quinta = x => x < .5 ? 8 * x * x * x * x : 1 - ((-2 * x + 2) ** 4) / 2; // arranque sedoso, aceleración limpia y frenado largo

/* Geometría determinista de los 746 puntos: afuera en espiral áurea, adentro en 5 anillos concéntricos escalonados sin costura */
const ANILLOS = 5;
const U = new Float32Array(N), ANG0 = new Float32Array(N), RAD0 = new Float32Array(N), ANG1 = new Float32Array(N), RAD1 = new Float32Array(N), FASE = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const banda = i % ANILLOS, paso = Math.floor(i / ANILLOS), enBanda = Math.floor((N - 1 - banda) / ANILLOS) + 1;
  const a1 = -Math.PI / 2 + ((paso + banda / ANILLOS) / enBanda) * TAU;
  const r1 = 1 + (banda - 1.5) * .054;
  const giro = ((i * PHI) % 1 - .5) * .72;
  U[i] = (((a1 + Math.PI / 2 + TAU) % TAU) / TAU) * .96; // orden horario; el último punto despega antes de llegar a 100 %
  ANG0[i] = a1 + giro;
  RAD0[i] = 1.44 + Math.sqrt(((i * 97) % N) / N) * 1.38;
  ANG1[i] = a1;
  RAD1[i] = r1;
  FASE[i] = (i * 1.618) % TAU;
}

/* Buffers preasignados para cero basura por cuadro */
const E = new Float32Array(N), PX = new Float32Array(N), PY = new Float32Array(N), PR = new Float32Array(N), PC = new Uint8Array(N);

export function iniciaCarga({ destino = '', esAbrir = false, baseLista = Promise.resolve(), alTerminar = () => {}, alCerrar = () => {} } = {}) {
  const capa = document.getElementById('carga'), cv = document.getElementById('carga-lienzo');
  if (window.__cargaFin) { clearTimeout(window.__cargaFin); window.__cargaFin = 0; }
  const ahorraDatos = !!navigator.connection?.saveData;
  const esDivine = destino === 'divine';

  /* Sin pantalla de carga (movimiento reducido o volver con atrás): igual precarga el teatro en segundo plano */
  if (!capa || !cv || !raiz.classList.contains('cargando') || raiz.dataset.motion === 'reduce') {
    raiz.classList.remove('cargando', 'carga-viva', 'carga-sale');
    if (capa) capa.hidden = true;
    alTerminar();
    alCerrar();
    if (!ahorraDatos || esDivine) (window.requestIdleCallback || setTimeout)(() => precargaTeatro().catch(() => {}), { timeout: 1200 });
    return;
  }

  E.fill(0);
  const ctx = cv.getContext('2d');
  const numEl = capa.querySelector('.cg-num'), titulo = capa.querySelector('.cg-nombre'), estado = capa.querySelector('.cg-estado span');
  if (esAbrir && NOMBRE[destino] && titulo) titulo.textContent = t(NOMBRE[destino]);

  const ponTexto = (clave, datos) => {
    if (!estado) return;
    const s = t(clave, datos);
    if (estado.textContent !== s) estado.textContent = s;
  };
  if (esDivine) ponTexto('carga.teatro');
  else if (esAbrir && NOMBRE[destino]) ponTexto('carga.proyecto', { p: t(NOMBRE[destino]) });
  else ponTexto('carga.pagina');

  let W = 0, H = 0, dpr = 1, R0 = 140, maxR = 900, col = { f: '#B9E0F5', t: '#0B2A3A', q: '#123FC4', r: '#80A8BC' };
  function leeColores() {
    const s = getComputedStyle(raiz);
    const f = s.getPropertyValue('--fondo').trim() || '#B9E0F5';
    const ti = s.getPropertyValue('--tinta').trim() || '#0B2A3A';
    const q = s.getPropertyValue('--toque').trim() || '#123FC4';
    col = { f, t: ti, q, r: mezcla(f, ti, .24) };
  }
  function mide() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    R0 = limita(Math.min(W, H) * (W < 768 ? .285 : .24), 96, 204);
    maxR = Math.hypot(W / 2, H / 2) + 56;
    leeColores();
  }
  mide();
  addEventListener('resize', mide, { passive: true });

  /* Física continua basada en dt (misma suavidad a 60, 120 o 144 Hz) */
  let fase = 'carga', baseP = .06, teatroP = 0, meta = .08, visible = 0, vel = 0, baseHecha = false, listo = false;
  let antes = 0, reloj = 0, tSale = 0, duraSale = .94, solto = false, raf = 0, viva = false;
  const conTeatro = !ahorraDatos || esDivine;
  const calcula = () => Math.min(1, conTeatro ? baseP * .36 + teatroP * .64 : baseP);

  function pinta(ahora) {
    raf = 0;
    const dt = antes ? Math.min((ahora - antes) / 1000, 1 / 30) : 1 / 60; // tope de dt: un parseo pesado nunca hace saltar el anillo
    antes = ahora;
    reloj += dt;

    if (fase === 'carga') {
      const m = calcula();
      if (m > meta) meta = m;
      /* Mientras aún llegan datos, un avance mínimo muy suave evita que la aguja se clave en seco */
      const objetivo = listo ? 1 : Math.min(.94, Math.max(meta, visible + .035));
      /* Resorte crítico exacto con velocidad tope para que el giro siempre sea fluido incluso con caché */
      const w = 7.4, d = visible - objetivo, c = vel + w * d, ex = Math.exp(-w * dt);
      let nv = objetivo + (d + c * dt) * ex;
      vel = (vel - w * c * dt) * ex;
      const maxPaso = dt * (listo ? 1.55 : 1.05);
      if (nv - visible > maxPaso) { nv = visible + maxPaso; vel = maxPaso / dt; }
      visible = limita(nv, visible, 1);
      if (listo && visible >= .993) { visible = 1; vel = 0; }

      if (listo && visible >= 1 && reloj >= .72 && E[N - 1] > .82 && E[N - 2] > .82) {
        empiezaSalida(false);
      }
    }

    let portal = 0, inhala = 0, qAbrir = 0;
    if (fase === 'sale') {
      tSale += dt;
      const u = limita(tSale / duraSale);
      /* Inhalación suave que enlaza sin quiebre con la apertura circular */
      inhala = Math.sin(tramo(0, .36, u) * Math.PI); // 0 -> 1 en 0.18 -> vuelve suave a 0 en 0.36
      if (u >= .08 && !solto) { solto = true; alTerminar(); }
      if (u > .2) {
        qAbrir = (u - .2) / .8;
        portal = quinta(qAbrir) * maxR;
      }
      if (u >= 1) { cierraTodo(); return; }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;

    /* 1. Telón del color de la pantalla con apertura circular continua (even-odd) */
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    if (portal > .5) ctx.arc(cx, cy, portal, 0, TAU, true);
    ctx.fillStyle = col.f;
    ctx.fill('evenodd');

    /* 2. Anillo guía, 12 marcas en 2 lotes y arco real en --toque */
    const escNucleo = 1 - inhala * .11 + quinta(qAbrir) * .45;
    const rAnillo = R0 * escNucleo;
    const alfaAnillo = fase === 'sale' ? 1 - suave(tramo(0, .32, qAbrir)) : 1;
    if (alfaAnillo > .01) {
      ctx.globalAlpha = alfaAnillo * .5;
      ctx.strokeStyle = col.r;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rAnillo, 0, TAU);
      ctx.stroke();

      /* Marcas apagadas y encendidas agrupadas en dos únicos trazos */
      ctx.globalAlpha = alfaAnillo * .36; ctx.strokeStyle = col.r; ctx.lineWidth = 1; ctx.beginPath();
      for (let m = 0; m < 12; m++) {
        if (visible >= m / 12 + .015) continue;
        const a = -Math.PI / 2 + m * TAU / 12, ca = Math.cos(a), sa = Math.sin(a);
        ctx.moveTo(cx + ca * (rAnillo - 6), cy + sa * (rAnillo - 6));
        ctx.lineTo(cx + ca * (rAnillo - 2), cy + sa * (rAnillo - 2));
      }
      ctx.stroke();

      ctx.globalAlpha = alfaAnillo * .9; ctx.strokeStyle = col.q; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let m = 0; m < 12; m++) {
        if (visible < m / 12 + .015) continue;
        const a = -Math.PI / 2 + m * TAU / 12, ca = Math.cos(a), sa = Math.sin(a);
        ctx.moveTo(cx + ca * (rAnillo - 9), cy + sa * (rAnillo - 9));
        ctx.lineTo(cx + ca * (rAnillo - 2), cy + sa * (rAnillo - 2));
      }
      ctx.stroke();

      if (visible > .003) {
        const finA = -Math.PI / 2 + TAU * limita(visible);
        ctx.globalAlpha = alfaAnillo;
        ctx.strokeStyle = col.q;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, rAnillo, -Math.PI / 2, finA);
        ctx.stroke();

        if (fase === 'carga') {
          ctx.fillStyle = col.q;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(finA) * rAnillo, cy + Math.sin(finA) * rAnillo, 3.5, 0, TAU);
          ctx.fill();
        }
      }
    }

    /* 3. Aro limpio montado en el filo exacto del portal circular */
    if (portal > 1 && qAbrir < .99) {
      const aFilo = (1 - suave(tramo(.52, .99, qAbrir))) * .9;
      ctx.globalAlpha = aFilo;
      ctx.strokeStyle = col.q;
      ctx.lineWidth = mete(2.2, .5, qAbrir);
      ctx.beginPath();
      ctx.arc(cx, cy, portal, 0, TAU);
      ctx.stroke();

      ctx.globalAlpha = aFilo * .28;
      ctx.strokeStyle = col.t;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, portal + mete(8, 38, qAbrir), 0, TAU);
      ctx.stroke();
    }

    /* 4. Los 746 puntos con inercia individual (cada uno desliza suave a su órbita y acompaña el portal sin choques) */
    const pBase = fase === 'sale' ? 1 : visible;
    const sigue = 1 - Math.exp(-dt * (fase === 'sale' ? 16 : 9.2));
    const giro = reloj * .16;
    const rDotBase = W < 768 ? 1.55 : 1.9;
    const qMezcla = suave(tramo(0, .5, qAbrir));
    const encogeFin = 1 - suave(tramo(.64, .98, qAbrir));
    const alfaPts = fase === 'sale' ? 1 - suave(tramo(.62, .98, qAbrir)) : 1;

    let nVis = 0;
    if (alfaPts > .01) {
      for (let i = 0; i < N; i++) {
        const metaI = pBase >= U[i] ? 1 : 0;
        const e = E[i] += (metaI - E[i]) * sigue;
        const enVuelo = 4 * e * (1 - e); // brilla en --toque exactamente mientras el punto viaja hacia el anillo
        const pulso = Math.sin(reloj * 2.1 + FASE[i]) * (1 - e * .75) * .022;
        let a = mete(ANG0[i] + giro * .4, ANG1[i] + giro * .16, e);
        let r = R0 * mete(RAD0[i] + pulso, RAD1[i], e);

        if (fase === 'sale') {
          const rInhala = r * (1 - inhala * .11);
          if (qAbrir > 0) {
            /* Halo continuo justo por delante del borde del portal: sin colisión ni quiebres */
            const rHalo = portal + (RAD1[i] - .82) * R0 * 1.1 + quinta(qAbrir) * (64 + (i % 5) * 14);
            r = mete(rInhala, Math.max(rInhala, rHalo), qMezcla);
            a += qAbrir * .16 * ((i & 1) ? 1 : -1);
          } else {
            r = rInhala;
          }
        }

        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (x < -14 || x > W + 14 || y < -14 || y > H + 14) continue;
        const rad = rDotBase * mete(.64, 1.08, e) * (1 + enVuelo * .38) * encogeFin;
        if (rad < .3) continue;

        PX[nVis] = x; PY[nVis] = y; PR[nVis] = rad;
        PC[nVis] = enVuelo > .34 ? 2 : e > .45 ? 1 : 0;
        nVis++;
      }

      for (const [lote, color, alfa] of [[0, col.t, .22], [1, col.t, .82], [2, col.q, 1]]) {
        ctx.globalAlpha = alfa * alfaPts;
        ctx.fillStyle = color;
        ctx.beginPath();
        let hay = false;
        for (let k = 0; k < nVis; k++) {
          if (PC[k] !== lote) continue;
          hay = true;
          ctx.moveTo(PX[k] + PR[k], PY[k]);
          ctx.arc(PX[k], PY[k], PR[k], 0, TAU);
        }
        if (hay) ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (!viva) { viva = true; raiz.classList.add('carga-viva'); }
    if (numEl && fase === 'carga') {
      const n = Math.min(100, Math.round(visible * 100));
      const txt = n < 10 ? `0${n}` : String(n);
      if (numEl.textContent !== txt) numEl.textContent = txt;
    }

    raf = requestAnimationFrame(pinta);
  }

  function empiezaSalida(rapido) {
    if (fase !== 'carga') return;
    fase = 'sale';
    visible = 1; meta = 1;
    if (numEl) numEl.textContent = '100';
    tSale = 0;
    duraSale = rapido ? .5 : .94;
    clearTimeout(topeSeguro);
    escucha(false);
    raiz.classList.add('carga-sale');
    if (rapido && !solto) { solto = true; alTerminar(); }
  }

  function cierraTodo() {
    if (fase === 'fin') return;
    fase = 'fin';
    clearTimeout(topeSeguro);
    escucha(false);
    removeEventListener('resize', mide);
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (!solto) { solto = true; alTerminar(); }
    cv.width = cv.height = 0;
    raiz.classList.remove('cargando', 'carga-viva', 'carga-sale');
    capa.hidden = true;
    alCerrar();
  }

  /* Si la persona interactúa y lo básico ya cargó, abre de inmediato sin perder el gesto */
  const corta = () => { if (baseHecha && fase === 'carga') empiezaSalida(true); };
  const escucha = si => {
    const f = si ? addEventListener : removeEventListener, op = { capture: true, passive: true };
    f('pointerdown', corta, op); f('wheel', corta, op); f('keydown', corta, { capture: true });
  };
  escucha(true);

  const topeSeguro = setTimeout(() => { if (fase === 'carga') empiezaSalida(false); setTimeout(cierraTodo, 1200); }, 6000);
  raf = requestAnimationFrame(pinta);

  /* 1. Fuentes, escena destino y mapa de Antofagasta si corresponde */
  const fuentes = Promise.race([document.fonts.load('600 15px "Hanken Grotesk"').then(() => document.fonts.ready), espera(1100)]).catch(() => {});
  const mapa = !destino || destino === 'voybus' ? Promise.race([traeMapa().catch(() => {}), espera(1400)]) : Promise.resolve();
  let pasosBase = 0;
  const marcaBase = () => { pasosBase++; baseP = .1 + .9 * (pasosBase / 3); };
  const pBase = Promise.all([
    Promise.resolve(baseLista).catch(() => {}).finally(marcaBase),
    fuentes.finally(marcaBase),
    mapa.finally(marcaBase),
  ]).then(() => {
    baseP = 1; baseHecha = true;
    if (conTeatro && teatroP < .99) ponTexto('carga.teatro');
  });

  /* 2. Precarga real de la sala 3D de La Divine en BAJADOS (con tope para no trabar redes lentas) */
  const pTeatro = conTeatro
    ? Promise.race([
        precargaTeatro(p => { teatroP = p; }).then(() => { teatroP = 1; }),
        espera(esDivine ? 4000 : 2200),
      ])
    : Promise.resolve();

  Promise.all([pBase, pTeatro]).then(() => {
    baseP = 1; teatroP = 1; meta = 1; listo = true;
  });
}
