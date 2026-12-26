/* El sonido de Velo. La página no trae ninguna canción: solo suena la que cargue quien visita (velo-archivo.js), y pasa por los mismos diez filtros del programa. */
import { BANDAS, respuesta } from '../datos/velo.js';
import { revisa, suelta } from './velo-archivo.js';
export class Sonido {
  constructor() { this.cx = null; this.s = 0; this.suena = false; this.bandas = Array(10).fill(0); this.pre = 0; this.propia = null; this.turno = 0; }
  get dura() { return this.propia?.dura || 0; }
  arma() {
    if (this.cx) return; const cx = this.cx = new (window.AudioContext || window.webkitAudioContext)(); this.entra = cx.createGain(); this.previo = cx.createGain(); this.volumen = cx.createGain(); this.volumen.gain.value = 0;
    this.filtros = BANDAS.map(f => { const b = cx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = Math.min(f, cx.sampleRate * .49); b.Q.value = 1; return b; });
    this.analiza = cx.createAnalyser(); this.analiza.fftSize = 4096; this.analiza.smoothingTimeConstant = .72; const tope = cx.createDynamicsCompressor(); tope.threshold.value = -4; tope.ratio.value = 12; // que subir una banda no reviente los parlantes
    [this.entra, this.previo, ...this.filtros, this.analiza, tope, this.volumen, cx.destination].reduce((a, b) => (a.connect(b), b)); this.datos = new Float32Array(this.analiza.frequencyBinCount); this.ecualiza(this.bandas, this.pre);
  }
  /* Abre un archivo de la persona. Entrega su nombre o falla con .clave (ver revisa). Si mientras tanto se pide otra cosa, falla con 'otra'. */
  async carga(archivo) {
    const turno = ++this.turno, p = await revisa(archivo); if (turno !== this.turno) { suelta(p); throw Object.assign(new Error('otra'), { clave: 'otra' }); }
    this.vacia(); this.arma(); p.nodo = this.cx.createMediaElementSource(p.el); p.nodo.connect(this.entra); p.el.onended = p.el.onerror = () => this.termina(); this.propia = p; this.s = 0; return p.nombre;
  }
  /* Suelta la canción y la borra de la memoria */
  quita() { this.turno++; this.vacia(); this.s = 0; }
  vacia() { this.para(); const p = this.propia; if (!p) return; this.propia = null; p.nodo.disconnect(); suelta(p); }
  termina() { this.para(); this.s = this.dura; this.alTerminar?.(); }
  segundo() { return this.suena ? this.propia.el.currentTime : this.s; }
  ecualiza(bandas, pre = 0) { this.bandas = [...bandas]; this.pre = pre; if (!this.cx) return; const t = this.cx.currentTime; bandas.forEach((g, i) => this.filtros[i].gain.setTargetAtTime(g, t, .02)); this.previo.gain.setTargetAtTime(10 ** (pre / 20), t, .02); }
  toca() {
    if (!this.propia || this.suena) return; const { el } = this.propia; this.cx.resume(); if (this.s >= this.dura - .2) this.s = 0; this.suena = true; this.volumen.gain.setTargetAtTime(.6, this.cx.currentTime, .05);
    if (Math.abs(el.currentTime - this.s) > .05) el.currentTime = this.s; el.play().catch(() => { if (this.propia?.el === el && this.suena && el.paused) this.termina(); });
  }
  para() { if (!this.suena) return; const { el } = this.propia; this.s = el.currentTime; this.suena = false; this.volumen.gain.setTargetAtTime(0, this.cx.currentTime, .04); setTimeout(() => { if (!this.suena || this.propia?.el !== el) el.pause(); if (!this.suena) this.cx.suspend(); }, 260); }
  salta(s) { if (!this.propia) return; this.s = Math.max(0, Math.min(this.dura, s)); this.propia.el.currentTime = this.s; }
  /* Lo que suena de verdad en cada frecuencia, ya con el ecualizador, de 0 a 1 */
  mide(fs, sale) { this.analiza.getFloatFrequencyData(this.datos); const paso = this.cx.sampleRate / this.analiza.fftSize; fs.forEach((f, i) => { const a = Math.max(1, Math.floor(f / 1.1 / paso)), b = Math.max(a, Math.ceil(f * 1.1 / paso)); let m = -200; for (let k = a; k <= b && k < this.datos.length; k++) m = Math.max(m, this.datos[k]); sale[i] = Math.max(0, Math.min(1, (m + 74) / 48)); }); return sale; }
}
export { respuesta };
