/* Pantalla de carga inicial y en direcciones directas (#divine, #abrir-divine, etc.).
   746 puntos (los mismos del portafolio) se condensan desde el campo en un anillo de precisión al ritmo real de carga,
   se comprimen al 100 % y abren una apertura circular limpia que revela la página en vivo. */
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
const sale = k => 1 - (1 - k) ** 3;
const mete = (a, b, k) => a + (b - a) * k;
const curva = x => { // cubic-bezier(.65, 0, .35, 1)
  if (x <= 0) return 0; if (x >= 1) return 1;
  let u = x;
  for (let i = 0; i < 4; i++) { const v = 1 - u, bx = 3 * v * v * u * .65 + 3 * v * u * u * .35 + u * u * u, dx = 3 * v * v * .65 - 1.8 * v * u + 1.95 * u * u; u = limita(u - (bx - x) / (dx || 1)); }
  return u * u * (3 - 2 * u);
};

/* Geometría determinista de los 746 puntos: afuera en espiral áurea, adentro en 5 anillos concéntricos de precisión */
const ANILLOS = 5;
const U = new Float32Array(N), ANG0 = new Float32Array(N), RAD0 = new Float32Array(N), ANG1 = new Float32Array(N), RAD1 = new Float32Array(N), FASE = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const frac = i / N, banda = i % ANILLOS, paso = Math.floor(i / ANILLOS), enBanda = Math.floor((N - 1 - banda) / ANILLOS) + 1;
  const a1 = -Math.PI / 2 + (paso / enBanda) * TAU + (banda % 2) * (Math.PI / enBanda);
  const r1 = 1 + (banda - 1.4) * .058; // 5 anillos apretados sobre el radio R0
  const a0 = a1 + ((i * PHI) % 1 - .5) * .9;
  const r0 = 1.38 + Math.sqrt(((i * 97) % N) / N) * 1.42;
  U[i] = frac;
  ANG0[i] = a0; RAD0[i] = r0;
  ANG1[i] = a1; RAD1[i] = r1;
  FASE[i] = (i * 1.7) % TAU;
}

export function iniciaCarga({ destino = '', esAbrir = false, baseLista = Promise.resolve(), alTerminar = () => {} } = {}) {
  const capa = document.getElementById('carga'), cv = document.getElementById('carga-lienzo');
  if (window.__cargaFin) { clearTimeout(window.__cargaFin); window.__cargaFin = 0; }
  const ahorraDatos = !!navigator.connection?.saveData;
  const esDivine = destino === 'divine';

  /* Sin pantalla de carga (movimiento reducido o volver con atrás): igual precarga el teatro en segundo plano */
  if (!capa || !cv || !raiz.classList.contains('cargando') || raiz.dataset.motion === 'reduce') {
    raiz.classList.remove('cargando', 'carga-viva', 'carga-sale');
    if (capa) capa.hidden = true;
    alTerminar();
    if (!ahorraDatos || esDivine) (window.requestIdleCallback || setTimeout)(() => precargaTeatro().catch(() => {}), { timeout: 1200 });
    return;
  }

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

  /* Colores vivos de la pantalla destino */
  let W = 0, H = 0, dpr = 1, R0 = 140, maxR = 900, col = { f: '#B9E0F5', t: '#0B2A3A', q: '#123FC4', r: '#80A8BC' };
  function leeColores() {
    const s = getComputedStyle(raiz);
    const f = s.getPropertyValue('--fondo').trim() || '#B9E0F5';
    const ti = s.getPropertyValue('--tinta').trim() || '#0B2A3A';
    const q = s.getPropertyValue('--toque').trim() || '#123FC4';
    col = { f, t: ti, q, r: mezcla(f, ti, .24), m: mezcla(f, ti, .46) };
  }
  function mide() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    R0 = limita(Math.min(W, H) * (W < 768 ? .29 : .245), 96, 206);
    maxR = Math.hypot(W / 2, H / 2) + 48;
    leeColores();
  }
  mide();
  addEventListener('resize', mide, { passive: true });

  /* Estado del bucle: 'carga' -> 'sale' (compresión + apertura circular del portal) -> 'fin' */
  let fase = 'carga', baseP = .1, teatroP = 0, meta = .1, visible = .02, baseHecha = false, listo = false;
  let t0 = performance.now(), tSale = 0, duraSale = .92, solto = false, raf = 0, viva = false;
  const conTeatro = !ahorraDatos || esDivine;
  const calcula = () => Math.min(1, conTeatro ? baseP * .38 + teatroP * .62 : baseP);

  function pinta(ahora) {
    raf = 0;
    const tSeg = (ahora - t0) / 1000;
    if (fase === 'carga') {
      const m = calcula();
      if (m > meta) meta = m;
      /* Velocidad acotada para que la ola recorra el círculo de forma legible incluso con caché local */
      const paso = Math.min(meta - visible, Math.max(.008, (meta - visible) * .14));
      visible = Math.min(meta, visible + Math.max(0, paso));
      if (listo && meta >= .999 && visible >= .994 && tSeg >= .78) {
        empiezaSalida(ahora, false);
      }
    }

    let portal = 0, comp = 0, exp = 0;
    if (fase === 'sale') {
      const u = limita((ahora - tSale) / 1000 / duraSale);
      const tComp = .26; // primer cuarto: cierre + inhalación elástica hacia el centro
      if (u < tComp) {
        comp = Math.sin(u / tComp * Math.PI * .5);
      } else {
        if (!solto) { solto = true; alTerminar(); }
        const q = (u - tComp) / (1 - tComp);
        const e = curva(q);
        comp = 1 - sale(tramo(0, .28, q));
        portal = e * maxR;
        exp = e;
      }
      if (u >= 1) { cierraTodo(); return; }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;

    /* 1. Telón del color de la pantalla con apertura circular central (even-odd) revelando la página real */
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    if (portal > .5) ctx.arc(cx, cy, portal, 0, TAU, true);
    ctx.fillStyle = col.f;
    ctx.fill('evenodd');

    /* 2. Anillo guía, marcas de precisión y arco de progreso real */
    const escNucleo = 1 - comp * .15 + exp * .65;
    const rAnillo = R0 * escNucleo;
    const alfaAnillo = fase === 'sale' ? 1 - suave(tramo(.05, .36, exp)) : 1;
    if (alfaAnillo > .01) {
      ctx.globalAlpha = alfaAnillo * .55;
      ctx.strokeStyle = col.r;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rAnillo, 0, TAU);
      ctx.stroke();

      /* 12 marcas radiales que se encienden al pasar la carga */
      for (let m = 0; m < 12; m++) {
        const a = -Math.PI / 2 + m * TAU / 12, encendido = visible >= m / 12 + .02;
        const rA = rAnillo - (encendido ? 9 : 6), rB = rAnillo - 2;
        ctx.globalAlpha = alfaAnillo * (encendido ? .9 : .38);
        ctx.strokeStyle = encendido ? col.q : col.r;
        ctx.lineWidth = encendido ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rA, cy + Math.sin(a) * rA);
        ctx.lineTo(cx + Math.cos(a) * rB, cy + Math.sin(a) * rB);
        ctx.stroke();
      }

      /* Arco principal en --toque */
      if (visible > .005) {
        const finA = -Math.PI / 2 + TAU * limita(visible);
        ctx.globalAlpha = alfaAnillo;
        ctx.strokeStyle = col.q;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, rAnillo, -Math.PI / 2, finA);
        ctx.stroke();

        /* Punta del arco */
        if (fase === 'carga') {
          ctx.fillStyle = col.q;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(finA) * rAnillo, cy + Math.sin(finA) * rAnillo, 3.6, 0, TAU);
          ctx.fill();
        }
      }
    }

    /* 3. Aro vivo en el filo exacto del portal circular que se abre hacia la página */
    if (portal > 1 && exp < .98) {
      const aFilo = (1 - suave(tramo(.45, .98, exp))) * .92;
      ctx.globalAlpha = aFilo;
      ctx.strokeStyle = col.q;
      ctx.lineWidth = mete(2.6, .6, exp);
      ctx.beginPath();
      ctx.arc(cx, cy, portal, 0, TAU);
      ctx.stroke();

      /* Segundo aro tenue en tinta que sigue de cerca al portal */
      ctx.globalAlpha = aFilo * .35;
      ctx.strokeStyle = col.t;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, portal + mete(10, 42, exp), 0, TAU);
      ctx.stroke();
    }

    /* 4. Los 746 puntos: se condensan de la periferia al anillo y luego cabalgan la onda expansiva hacia afuera */
    const pBase = fase === 'sale' ? 1 : visible;
    const giro = tSeg * .18;
    const rDotBase = W < 768 ? 1.55 : 1.95;

    /* Trazamos en tres lotes por color/opacidad para mantener 120 fps */
    const tenue = [], firme = [], toque = [];
    for (let i = 0; i < N; i++) {
      const u = U[i];
      const entra = suave(tramo(u - .12, u + .02, pBase));
      const frente = fase === 'carga' ? Math.exp(-(((pBase - u) / .048) ** 2)) : Math.exp(-((exp / .34) ** 2)) * (i % 5 === 0 ? .85 : 0);
      const pulso = Math.sin(tSeg * 2.4 + FASE[i]) * (1 - entra * .6) * .025;
      let a = mete(ANG0[i] + giro * .45, ANG1[i] + giro * .18, entra);
      let r = R0 * mete(RAD0[i] + pulso, RAD1[i], entra);

      if (fase === 'sale') {
        r *= 1 - comp * .16;
        if (exp > 0) {
          /* Los puntos aceleran con el portal y se abren en abanico más allá de los bordes */
          const empuje = Math.max(0, portal + (RAD1[i] - .86) * R0 * 1.45 - r);
          r += empuje * .92 + exp * exp * maxR * (.18 + (i % 7) * .045);
          a += exp * .22 * ((i & 1) ? 1 : -1);
        }
      }

      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (x < -16 || x > W + 16 || y < -16 || y > H + 16) continue;
      const rad = rDotBase * mete(.62, 1.12, entra) * (1 + frente * .45) * (1 - suave(tramo(.55, .96, exp)));
      if (rad < .3) continue;

      if (frente > .38) toque.push(x, y, rad);
      else if (entra > .55) firme.push(x, y, rad);
      else tenue.push(x, y, rad);
    }

    const alfaPts = fase === 'sale' ? 1 - suave(tramo(.6, .98, exp)) : 1;
    if (tenue.length && alfaPts > .01) {
      ctx.globalAlpha = .24 * alfaPts; ctx.fillStyle = col.t; ctx.beginPath();
      for (let i = 0; i < tenue.length; i += 3) { ctx.moveTo(tenue[i] + tenue[i + 2], tenue[i + 1]); ctx.arc(tenue[i], tenue[i + 1], tenue[i + 2], 0, TAU); }
      ctx.fill();
    }
    if (firme.length && alfaPts > .01) {
      ctx.globalAlpha = .82 * alfaPts; ctx.fillStyle = col.t; ctx.beginPath();
      for (let i = 0; i < firme.length; i += 3) { ctx.moveTo(firme[i] + firme[i + 2], firme[i + 1]); ctx.arc(firme[i], firme[i + 1], firme[i + 2], 0, TAU); }
      ctx.fill();
    }
    if (toque.length && alfaPts > .01) {
      ctx.globalAlpha = alfaPts; ctx.fillStyle = col.q; ctx.beginPath();
      for (let i = 0; i < toque.length; i += 3) { ctx.moveTo(toque[i] + toque[i + 2], toque[i + 1]); ctx.arc(toque[i], toque[i + 1], toque[i + 2], 0, TAU); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!viva) { viva = true; raiz.classList.add('carga-viva'); }
    if (numEl && fase === 'carga') {
      const n = Math.min(100, Math.round(visible * 100));
      const txt = n < 10 ? `0${n}` : String(n);
      if (numEl.textContent !== txt) numEl.textContent = txt;
    }

    raf = requestAnimationFrame(pinta);
  }

  function empiezaSalida(ahora, rapido) {
    if (fase !== 'carga') return;
    fase = 'sale';
    visible = 1; meta = 1;
    if (numEl) numEl.textContent = '100';
    tSale = ahora;
    duraSale = rapido ? .48 : .92;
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
  }

  /* Si la persona interactúa y lo básico ya cargó, dispara la apertura rápida sin perder el gesto */
  const corta = () => { if (baseHecha && fase === 'carga') empiezaSalida(performance.now(), true); };
  const escucha = si => {
    const f = si ? addEventListener : removeEventListener, op = { capture: true, passive: true };
    f('pointerdown', corta, op); f('wheel', corta, op); f('keydown', corta, { capture: true });
  };
  escucha(true);

  const topeSeguro = setTimeout(() => { if (fase === 'carga') empiezaSalida(performance.now(), false); setTimeout(cierraTodo, 1100); }, 5800);
  raf = requestAnimationFrame(pinta);

  /* 1. Fuentes, escena destino y mapa de Antofagasta si corresponde */
  const fuentes = Promise.race([document.fonts.load('600 15px "Hanken Grotesk"').then(() => document.fonts.ready), espera(1100)]).catch(() => {});
  const mapa = !destino || destino === 'voybus' ? Promise.race([traeMapa().catch(() => {}), espera(1400)]) : Promise.resolve();
  let pasosBase = 0;
  const marcaBase = () => { pasosBase++; baseP = .12 + .88 * (pasosBase / 3); };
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
