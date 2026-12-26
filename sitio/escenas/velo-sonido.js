/* La canción de la demostración, escrita en código: guitarra limpia con chorus y un poco desafinada, bajo, batería seca y una melodía. Es original.
   Suena con WebAudio y pasa por los mismos diez filtros de Velo. También toca la canción que cargue quien visita (velo-archivo.js).
   nivel(f, s) calcula cuánto suena cada frecuencia en el segundo s sin encender el audio: con eso se dibuja la portada. */
import { BANDAS, CANCION, respuesta } from '../datos/velo.js';
import { revisa, suelta } from './velo-archivo.js';
const PULSO = 60 / 78, COMPAS = PULSO * 4, hz = n => 440 * 2 ** ((n - 69) / 12);
const ESTROFA = [[36, 55, 59, 64, 67], [40, 55, 59, 62, 67], [41, 57, 60, 64, 67], [41, 56, 60, 62, 67]]; // Do maj7, Mi m7, Fa maj9, Fa m6: bajo y cuatro cuerdas
const CORO = [[45, 55, 60, 64, 67], [38, 54, 60, 64, 69], [38, 57, 60, 64, 65], [43, 53, 59, 64, 69]]; // La m7, Re 9, Re m9, Sol 13
const RASGUEO = [[0, 1.4, 1], [1.5, .9, .62], [2.5, .9, .8], [3.5, .5, .5]]; // pulso, cuánto dura y fuerza
const MELODIA = { estrofa: [[[76, 0, 1.5], [79, 1.5, .5], [71, 2, 2]], [[74, .5, 1], [71, 1.5, 2]], [[72, 0, .5], [76, .5, .5], [81, 1, 1.5], [79, 2.5, 1.5]], [[74, 0, 1], [72, 1, .5], [68, 1.5, 2]]], coro: [[[72, 0, 1], [76, 1, 1], [79, 2, 2]], [[78, 0, 1.5], [76, 1.5, .5], [74, 2, 2]], [[77, 0, 1], [76, 1, .5], [72, 1.5, 2]], [[71, 0, 1], [74, 1, 1], [76, 2, 2]]] };
const parte = s => s < 14 ? .5 : s < 64 ? .75 : s < 108 ? .9 : s < 160 ? 1 : s < 171 ? .5 : s < 240 ? .95 : Math.max(0, .6 * (1 - (s - 240) / 21)); // cuánta música hay en cada parte de la canción
const canta = s => s < 12 || (s > 63 && s < 107) || (s > 158 && s < 170) || s > 222 ? 1 : s >= 107 && s <= 158 ? .55 : 0; // la melodía deja espacio a la letra
/* Las notas de un compás: [frecuencia, segundo en que parte, cuánto dura, volumen, tipo] */
function compas(c) {
  const t0 = c * COMPAS, coro = t0 >= 107 && t0 < 158, a = (coro ? CORO : ESTROFA)[c % 4], q = parte(t0), m = canta(t0), v = []; if (t0 >= CANCION.dura - .1) return v;
  const cae = p => t0 + p * PULSO + (p % 1 ? .022 : 0); // los contratiempos llegan un poco tarde
  RASGUEO.forEach(([p, d, w], k) => { if (q > .55 || k % 2 === 0) { const cuerdas = a.slice(1); if (k % 2) cuerdas.reverse(); cuerdas.forEach((n, i) => v.push([hz(n), cae(p) + i * .016, d * PULSO, .4 * w * (.5 + q / 2), 'guitarra'])); } });
  if (m) MELODIA[coro ? 'coro' : 'estrofa'][c % 4].forEach(([n, p, d]) => v.push([hz(n), cae(p), d * PULSO, .42 * m * (.6 + q * .4), 'solo']));
  if (q > .55) v.push([hz(a[0]), t0, PULSO * 1.4, .62 * q, 'bajo'], [hz(a[0] + 7), cae(1.5), PULSO * .9, .42 * q, 'bajo'], [hz(a[0]), cae(2.5), PULSO * 1.3, .54 * q, 'bajo']);
  if (q > .7) { v.push([52, t0, .22, .5 * q, 'bombo'], [52, cae(2.5), .2, .4 * q, 'bombo']); [1, 3].forEach(p => v.push([210, t0 + p * PULSO + .008, .16, .2 * q, 'caja'])); for (let i = 0; i < 8; i++) v.push([9500, cae(i / 2), .06, (i % 2 ? .026 : .05) * q, 'plato']); }
  return v;
}
const PARCIALES = { guitarra: [[1, 1], [2, .5], [3, .3], [4, .16], [6, .09], [9, .05], [14, .025]], solo: [[1, 1], [2, .4], [3, .22], [5, .08], [8, .03]], bajo: [[1, 1], [2, .45], [3, .16]], bombo: [[1, 1], [1.6, .4]], caja: [[1, 1], [6, .35], [16, .3], [40, .2]], plato: [[1, 1]] }, ANCHO = { plato: .75, caja: .6 };
const CAE = { guitarra: 2.2, solo: 1.5, bajo: 1.6, bombo: 14, caja: 16, plato: 45 }, forma = (tipo, d, dura) => d < 0 || d > dura + .25 ? 0 : Math.exp(-d * CAE[tipo]) * Math.min(1, d / .005) * Math.min(1, (dura + .25 - d) / .12);
const guardado = new Map(), notas = c => { if (!guardado.has(c)) { if (guardado.size > 12) guardado.clear(); guardado.set(c, compas(c)); } return guardado.get(c); };
/* Volumen de la frecuencia f en el segundo s, de 0 a 1 (una escala de 40 dB). El ecualizador se suma aparte con respuesta(). */
export function nivel(f, s) {
  const c = Math.floor(s / COMPAS); let e = 1e-6;
  for (const k of [c - 1, c]) if (k >= 0) for (const [h, t0, dura, vol, tipo] of notas(k)) { const g = forma(tipo, s - t0, dura) * vol; if (g < .002) continue; for (const [m, p] of PARCIALES[tipo]) { const d = Math.log2(f / (h * m)) / (ANCHO[tipo] || .2); if (d > -3 && d < 3) e += (g * p) ** 2 * Math.exp(-d * d); } }
  return Math.max(0, Math.min(1, (10 * Math.log10(e) + 46) / 40));
}
/* Una cuerda pulsada (Karplus-Strong): un golpe de ruido que da vueltas y se va apagando. b apaga los agudos y t es cuánto tarda en callarse. */
function cuerda(cx, f, { b, t, suave }) {
  const fs = cx.sampleRate, n = Math.floor(fs * Math.min(3, t)), buf = cx.createBuffer(1, n, fs), y = buf.getChannelData(0), d = fs / f - b, k = Math.floor(d), r = d - k, p = 10 ** (-3 / (f * t)), h = [p * (1 - b) * (1 - r), p * ((1 - b) * r + b * (1 - r)), p * b * r]; let x = Math.round(f * 13) + 1, lp = 0, max = 0;
  for (let i = 0; i < n; i++) { let v = 0; if (i <= k) { x = (x * 16807) % 2147483647; lp += ((x / 2147483647) * 2 - 1 - lp) * suave; v = lp * Math.sin(Math.PI * i / (k + 1)); } y[i] = v + (i > k + 1 ? h[0] * y[i - k] + h[1] * y[i - k - 1] + h[2] * y[i - k - 2] : 0); max = Math.max(max, Math.abs(y[i])); }
  for (let i = 0; i < n; i++) y[i] /= max; return buf;
}
const CUERDAS = { guitarra: { b: .28, t: 2.6, suave: .55 }, solo: { b: .2, t: 3, suave: .4 }, bajo: { b: .45, t: 2.8, suave: .12 } };
/* El reproductor: suena desde donde se lo pidan y sigue al ecualizador. Toca la canción de demostración o, después de carga(archivo), la de la persona. */
export class Sonido {
  constructor(cx = null) { this.cx = null; this.dado = cx; this.s = 0; this.t0 = 0; this.suena = false; this.bandas = Array(10).fill(0); this.pre = 0; this.propia = null; this.turno = 0; }
  get dura() { return this.propia ? this.propia.dura : CANCION.dura; }
  arma() {
    if (this.cx) return; const cx = this.cx = this.dado || new (window.AudioContext || window.webkitAudioContext)(), pasa = (...n) => n.reduce((a, b) => (a.connect(b), b)), gana = v => { const g = cx.createGain(); g.gain.value = v; return g; }, onda = (f, ...a) => { const o = cx.createOscillator(); o.frequency.value = f; for (const [v, q] of a) pasa(o, gana(v)).connect(q); o.start(); };
    this.entra = gana(1); this.demo = gana(1.7); this.demo.connect(this.entra); this.previo = gana(1); this.volumen = gana(0); this.analiza = cx.createAnalyser(); this.analiza.fftSize = 4096; this.analiza.smoothingTimeConstant = .72;
    this.filtros = BANDAS.map(f => { const b = cx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = Math.min(f, cx.sampleRate * .49); b.Q.value = 1; return b; });
    const tope = cx.createDynamicsCompressor(); tope.threshold.value = -4; tope.ratio.value = 12; pasa(this.entra, this.previo, ...this.filtros, this.analiza, tope, this.volumen, cx.destination); this.datos = new Float32Array(this.analiza.frequencyBinCount);
    this.guitarras = gana(1); pasa(this.guitarras, gana(.62)).connect(this.demo); for (const [seg, lado, f] of [[.013, -.8, .73], [.019, .8, .91]]) { const r = cx.createDelay(.05), l = cx.createStereoPanner(); r.delayTime.value = seg; l.pan.value = lado; onda(f, [.0022, r.delayTime]); pasa(this.guitarras, r, l, gana(.5), this.demo); } // el chorus: dos copias que se atrasan y adelantan
    this.cinta = gana(1); onda(.55, [.0042, this.cinta]); onda(5.2, [.0011, this.cinta]); // la afinación se mece como una cinta vieja
    const pieza = cx.createConvolver(), eco = cx.createBuffer(2, cx.sampleRate * .9, cx.sampleRate); let x = 7; const azar = () => ((x = (x * 16807) % 2147483647) / 2147483647) * 2 - 1; for (let l = 0; l < 2; l++) { const d = eco.getChannelData(l); for (let i = 0; i < d.length; i++) d[i] = azar() * Math.exp(-i / cx.sampleRate * 6.5); } pieza.buffer = eco; pasa(this.guitarras, gana(.16), pieza, this.demo);
    this.ruido = cx.createBuffer(1, cx.sampleRate * .3, cx.sampleRate); const d = this.ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = azar(); this.cuerdas = new Map(); this.ecualiza(this.bandas, this.pre);
  }
  /* Abre un archivo de la persona. Entrega su nombre o falla con .clave (ver revisa). Si mientras tanto se pide otra cosa, falla con 'otra'. */
  async carga(archivo) {
    const turno = ++this.turno, p = await revisa(archivo); if (turno !== this.turno) { suelta(p); throw Object.assign(new Error('otra'), { clave: 'otra' }); }
    this.vacia(); this.arma(); p.nodo = this.cx.createMediaElementSource(p.el); p.nodo.connect(this.entra); p.el.onended = () => this.termina(); p.el.onerror = () => this.termina(); this.propia = p; this.s = 0; return p.nombre;
  }
  /* Suelta la canción de la persona y vuelve a la de demostración */
  quita() { this.turno++; this.vacia(); this.s = 0; }
  vacia() { this.para(); const p = this.propia; if (!p) return; this.propia = null; p.nodo.disconnect(); suelta(p); }
  termina() { this.para(); this.s = this.dura; this.alTerminar?.(); }
  segundo() { return !this.suena ? this.s : this.propia ? this.propia.el.currentTime : Math.max(this.s, Math.min(CANCION.dura, this.s + this.cx.currentTime - this.t0)); }
  ecualiza(bandas, pre = 0) { this.bandas = [...bandas]; this.pre = pre; if (!this.cx) return; const t = this.cx.currentTime; bandas.forEach((g, i) => this.filtros[i].gain.setTargetAtTime(g, t, .02)); this.previo.gain.setTargetAtTime(10 ** (pre / 20), t, .02); }
  toca() {
    this.arma(); if (!this.dado) this.cx.resume(); if (this.suena) return; if (this.s >= this.dura - .2) this.s = 0; this.suena = true; this.volumen.gain.setTargetAtTime(.52, this.cx.currentTime, .05);
    if (this.propia) { const { el } = this.propia; if (Math.abs(el.currentTime - this.s) > .05) el.currentTime = this.s; el.play().catch(() => { if (this.propia?.el === el && this.suena && el.paused) this.termina(); }); return; }
    this.t0 = this.cx.currentTime + .06; this.hecho = Math.floor(this.s / COMPAS) - 1; this.bus = this.cx.createGain(); this.bus.connect(this.demo); this.eco = this.cx.createGain(); this.eco.connect(this.guitarras); this.programa(); if (!this.dado) this.reloj = setInterval(() => this.programa(), 400);
  }
  para() { if (!this.suena) return; this.s = this.segundo(); this.suena = false; this.volumen.gain.setTargetAtTime(0, this.cx.currentTime, .04); const calla = this.corta(); setTimeout(() => { calla(); if (!this.suena) this.cx.suspend(); }, 260); }
  corta() { if (this.propia) { const { el } = this.propia; return () => { if (!this.suena || this.propia?.el !== el) el.pause(); }; } clearInterval(this.reloj); const b = [this.bus, this.eco]; return () => b.forEach(n => n.disconnect()); }
  salta(s) { s = Math.max(0, Math.min(this.dura, s)); if (this.propia) { this.s = s; this.propia.el.currentTime = s; return; } const v = this.suena; if (v) { this.suena = false; const calla = this.corta(); [this.bus, this.eco].forEach(b => b.gain.setTargetAtTime(0, this.cx.currentTime, .02)); setTimeout(calla, 200); } this.s = s; if (v) this.toca(); }
  programa(hasta = COMPAS * 1.5) { // deja escritas las notas del próximo compás y medio
    const s = this.segundo(); if (s >= CANCION.dura) { this.termina(); return; }
    while ((this.hecho + 1) * COMPAS < s + hasta) { this.hecho++; if (this.hecho < 0) continue; for (const n of compas(this.hecho)) this.nota(n, s); }
  }
  nota([f, t, dura, vol, tipo], ya) {
    const cx = this.cx, g = cx.createGain(); let p = this.t0 + t - this.s; if (t < ya - .01) return; p = Math.max(p, cx.currentTime); const fin = p + dura;
    if (tipo === 'bombo') { const o = cx.createOscillator(); o.frequency.setValueAtTime(130, p); o.frequency.exponentialRampToValueAtTime(48, p + .09); g.gain.setValueAtTime(vol, p); g.gain.exponentialRampToValueAtTime(.0006, p + .26); o.connect(g); g.connect(this.bus); o.start(p); o.stop(p + .3); return; }
    const s = cx.createBufferSource();
    if (tipo === 'plato' || tipo === 'caja') { const h = cx.createBiquadFilter(), c = tipo === 'caja'; s.buffer = this.ruido; h.type = c ? 'bandpass' : 'highpass'; h.frequency.value = c ? 1900 : 7000; h.Q.value = c ? .5 : .7; s.connect(h); h.connect(g); g.connect(this.bus); g.gain.setValueAtTime(vol * (c ? 1.6 : 1), p); g.gain.exponentialRampToValueAtTime(.0004, p + (c ? .15 : .08)); s.start(p); s.stop(p + .18); if (c) { const o = cx.createOscillator(), k = cx.createGain(); o.frequency.setValueAtTime(230, p); o.frequency.exponentialRampToValueAtTime(170, p + .06); k.gain.setValueAtTime(vol, p); k.gain.exponentialRampToValueAtTime(.0005, p + .11); o.connect(k); k.connect(this.bus); o.start(p); o.stop(p + .13); } return; }
    const clave = tipo + Math.round(f * 10); if (!this.cuerdas.has(clave)) this.cuerdas.set(clave, cuerda(cx, f, CUERDAS[tipo])); s.buffer = this.cuerdas.get(clave); if (tipo === 'bajo') g.connect(this.bus); else { this.cinta.connect(s.playbackRate); g.connect(this.eco); }
    if (tipo === 'solo') { s.playbackRate.setValueAtTime(.972, p); s.playbackRate.linearRampToValueAtTime(1, p + .07); } // cada nota de la melodía llega desde un poco más abajo
    s.connect(g); g.gain.setValueAtTime(vol, p); g.gain.setValueAtTime(vol, Math.max(p, fin)); g.gain.linearRampToValueAtTime(0, fin + .12); s.start(p); s.stop(fin + .15);
  }
  /* Lo que suena de verdad en cada frecuencia, ya con el ecualizador, en la misma escala que nivel() */
  mide(fs, sale) { this.analiza.getFloatFrequencyData(this.datos); const paso = this.cx.sampleRate / this.analiza.fftSize; fs.forEach((f, i) => { const a = Math.max(1, Math.floor(f / 1.1 / paso)), b = Math.max(a, Math.ceil(f * 1.1 / paso)); let m = -200; for (let k = a; k <= b && k < this.datos.length; k++) m = Math.max(m, this.datos[k]); sale[i] = Math.max(0, Math.min(1, (m + 69) / 33)); }); return sale; }
}
export { respuesta };
