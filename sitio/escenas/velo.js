/* Velo: cada columna es una frecuencia y cada punto son 1,5 dB del ecualizador. Con una canción cargada, las columnas muestran lo que suena. */
import { M, Resorte, quieto, limita, mete, tramo, suave } from '../motor.js';
import { pintaLinea, punteo } from '../viaje.js';
import { mano, golpe } from '../mano.js';
import { BANDAS, TOPE, AJUSTES } from '../datos/velo.js';
import { Sonido, respuesta } from './velo-sonido.js';
import { ACEPTA } from './velo-archivo.js';
import { hojaDe, dice, repite } from '../hoja.js';
import { t } from '../textos.js';

const n = 640, REPO = 'https://github.com/SinLeeke/velo', MAX_COL = 40; // 40 columnas de 16 en computador, 32 de 20 en celular
const avisa = (c, d) => dice('velo', c.slice(5), d);
const CORTO = BANDAS.map(f => f >= 1000 ? `${f / 1000}k` : String(f));
const LARGO = BANDAS.map(f => f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`);
const fmtDb = v => { const r = Math.round(limita(v, -TOPE, TOPE)); return r > 0 ? `+${r}` : r < 0 ? String(r) : '0'; };
const reloj = s => { const v = Math.max(0, Math.floor(s || 0)); return `${(v / 60) | 0}:${String(v % 60).padStart(2, '0')}`; };
const goma = v => { const a = Math.abs(v); if (a <= TOPE) return v; const e = a - TOPE; return Math.sign(v) * (TOPE + (e * 6 * .55) / (6 + .55 * e)); };

/* Cada perilla queda a la misma distancia horizontal, y las frecuencias interpolan en escala logarítmica debajo de su perilla */
function frecEn(u) {
  const p = u * 10 - .5;
  if (p <= 0) return BANDAS[0] * (BANDAS[1] / BANDAS[0]) ** p;
  if (p >= 9) return BANDAS[9] * (BANDAS[9] / BANDAS[8]) ** (p - 9);
  const i = p | 0, f = p - i;
  return BANDAS[i] * (BANDAS[i + 1] / BANDAS[i]) ** f;
}

const sonido = new Sonido();
const perillas = Array.from({ length: 10 }, () => new Resorte(0, .4, .94));
const colRes = Array.from({ length: MAX_COL }, () => new Resorte(.5, .52, .94));
const espectro = new Float32Array(MAX_COL), vivoBandas = new Float32Array(10);
/* La mano empuja las columnas como si tocara el sonido: suben al instante y caen con peso, cada vez más rápido. El punto más alto queda arriba y baja más lento, como en un medidor.
   Es solo lo que se ve: las bandas no cambian. sube y pico van en partes del alto; con la mano quieta vuelven a cero. */
const sube = new Float32Array(MAX_COL), cae = new Float32Array(MAX_COL), pico = new Float32Array(MAX_COL), caePico = new Float32Array(MAX_COL);
const EMPUJE = .22, PESO = 2.6, PESO_PICO = .75; let calla = 0;
function empuja(dt) { // devuelve si alguna columna sigue en el aire
  const cj = caja(), dx = cj.w / G.col, y = mano.y + mano.dy, y0 = Math.max(cj.y, Math.min(cj.y + cj.h, y)), ancho = M.celular ? 52 : 84, dentro = limita(1 - Math.abs(y - y0) / 40);
  calla = S.arrastra >= 0 ? .6 : Math.max(0, calla - dt); const f = calla || quieto() ? 0 : mano.f * mano.calma * dentro * limita(mano.v * 3 + mano.aprieta * .6) * (1 - S.modo.v), ondas = !calla && mano.ondas.length ? 1 - S.modo.v : 0; let vivo = false; // con una canción sonando, las columnas solo dicen lo que suena. Al mover una perilla, y justo después, solo su valor
  for (let c = 0; c < G.col; c++) {
    const s0 = sube[c], p0 = pico[c], x = cj.x + (c + .5) * dx, d = limita(1 - Math.abs(x - mano.x) / ancho), m = EMPUJE * Math.max(f * d * d * (3 - 2 * d), ondas ? ondas * .8 * golpe(x, y0) : 0);
    if (m > sube[c]) { sube[c] = m - sube[c] < .002 ? m : sube[c] + (m - sube[c]) * (1 - Math.exp(-dt / .05)); cae[c] = 0; } else if (sube[c]) { cae[c] += PESO * dt; sube[c] = Math.max(m, sube[c] - cae[c] * dt); }
    if (sube[c] >= pico[c]) { pico[c] = sube[c]; caePico[c] = 0; } else { caePico[c] += PESO_PICO * dt; pico[c] = Math.max(sube[c], pico[c] - caePico[c] * dt); }
    if (sube[c] !== s0 || pico[c] !== p0) vivo = true;
  }
  return vivo;
}
/* La curva es una cuerda sujeta en las perillas: al soltar una, vibra entre ellas y se apaga. En cada tramo que se aleja, la mitad */
const cuerda = new Resorte(0, .17, .2), SENO = Array.from({ length: 17 }, (_, q) => Math.sin(Math.PI * q / 16)); let suelta = 0, tomada = 0;
const vibra = i => cuerda.v ? cuerda.v * .5 ** (i < suelta ? suelta - 1 - i : i - suelta) : 0; // el tramo i va de la perilla i a la siguiente

const S = {
  tl: 0, corre: false, fase: 0, metas: Array(10).fill(0), pre: 0, preRes: new Resorte(0, .4),
  modo: new Resorte(0, .35), ajuste: 'plano', arrastra: -1, sobre: -1, foco: -1,
  tDice: 0, pendienteDice: null, buscando: false, tituloRaw: '', k: 0, reciente: 0,
};
let G = null, ui = null, marcoLista = false;

const preManual = m => -Math.min(8, m.reduce((s, v) => s + Math.max(0, v), 0) * .25);

/* Rótulos en caché: dibujar texto una sola vez evita caídas de cuadros en celular */
const ROTULOS = new Map();
function rotula(c, txt, px, color, halo) {
  const clave = `${txt}|${px}|${color}|${halo}`; let q = ROTULOS.get(clave);
  if (!q) {
    if (ROTULOS.size > 140) ROTULOS.clear();
    const e = document.createElement('canvas'), g = e.getContext('2d');
    const fuente = `600 ${px}px Figtree, "Hanken Grotesk", sans-serif`;
    g.font = fuente; const w = Math.ceil(g.measureText(txt).width) + 12, h = Math.ceil(px * 1.65);
    e.width = w * 2; e.height = h * 2; g.scale(2, 2); g.font = fuente;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (halo) { g.lineWidth = 5.5; g.strokeStyle = halo; g.strokeText(txt, w / 2, h / 2); }
    g.fillStyle = color; g.fillText(txt, w / 2, h / 2);
    ROTULOS.set(clave, q = { e, w, h });
  }
  c.drawImage(q.e, -q.w / 2, -q.h / 2, q.w, q.h);
}
document.fonts?.addEventListener('loadingdone', () => { ROTULOS.clear(); M.pide(); });
M.alCambiar.add(() => { ROTULOS.clear(); });

/* Geometría interpolada entre la portada (k = 0) y el proyecto abierto (k = 1) */
function mideAbierto() {
  if (!G) return;
  const cel = M.celular, bajo = !cel && M.alto <= 500; // bajo: el teléfono acostado
  const top1 = cel || bajo ? 64 : Math.max(120, (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cab')) || 72) + 52);
  const hojaAsoma = bajo ? 24 : cel ? 128 : 144;
  const pRect = ui?.panel?.offsetHeight || (cel ? 220 : 188);
  const bot1 = M.alto - hojaAsoma - pRect - (cel ? 12 : 20);
  const w1 = cel ? M.ancho - 24 : Math.min(1120, M.ancho - Math.max(96, M.ancho * .12));
  G.abierto = { x: (M.ancho - w1) / 2, y: top1 + 20, w: Math.max(200, w1), h: Math.max(bajo ? 100 : 136, bot1 - top1 - 28) };
}
function caja(k = S.k) {
  const p = G.portada, a = G.abierto;
  return { x: mete(p.x, a.x, k), y: mete(p.y, a.y, k), w: mete(p.w, a.w, k), h: mete(p.h, a.h, k) };
}
const posPerilla = (i, c = caja(), v = perillas[i].v) => [c.x + (i + .5) / 10 * c.w, c.y + (.5 - v / (2 * TOPE)) * c.h];

const radio = () => mete(M.celular ? 6.5 : 8, M.celular ? 8 : 9.5, S.k);

function ubicaInputs() {
  if (!ui || S.k < .4) return;
  const c = caja(1);
  ui.bandas.forEach((inp, i) => {
    const [x, y] = posPerilla(i, c, perillas[i].v);
    const lx = Math.round(limita(x - 22, 0, Math.max(0, M.ancho - 44))), ly = Math.round(limita(y - 22, 0, Math.max(0, M.alto - 44)));
    inp.style.transform = `translate(${lx}px,${ly}px)`;
  });
}

function sincronizaUI() {
  if (!ui) return;
  ui.bandas.forEach((inp, i) => {
    const v = String(Math.round(S.metas[i]));
    if (inp.value !== v) inp.value = v;
    inp.setAttribute('aria-label', t('velo.demo.banda', { f: LARGO[i] }));
    inp.setAttribute('aria-valuetext', `${fmtDb(S.metas[i])} dB`);
  });
  ui.ajustes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ajuste === S.ajuste)));
  const hay = !!sonido.propia;
  ui.panel.classList.toggle('con-cancion', hay);
  ui.canta.hidden = !hay;
  ui.sim.hidden = hay;
  ui.tuyaTxt.textContent = t(hay ? 'velo.demo.otra' : 'velo.demo.tuya');
  ui.nota.textContent = t(hay ? 'velo.demo.tuyaSuena' : 'velo.demo.tuyaNota');
  if (hay) {
    ui.titulo.textContent = S.tituloRaw || t('velo.demo.sinTitulo');
    ui.suena.setAttribute('aria-label', t(sonido.suena ? 'velo.demo.pausa' : 'velo.demo.suena'));
    ui.icoPlay.toggleAttribute('hidden', sonido.suena); // en un svg, .hidden no hace nada
    ui.icoPausa.toggleAttribute('hidden', !sonido.suena);
    ui.avance.max = String(sonido.dura || 0);
    ui.total.textContent = reloj(sonido.dura);
    actualizaAvance(sonido.segundo());
  }
  mideAbierto();
  ubicaInputs();
}

function actualizaAvance(seg) {
  if (!ui || !sonido.propia) return;
  const d = sonido.dura || 1, s = limita(seg, 0, d);
  if (!S.buscando) ui.avance.value = String(Math.round(s * 100) / 100);
  const v = S.buscando ? +ui.avance.value : s;
  ui.va.textContent = reloj(v);
  ui.avance.style.setProperty('--va', `${(limita(v / d) * 100).toFixed(1)}%`);
}

function diceBanda(i, db, inmediato = false) {
  const ahora = performance.now();
  const datos = { f: LARGO[i], d: fmtDb(db) };
  if (inmediato || ahora - S.tDice >= 250) {
    S.tDice = ahora; S.pendienteDice = null;
    avisa('velo.e.banda', datos);
  } else S.pendienteDice = datos;
}

function aplicaAjuste(id, instantaneo = quieto(), anuncia = true) {
  const a = AJUSTES.find(x => x[0] === id); if (!a) return;
  S.corre = false; S.ajuste = id; S.pre = a[1]; S.metas = [...a[2]];
  S.preRes.meta = S.pre; if (instantaneo) S.preRes.fija(S.pre);
  perillas.forEach((p, i) => {
    p.w = 2 * Math.PI / .38; p.z = .94;
    instantaneo ? p.fija(S.metas[i]) : (p.meta = S.metas[i]);
  });
  if (instantaneo && G) {
    for (let c = 0; c < G.col; c++) colRes[c].fija(limita(.5 + respuesta(G.fs[c], S.metas) / (2 * TOPE)));
  }
  sonido.ecualiza(S.metas, S.pre);
  if (anuncia && !sonido.suena) avisa('velo.e.ajuste', { a: t(`velo.demo.a.${id}`) });
  sincronizaUI(); M.pide();
}

function mueveBanda(i, db, { visual = db, instantaneo = quieto(), anuncia = true, velocidad = 0 } = {}) {
  S.corre = false; S.ajuste = '';
  const limpio = limita(db, -TOPE, TOPE);
  S.metas[i] = limpio; S.pre = preManual(S.metas); S.preRes.meta = S.pre;
  const p = perillas[i];
  if (instantaneo) {
    p.fija(limpio);
    if (G) for (let c = 0; c < G.col; c++) colRes[c].fija(limita(.5 + respuesta(G.fs[c], S.metas) / (2 * TOPE)));
  } else if (S.arrastra === i) {
    p.fija(visual);
  } else {
    p.w = 2 * Math.PI / .34; p.z = velocidad ? .82 : .94;
    p.vel = velocidad; p.meta = limpio;
  }
  sonido.ecualiza(S.metas, S.pre);
  if (anuncia) diceBanda(i, limpio, S.arrastra !== i);
  sincronizaUI(); M.pide();
}

function quitaCancion(silencio = false) {
  const habia = !!sonido.propia;
  sonido.quita(); S.tituloRaw = ''; S.buscando = false;
  S.modo.meta = 0; if (quieto()) S.modo.fija(0);
  if (habia && !silencio) avisa('velo.e.fin');
  sincronizaUI(); M.pide();
}

sonido.alTerminar = () => {
  S.modo.meta = 0; if (quieto()) S.modo.fija(0);
  avisa('velo.e.pausa');
  sincronizaUI(); M.pide();
};

/* Curva cúbica monótona por las 10 perillas: nunca inventa rebotes falsos cuando varias bandas vecinas valen lo mismo. Devuelve sus puntos en px. */
function curva(pts, xIzq, xDer) {
  const m = pts.length, dx = [], sec = [], tg = new Float32Array(m);
  for (let i = 0; i < m - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0] || 1; sec[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  tg[0] = sec[0]; tg[m - 1] = sec[m - 2];
  for (let i = 1; i < m - 1; i++) tg[i] = sec[i - 1] * sec[i] <= 0 ? 0 : (sec[i - 1] + sec[i]) / 2;
  for (let i = 0; i < m - 1; i++) {
    if (!sec[i]) { tg[i] = tg[i + 1] = 0; continue; }
    const a = tg[i] / sec[i], b = tg[i + 1] / sec[i], h = Math.hypot(a, b);
    if (h > 3) { const s = 3 / h; tg[i] = s * a * sec[i]; tg[i + 1] = s * b * sec[i]; }
  }
  const p = [xIzq, pts[0][1], pts[0][0], pts[0][1]];
  for (let i = 0; i < m - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], d = dx[i] / 3, onda = vibra(i);
    for (let q = 1; q <= 16; q++) { const e = q / 16, z = 1 - e; p.push(x0 + (x1 - x0) * e, SENO[q % 16] * onda + z * z * z * y0 + 3 * z * z * e * (y0 + tg[i] * d) + 3 * z * e * e * (y1 - tg[i + 1] * d) + e * e * e * y1); }
  }
  p.push(xDer, pts[m - 1][1]); return p;
}

/* ---------- arrastre directo de perillas en portada y proyecto abierto ---------- */
const seccionTop = () => document.querySelector('#velo')?.getBoundingClientRect().top || 0;
function cercaPerilla(vx, vy) {
  if (!G) return -1;
  const py = M.abierta === 'velo' ? vy : vy - seccionTop(), c = caja();
  const rx = Math.max(22, c.w / 20), ry = 26;
  let mejor = -1, dMin = 1e9;
  for (let i = 0; i < 10; i++) {
    const [kx, ky] = posPerilla(i, c), dx = Math.abs(vx - kx), dy = Math.abs(py - ky);
    if (dx <= rx && dy <= ry) { const d = Math.hypot(dx, dy); if (d < dMin) { dMin = d; mejor = i; } }
  }
  return mejor;
}

function enlazaArrastre(el, enAbierto) {
  let g = null;
  const valido = e => enAbierto ? M.abierta === 'velo' && !e.target.closest('.ve-panel,#volver,button,a,input') : !M.abierta;
  const aDb = (py, c) => ((c.y + c.h / 2) - py) / (c.h / 2 || 1) * TOPE;

  el.addEventListener('pointerdown', e => {
    if (!valido(e) || e.button) return;
    const i = cercaPerilla(e.clientX, e.clientY); if (i < 0) return;
    const py = enAbierto ? e.clientY : e.clientY - seccionTop(), c = caja(), [, ky] = posPerilla(i, c);
    g = { id: e.pointerId, i, x0: e.clientX, y0: e.clientY, offset: ky - py, activo: e.pointerType === 'mouse', raton: e.pointerType === 'mouse', hist: [[e.timeStamp, perillas[i].v]] };
    if (g.activo) {
      el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing';
      S.arrastra = i; tomada = perillas[i].v; S.corre = false;
      perillas.forEach((p, j) => { if (j !== i) p.meta = S.metas[j] = limita(p.v, -TOPE, TOPE); });
      diceBanda(i, perillas[i].v, true); M.pide();
    }
  });

  /* En celular, solo frena el scroll si el dedo partió sobre una perilla y va en vertical; el resto del marco desplaza la página */
  el.addEventListener('touchmove', e => {
    if (!g) return;
    const t0 = [...e.changedTouches].find(x => x.identifier === g.id) || e.touches[0]; if (!t0) return;
    const dx = t0.clientX - g.x0, dy = t0.clientY - g.y0;
    if (!g.activo) {
      if (Math.hypot(dx, dy) >= 10 && Math.abs(dx) > Math.abs(dy) * 1.35) { g = null; return; }
      if (Math.abs(dy) >= Math.abs(dx) * .7) e.preventDefault();
    } else e.preventDefault();
  }, { passive: false });

  el.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) {
      if (e.pointerType === 'mouse' && valido(e)) {
        const i = cercaPerilla(e.clientX, e.clientY);
        if (enAbierto) el.style.cursor = i >= 0 ? 'grab' : '';
        if (i !== S.sobre) { S.sobre = i; M.pide(); }
      }
      return;
    }
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.activo) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.35) { g = null; return; }
      g.activo = true; el.setPointerCapture(e.pointerId);
      const pyNow = enAbierto ? e.clientY : e.clientY - seccionTop(), [, kyNow] = posPerilla(g.i);
      g.offset = kyNow - pyNow; S.arrastra = g.i; tomada = perillas[g.i].v; S.corre = false;
      perillas.forEach((p, j) => { if (j !== g.i) p.meta = S.metas[j] = limita(p.v, -TOPE, TOPE); });
    }
    const py = (enAbierto ? e.clientY : e.clientY - seccionTop()) + g.offset, c = caja();
    const raw = aDb(py, c), vis = goma(raw);
    S.reciente = performance.now();
    mueveBanda(g.i, raw, { visual: vis, instantaneo: false, anuncia: true });
    g.hist.push([e.timeStamp, vis]); if (g.hist.length > 6) g.hist.shift();
  });

  const fin = e => {
    if (!g || e.pointerId !== g.id) return;
    const { i, activo, hist } = g; g = null; el.style.cursor = '';
    if (!activo) return;
    S.arrastra = -1; S.reciente = performance.now();
    const [t0, v0] = hist[0], [t1, v1] = hist[hist.length - 1], dt = (e.timeStamp - t0) / 1000;
    const reciente = e.timeStamp - t1 < 120 && dt > .01 && dt < .3 && !quieto();
    const vel = reciente ? limita((v1 - v0) / dt, -90, 90) : 0;
    const destino = limita(perillas[i].v + vel * .11, -TOPE, TOPE), corrida = perillas[i].v - tomada;
    if (!quieto() && Math.abs(corrida) > .5) { suelta = i; cuerda.vel = -Math.sign(corrida) * cuerda.w * limita(Math.abs(corrida) / 5, .4, 1) * 6; } // sigue hacia donde iba la mano
    mueveBanda(i, destino, { velocidad: vel, anuncia: true });
  };
  el.addEventListener('pointerup', fin);
  el.addEventListener('pointercancel', fin);
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && S.sobre >= 0 && !g) { S.sobre = -1; M.pide(); } });
}

/* ---------- escena ---------- */
const escena = {
  id: 'velo', reacciona: true, n, contada: false, nombre: () => t('velo.nombre'),
  mide() {
    const m = this.marco, cel = M.celular, col = cel ? 32 : 40, fil = n / col;
    const px0 = cel ? 8 : 20, top0 = 28, bot0 = 6;
    const portada = { x: m.x + px0, y: m.y + top0, w: Math.max(120, m.w - 2 * px0), h: Math.max(120, m.h - top0 - bot0) };
    const fs = Array.from({ length: col }, (_, i) => frecEn((i + .5) / col));
    G = { col, fil, portada, abierto: portada, fs };
    mideAbierto();
    S.k = limita(M.k.v);
    if (!marcoLista) {
      const elMarco = document.querySelector('#velo .marco');
      if (elMarco) { marcoLista = true; enlazaArrastre(elMarco, false); }
    }
    if (S.ajuste && !sonido.suena && !S.corre && this.contada && S.ajuste !== 'rock') {
      avisa('velo.e.ajuste', { a: t(`velo.demo.a.${S.ajuste}`) });
    }
    sincronizaUI();
  },
  arranca() {
    S.tl = 0; S.corre = true; S.fase = 0; S.ajuste = 'plano'; S.pre = 0; S.preRes.meta = 0;
    S.metas.fill(0); perillas.forEach(p => { p.w = 2 * Math.PI / .4; p.z = .94; p.meta = 0; });
    sonido.ecualiza(S.metas, 0); avisa('velo.e.listo'); sincronizaUI();
  },
  final() {
    S.tl = 99; S.corre = false; S.fase = 3;
    const rock = AJUSTES[3]; S.ajuste = 'rock'; S.pre = rock[1]; S.preRes.fija(S.pre); S.metas = [...rock[2]];
    perillas.forEach((p, i) => p.fija(S.metas[i]));
    if (G) for (let c = 0; c < G.col; c++) colRes[c].fija(limita(.5 + respuesta(G.fs[c], S.metas) / (2 * TOPE)));
    sonido.ecualiza(S.metas, S.pre); avisa('velo.e.fin'); sincronizaUI();
  },
  pausa() {},
  avanza(dt, kk) {
    S.k = kk; let vivo = false;
    if (S.corre) {
      S.tl += dt; vivo = true;
      /* Acto 2: suben los graves en barrido orgánico de izquierda a derecha */
      if (S.tl >= .95 && S.fase < 1) { S.fase = 1; S.ajuste = 'graves'; S.pre = AJUSTES[1][1]; S.preRes.meta = S.pre; avisa('velo.e.sube'); sincronizaUI(); }
      if (S.fase === 1) {
        const g = AJUSTES[1][2];
        for (let i = 0; i < 10; i++) {
          const t0 = .95 + (i / 9) ** .78 * .92;
          if (S.tl >= t0 && S.metas[i] !== g[i]) { S.metas[i] = perillas[i].meta = g[i]; }
        }
      }
      /* Acto 3: pasa al ajuste Rock y queda asentado en una ola pareja */
      if (S.tl >= 3.15 && S.fase < 2) {
        S.fase = 2; S.ajuste = 'rock'; S.pre = AJUSTES[3][1]; S.preRes.meta = S.pre;
        avisa('velo.e.ajuste', { a: t('velo.demo.a.rock') }); sincronizaUI();
      }
      if (S.fase === 2) {
        const r = AJUSTES[3][2];
        for (let i = 0; i < 10; i++) {
          const t0 = 3.15 + (i / 9) ** .85 * .42;
          if (S.tl >= t0 && S.metas[i] !== r[i]) { S.metas[i] = perillas[i].meta = r[i]; }
        }
      }
      if (S.tl >= 4.85 && S.fase < 3) { S.fase = 3; S.corre = false; avisa('velo.e.fin'); sincronizaUI(); }
    }

    for (let i = 0; i < 10; i++) {
      if (S.arrastra !== i && perillas[i].paso(dt, .001)) vivo = true;
      vivoBandas[i] = limita(perillas[i].v, -TOPE, TOPE);
    }
    if (S.preRes.paso(dt, .002)) vivo = true;
    if (quieto()) cuerda.fija(0); else if (cuerda.paso(dt, .05)) vivo = true;
    if (G && empuja(dt)) M.pide(); // el cuadro se pide aparte: si dijera que la historia sigue, el motor botaría las parejas ya buscadas

    const sonando = sonido.suena && !!sonido.propia;
    S.modo.meta = sonando ? 1 : 0;
    if (quieto()) S.modo.fija(S.modo.meta); else if (S.modo.paso(dt, .001)) vivo = true;
    if (sonando && G) { sonido.mide(G.fs, espectro); actualizaAvance(sonido.segundo()); vivo = true; }

    if (G) {
      const m = S.modo.v, respRapida = S.arrastra >= 0 ? 2 * Math.PI / .1 : sonando ? 2 * Math.PI / .14 : 2 * Math.PI / .52;
      for (let c = 0; c < G.col; c++) {
        const vEq = limita(.5 + respuesta(G.fs[c], vivoBandas) / (2 * TOPE));
        const meta = mete(vEq, espectro[c] || 0, m);
        const r = colRes[c]; r.w = respRapida; r.meta = meta;
        if (quieto() && !sonando) r.fija(meta); else if (r.paso(dt, .0012)) vivo = true;
      }
    }

    if (S.pendienteDice && performance.now() - S.tDice >= 250) {
      S.tDice = performance.now(); avisa('velo.e.banda', S.pendienteDice); S.pendienteDice = null;
    }
    if (S.k > .4 && vivo) ubicaInputs();
    return vivo;
  },
  puntos(b, fin) {
    const { col, fil, fs } = G, c = caja(fin ? 0 : S.k), dx = c.w / col, dy = c.h / fil;
    const rOn = Math.min(dx * .37, dy * .38), rOff = rOn * .66;
    const bandasFin = AJUSTES[3][2], m = fin ? 0 : S.modo.v, mitad = fil / 2;
    for (let j = 0; j < col; j++) {
      const u = fin ? limita(.5 + respuesta(fs[j], bandasFin) / (2 * TOPE)) : colRes[j].v;
      const arriba = fin ? 0 : sube[j], alto = fin ? 0 : pico[j], v = limita(u + arriba) * fil, vp = limita(u + alto) * fil - 1, suelto = limita((alto - arriba) * fil), cx = c.x + (j + .5) * dx;
      for (let f = 0; f < fil; f++) {
        const i = j * fil + f; let lleno = limita(v - f); if (suelto) lleno = Math.max(lleno, suelto * limita(1 - Math.abs(vp - f)));
        b.x[i] = cx; b.y[i] = c.y + (fil - f - .5) * dy;
        b.r[i] = mete(rOff, rOn, lleno);
        b.a[i] = mete(.08, 1, lleno);
        const esToque = m > .5 ? (f >= mitad || f >= v - 1.35) : f >= mitad;
        b.c[i] = lleno > .28 && esToque ? 1 : 0;
      }
    }
  },
  /* Los materiales que comparte: la curva, la línea de 0 dB, las 10 perillas y el campo donde están las columnas */
  lineas() {
    const cj = caja(), y = Math.round(cj.y + cj.h / 2) + .5, { fondo, tinta, toque } = M.color, pts = Array.from({ length: 10 }, (_, i) => posPerilla(i, cj)), r = radio();
    return [{ p: [cj.x, y, cj.x + cj.w, y], g: 1, c: tinta, a: .3, s: 1 }, { p: curva(pts, cj.x, cj.x + cj.w), g: mete(2.25, 2.75, S.k), c: toque, a: 1, h: mete(5, 6, S.k), ch: fondo, s: 1 },
      ...pts.map(([x, py]) => ({ p: punteo(x, py), g: 2 * r - 2.75, c: toque, a: 1, h: 2 * r + 2.75, ch: fondo, s: 1, en: 1 }))]; // las perillas van en la curva
  },
  piezas() { return [{ id: 'campo', ...caja(), r: 0, f: null, b: null, a: 1 }]; },
  encima(c, a, viaja) {
    if (!G) return;
    const cj = caja(), yMid = Math.round(cj.y + cj.h / 2) + .5, { fondo, tinta, toque } = M.color;
    /* Línea fina de 0 dB */
    c.save();
    const lineas = viaja ? [] : this.lineas(); if (!viaja) pintaLinea(c, lineas[0], a);

    if (S.k > .55 && !M.celular && cj.x > 52) {
      const opEsc = tramo(.55, 1, S.k) * .68;
      [['+12', cj.y + 4], ['0 dB', yMid], ['−12', cj.y + cj.h - 4]].forEach(([txt, py]) => {
        c.save(); c.translate(cj.x - 24, py); c.globalAlpha = a * opEsc; rotula(c, txt, 12, tinta, fondo); c.restore();
      });
    }

    /* Curva continua del ecualizador y las 10 perillas con su frecuencia */
    const pts = Array.from({ length: 10 }, (_, i) => posPerilla(i, cj));
    if (!viaja) pintaLinea(c, lineas[1], a);

    const rBase = radio(), pxTxt = M.celular ? 11 : 13;
    for (let i = 0; i < 10; i++) {
      const [kx, ky] = pts[i], act = i === S.arrastra || i === S.foco, hov = i === S.sobre;
      const r = rBase * (act ? 1.26 : hov ? 1.14 : 1);
      if (i === S.foco) {
        c.globalAlpha = a; c.strokeStyle = fondo; c.lineWidth = 5;
        c.beginPath(); c.arc(kx, ky, r + 5, 0, 6.2832); c.stroke();
        c.strokeStyle = toque; c.lineWidth = 2.5; c.stroke();
      }
      if (!viaja) { c.globalAlpha = a; c.fillStyle = toque; c.strokeStyle = fondo; c.lineWidth = 2.75; c.beginPath(); c.arc(kx, ky, r, 0, 6.2832); c.fill(); c.stroke(); }
      if (act) {
        c.fillStyle = fondo; c.beginPath(); c.arc(kx, ky, r * .36, 0, 6.2832); c.fill();
      }
      c.save(); c.translate(kx, ky - r - (M.celular ? 10 : 12)); c.globalAlpha = a * (act || hov ? 1 : .9);
      rotula(c, CORTO[i], pxTxt, act ? toque : tinta, fondo); c.restore();

      if (act) {
        c.save(); c.translate(kx, Math.min(cj.y + cj.h + 14, ky + r + 14)); c.globalAlpha = a;
        rotula(c, `${fmtDb(S.metas[i])} dB`, pxTxt, toque, fondo); c.restore();
      }
    }
    c.restore();
  },
  toca(x, y) { return performance.now() - S.reciente < 180 || cercaPerilla(x, y) >= 0; },
  sobre(x, y) {
    const i = cercaPerilla(x, y);
    if (i !== S.sobre) { S.sobre = i; M.pide(); }
    const elMarco = document.querySelector('#velo .marco');
    if (elMarco && S.arrastra < 0) elMarco.style.cursor = i >= 0 ? 'grab' : '';
    return i >= 0 || this.dentro(x, y);
  },
  dentro(x, y) { const m = this.marco; return x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h; },

  monta({ ventana, hoja }) {
    const icoSubir = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V4m0 0L6.5 7.5M10 4l3.5 3.5M4 13.5v1.5a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-1.5"/></svg>';
    const icoPlay = '<svg data-ico-play viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.5 15.5 10l-9 5.5z"/></svg>';
    const icoPausa = '<svg data-ico-pausa viewBox="0 0 20 20" aria-hidden="true" hidden><path d="M6 4.5h3v11H6zm5 0h3v11h-3z"/></svg>';
    const icoQuitar = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

    ventana.innerHTML = `<div class="ve-bandas" data-control role="group" data-t-aria="velo.demo.ecualizador">${BANDAS.map((_, i) => `<input type="range" min="-12" max="12" step="1" value="${Math.round(S.metas[i])}" data-banda="${i}">`).join('')}</div>
      <div class="ve-panel" data-control data-solido>
        <div class="ve-ajustes" role="group" data-t-aria="velo.demo.ajustes">${AJUSTES.map(([id]) => `<button type="button" data-ajuste="${id}" aria-pressed="${id === S.ajuste}" data-t="velo.demo.a.${id}"></button>`).join('')}</div>
        <div class="ve-canta" hidden>
          <button type="button" class="ve-suena" data-ve="suena">${icoPlay}${icoPausa}</button>
          <div class="ve-pista">
            <p class="ve-titulo"></p>
            <div class="ve-barra"><span class="ve-tiempo" data-ve-va>0:00</span><input type="range" id="ve-avance" min="0" max="0" step="0.01" value="0" data-t-aria="velo.demo.avance"><span class="ve-tiempo" data-ve-total>0:00</span></div>
          </div>
          <button type="button" class="ve-quitar" data-ve="quitar" data-t-aria="velo.demo.quitar">${icoQuitar}<span data-t="velo.demo.quitar"></span></button>
        </div>
        <div class="ve-carga">
          <button type="button" class="ve-tuya" data-ve="tuya">${icoSubir}<span data-ve-tuya-txt data-t="velo.demo.tuya"></span></button>
          <input type="file" id="ve-archivo" accept="${ACEPTA}" class="oculto" tabindex="-1" aria-hidden="true">
          <p class="t5 ve-nota" data-ve-nota data-t="velo.demo.tuyaNota"></p>
        </div>
        <p class="estado"><span data-estado="velo" aria-live="polite"></span> <span data-ve-sim data-t="velo.simulada"></span></p>
      </div>`;

    hoja.innerHTML = hojaDe('velo', { capturas: ['ahora', 'inicio', 'claro', 'ecualizador'], ancho: 1200, alto: 750, dato: `${REPO}/blob/main/crates/player/src/eq.rs`, repo: REPO, extra: [['bajar', `${REPO}/releases/latest`]] });

    ui = {
      panel: ventana.querySelector('.ve-panel'),
      bandas: [...ventana.querySelectorAll('input[data-banda]')],
      ajustes: [...ventana.querySelectorAll('[data-ajuste]')],
      canta: ventana.querySelector('.ve-canta'),
      suena: ventana.querySelector('[data-ve=suena]'),
      icoPlay: ventana.querySelector('[data-ico-play]'),
      icoPausa: ventana.querySelector('[data-ico-pausa]'),
      titulo: ventana.querySelector('.ve-titulo'),
      avance: ventana.querySelector('#ve-avance'),
      va: ventana.querySelector('[data-ve-va]'),
      total: ventana.querySelector('[data-ve-total]'),
      quitar: ventana.querySelector('[data-ve=quitar]'),
      tuya: ventana.querySelector('[data-ve=tuya]'),
      tuyaTxt: ventana.querySelector('[data-ve-tuya-txt]'),
      archivo: ventana.querySelector('#ve-archivo'),
      nota: ventana.querySelector('[data-ve-nota]'),
      sim: ventana.querySelector('[data-ve-sim]'),
    };

    M.traduce(ventana); M.traduce(hoja); repite(); sincronizaUI();

    ui.ajustes.forEach(b => { b.onclick = () => aplicaAjuste(b.dataset.ajuste); });

    ui.bandas.forEach((inp, i) => {
      inp.onfocus = () => { S.foco = i; M.pide(); };
      inp.onblur = () => { if (S.foco === i) { S.foco = -1; M.pide(); } };
      inp.onkeydown = e => {
        const salto = { ArrowUp: 2, ArrowRight: 2, ArrowDown: -2, ArrowLeft: -2, PageUp: 4, PageDown: -4 }[e.key];
        if (salto) { e.preventDefault(); mueveBanda(i, S.metas[i] + (e.shiftKey ? Math.sign(salto) : salto)); }
        else if (e.key === 'Home') { e.preventDefault(); mueveBanda(i, -TOPE); }
        else if (e.key === 'End') { e.preventDefault(); mueveBanda(i, TOPE); }
      };
      inp.oninput = () => mueveBanda(i, +inp.value);
    });

    ui.tuya.onclick = () => ui.archivo.click();
    ui.archivo.onchange = async () => {
      const arch = ui.archivo.files?.[0]; ui.archivo.value = '';
      if (!arch) return;
      avisa('velo.no.abriendo');
      try {
        const nombre = await sonido.carga(arch);
        S.tituloRaw = nombre;
        const titulo = S.tituloRaw || t('velo.demo.sinTitulo');
        if (navigator.mediaSession && window.MediaMetadata) {
          navigator.mediaSession.metadata = new MediaMetadata({ title: titulo });
        }
        sonido.ecualiza(S.metas, S.pre);
        sonido.toca();
        S.modo.meta = sonido.suena ? 1 : 0; if (quieto()) S.modo.fija(S.modo.meta);
        sincronizaUI();
        avisa(sonido.suena ? 'velo.e.suena' : 'velo.no.lista', { c: titulo });
        M.pide();
      } catch (err) {
        if (err?.clave && err.clave !== 'otra') avisa(`velo.no.${err.clave}`);
        sincronizaUI();
      }
    };

    ui.suena.onclick = () => {
      if (!sonido.propia) return;
      if (sonido.suena) { sonido.para(); avisa('velo.e.pausa'); }
      else { sonido.toca(); avisa('velo.e.suena', { c: S.tituloRaw || t('velo.demo.sinTitulo') }); }
      S.modo.meta = sonido.suena ? 1 : 0; if (quieto()) S.modo.fija(S.modo.meta);
      sincronizaUI(); M.pide();
    };

    ui.avance.addEventListener('pointerdown', () => { S.buscando = true; });
    const sueltaAvance = () => { if (!S.buscando) return; S.buscando = false; sonido.salta(+ui.avance.value); actualizaAvance(sonido.segundo()); M.pide(); };
    ui.avance.addEventListener('pointerup', sueltaAvance);
    ui.avance.addEventListener('pointercancel', sueltaAvance);
    ui.avance.oninput = () => actualizaAvance(+ui.avance.value);
    ui.avance.onchange = () => { S.buscando = false; sonido.salta(+ui.avance.value); actualizaAvance(sonido.segundo()); M.pide(); };

    ui.quitar.onclick = () => quitaCancion(false);

    const vEl = document.querySelector('#ventana');
    if (vEl && !vEl.dataset.velo) { vEl.dataset.velo = '1'; enlazaArrastre(vEl, true); }
  },
  alAbrir() { S.sobre = -1; sincronizaUI(); ubicaInputs(); },
  abre(q) { S.k = q; if (!M.abierta && sonido.propia) quitaCancion(true); if (q > .4) ubicaInputs(); },
  alCerrar() { S.sobre = -1; S.foco = -1; S.arrastra = -1; quitaCancion(true); },
};
export default escena;
