/* La canción de la demostración, escrita en código: acordes, arpegio, bajo y percusión suaves. Suena con WebAudio y pasa por los mismos diez filtros de Velo.
   nivel(f, s) calcula cuánto suena cada frecuencia en el segundo s sin encender el audio: con eso se dibuja la portada. */
import { BANDAS, CANCION, respuesta } from '../datos/velo.js';
const PULSO = 60 / 78, COMPAS = PULSO * 4, hz = n => 440 * 2 ** ((n - 69) / 12);
const ACORDES = [[45, 57, 64, 67, 71], [41, 57, 60, 64, 67], [48, 55, 60, 64, 71], [43, 55, 59, 62, 69]]; // La menor 9, Fa mayor 7, Do mayor 7, Sol 6/9: bajo y cuatro voces
const parte = s => s < 14 ? .35 : s < 64 ? .7 : s < 108 ? .85 : s < 160 ? 1 : s < 171 ? .45 : s < 240 ? .9 : Math.max(0, .5 * (1 - (s - 240) / 21)); // cuánta música hay en cada parte de la canción
/* Las notas de un compás: [frecuencia, segundo en que parte, cuánto dura, volumen, tipo] */
function compas(c) {
  const t0 = c * COMPAS, a = ACORDES[c % 4], q = parte(t0), v = []; if (t0 >= CANCION.dura - .1) return v;
  a.slice(1).forEach(n => v.push([hz(n), t0, COMPAS * 1.05, .11 * (.5 + q / 2), 'cama']));
  [1, 3, 2, 4, 3, 1, 4, 2].forEach((k, i) => { if (q > .3 && (q > .6 || i % 2 === 0)) v.push([hz(a[k] + 12), t0 + i * PULSO / 2, .9, .13 * q, 'punteo']); });
  if (q > .6) { v.push([hz(a[0]), t0, PULSO * 1.6, .34 * q, 'bajo'], [hz(a[0]), t0 + PULSO * 2.5, PULSO * 1.2, .28 * q, 'bajo']); v.push([52, t0, .22, .5 * q, 'bombo'], [52, t0 + PULSO * 2, .22, .42 * q, 'bombo']); }
  if (q > .8) for (let i = 0; i < 8; i++) v.push([9500, t0 + i * PULSO / 2, .07, (i % 2 ? .05 : .028) * q, 'plato']);
  return v;
}
const PARCIALES = { cama: [[1, 1], [2, .22], [3, .11], [5, .04]], punteo: [[1, 1], [2, .32], [3, .16], [4, .08], [6, .05], [9, .02]], bajo: [[1, 1], [2, .4], [3, .12]], bombo: [[1, 1], [1.6, .4]], plato: [[1, 1]] };
const forma = (tipo, d, dura) => d < 0 || d > dura + .25 ? 0 : tipo === 'cama' ? Math.min(1, d / .6) * Math.min(1, Math.max(0, (dura + .25 - d) / .5)) : tipo === 'plato' ? Math.exp(-d * 45) : tipo === 'bombo' ? Math.exp(-d * 14) : tipo === 'bajo' ? Math.exp(-d * 1.6) * Math.min(1, d / .01) : Math.exp(-d * 4.2) * Math.min(1, d / .005);
const guardado = new Map(), notas = c => { if (!guardado.has(c)) { if (guardado.size > 12) guardado.clear(); guardado.set(c, compas(c)); } return guardado.get(c); };
/* Volumen de la frecuencia f en el segundo s, de 0 a 1 (una escala de 48 dB). El ecualizador se suma aparte con respuesta(). */
export function nivel(f, s) {
  const c = Math.floor(s / COMPAS); let e = 1e-6;
  for (const k of [c - 1, c]) if (k >= 0) for (const [h, t0, dura, vol, tipo] of notas(k)) { const g = forma(tipo, s - t0, dura) * vol; if (g < .002) continue; for (const [m, p] of PARCIALES[tipo]) { const d = Math.log2(f / (h * m)) / (tipo === 'plato' ? .75 : .2); if (d > -3 && d < 3) e += (g * p) ** 2 * Math.exp(-d * d); } }
  return Math.max(0, Math.min(1, (10 * Math.log10(e) + 46) / 40));
}
/* El reproductor: suena desde donde se lo pidan y sigue al ecualizador */
export class Sonido {
  constructor() { this.cx = null; this.s = 0; this.t0 = 0; this.suena = false; this.bandas = Array(10).fill(0); this.pre = 0; }
  arma() {
    if (this.cx) return; const cx = this.cx = new (window.AudioContext || window.webkitAudioContext)(); this.entra = cx.createGain(); this.previo = cx.createGain(); this.volumen = cx.createGain(); this.volumen.gain.value = 0;
    this.filtros = BANDAS.map(f => { const b = cx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = Math.min(f, cx.sampleRate * .49); b.Q.value = 1; return b; });
    this.analiza = cx.createAnalyser(); this.analiza.fftSize = 4096; this.analiza.smoothingTimeConstant = .72; const tope = cx.createDynamicsCompressor(); tope.threshold.value = -4; tope.ratio.value = 12;
    [this.entra, this.previo, ...this.filtros, this.analiza, tope, this.volumen, cx.destination].reduce((a, b) => (a.connect(b), b)); this.datos = new Float32Array(this.analiza.frequencyBinCount);
    const r = this.ruido = cx.createBuffer(1, cx.sampleRate * .3, cx.sampleRate), d = r.getChannelData(0); let x = 7; for (let i = 0; i < d.length; i++) d[i] = ((x = (x * 16807) % 2147483647) / 2147483647) * 2 - 1; this.ecualiza(this.bandas, this.pre);
  }
  segundo() { return this.suena ? Math.min(CANCION.dura, this.s + this.cx.currentTime - this.t0) : this.s; }
  ecualiza(bandas, pre = 0) { this.bandas = [...bandas]; this.pre = pre; if (!this.cx) return; const t = this.cx.currentTime; bandas.forEach((g, i) => this.filtros[i].gain.setTargetAtTime(g, t, .02)); this.previo.gain.setTargetAtTime(10 ** (pre / 20), t, .02); }
  toca() { this.arma(); this.cx.resume(); if (this.suena) return; if (this.s >= CANCION.dura - .2) this.s = 0; this.suena = true; this.t0 = this.cx.currentTime + .06; this.hecho = Math.floor(this.s / COMPAS) - 1; this.bus = this.cx.createGain(); this.bus.connect(this.entra); this.volumen.gain.setTargetAtTime(.8, this.cx.currentTime, .05); this.programa(); this.reloj = setInterval(() => this.programa(), 400); }
  para() { if (!this.suena) return; this.s = this.segundo(); this.suena = false; clearInterval(this.reloj); const b = this.bus; this.volumen.gain.setTargetAtTime(0, this.cx.currentTime, .04); setTimeout(() => { b.disconnect(); if (!this.suena) this.cx.suspend(); }, 260); }
  salta(s) { const v = this.suena; if (v) { this.suena = false; clearInterval(this.reloj); const b = this.bus; b.gain.setTargetAtTime(0, this.cx.currentTime, .02); setTimeout(() => b.disconnect(), 200); } this.s = Math.max(0, Math.min(CANCION.dura, s)); if (v) this.toca(); }
  programa() { // deja escritas las notas del próximo compás y medio
    const cx = this.cx, s = this.segundo(); if (s >= CANCION.dura) { this.para(); this.s = CANCION.dura; this.alTerminar?.(); return; }
    while ((this.hecho + 1) * COMPAS < s + COMPAS * 1.5) { this.hecho++; if (this.hecho < 0) continue; for (const n of compas(this.hecho)) this.nota(n, s); }
  }
  nota([f, t, dura, vol, tipo], ya) {
    const cx = this.cx; let p = this.t0 + t - this.s, dentro = 0; if (p < cx.currentTime) { if (tipo !== 'cama' || t + dura < ya) return; dentro = cx.currentTime - p; p = cx.currentTime; }
    const g = cx.createGain(), fin = p + Math.max(.1, dura - dentro) + .3; g.connect(this.bus); g.gain.setValueAtTime(0, p);
    if (tipo === 'plato') { const s = cx.createBufferSource(), h = cx.createBiquadFilter(); s.buffer = this.ruido; h.type = 'highpass'; h.frequency.value = 7000; s.connect(h); h.connect(g); g.gain.setValueAtTime(vol, p); g.gain.exponentialRampToValueAtTime(.0004, p + .09); s.start(p); s.stop(p + .1); return; }
    const o = cx.createOscillator(), l = cx.createBiquadFilter(); l.type = 'lowpass'; o.type = tipo === 'bombo' ? 'sine' : 'triangle'; l.frequency.value = { cama: 1400, punteo: 5200, bajo: 700, bombo: 400 }[tipo]; o.connect(l); l.connect(g); o.frequency.setValueAtTime(f, p);
    if (tipo === 'cama') { o.detune.value = (f % 7) - 3; g.gain.linearRampToValueAtTime(vol, p + .6); g.gain.setValueAtTime(vol, Math.max(p + .6, fin - .6)); g.gain.linearRampToValueAtTime(0, fin); }
    else if (tipo === 'bombo') { o.frequency.setValueAtTime(130, p); o.frequency.exponentialRampToValueAtTime(48, p + .09); g.gain.linearRampToValueAtTime(vol, p + .004); g.gain.exponentialRampToValueAtTime(.0006, p + .26); }
    else { g.gain.linearRampToValueAtTime(vol, p + .008); g.gain.exponentialRampToValueAtTime(.0006, fin); }
    o.start(p); o.stop(fin + .02);
  }
  /* Lo que suena de verdad en cada frecuencia, ya con el ecualizador, en la misma escala que nivel() */
  mide(fs, sale) { this.analiza.getFloatFrequencyData(this.datos); const paso = this.cx.sampleRate / this.analiza.fftSize; fs.forEach((f, i) => { const a = Math.max(1, Math.floor(f / 1.1 / paso)), b = Math.max(a, Math.ceil(f * 1.1 / paso)); let m = -200; for (let k = a; k <= b && k < this.datos.length; k++) m = Math.max(m, this.datos[k]); sale[i] = Math.max(0, Math.min(1, (m + 78) / 60)); }); return sale; }
}
export { respuesta };
