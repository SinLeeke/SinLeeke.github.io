/* Visor de la sala de La Divine: la vista en primera persona desde cada butaca, en WebGL2.
   La geometría, las instancias, las luces y los rangos de la luz salen de sala.json; cómo se ve cada material, de visor.json.
   Todo el exportado va en ejes de Blender: X = x, Y = -z, Z = y de divine.js. */
import * as S from './sombras.js';

const RAD = Math.PI / 180, CERCA = .06, LEJOS = 90, TOPE = 72 * RAD, FOV = 50, FOV_MIN = 25, MB = 1048576;
const AQUI = new URL('.', import.meta.url);
const limita = (v, a, b) => v < a ? a : v > b ? b : v, mezcla = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t);
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uno = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const aBlender = p => [p[0], -p[2], p[1]];

/* ---------- la descarga: una sola vez, aunque el visor se cierre y se abra ---------- */
const BAJADOS = new Map(), PROGRESO = new Map();
function baja(url, como, onProgreso) {
  if (onProgreso) {
    let s = PROGRESO.get(url); if (!s) PROGRESO.set(url, s = new Set());
    s.add(onProgreso);
  }
  const avisa = v => PROGRESO.get(url)?.forEach(f => f(v));
  let p = BAJADOS.get(url);
  if (!p) {
    p = fetch(url).then(async r => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      if (como === 'bin' && r.body) {
        const total = +r.headers.get('content-length') || 4769088, lector = r.body.getReader(), trozos = [];
        let van = 0, ult = 0;
        for (;;) {
          const { done, value } = await lector.read();
          if (done) break;
          trozos.push(value); van += value.byteLength;
          const ahora = performance.now();
          if (ahora - ult > 32) { ult = ahora; avisa(limita(van / total, 0, .99)); }
        }
        const salida = new Uint8Array(van); let pos = 0;
        for (const t of trozos) { salida.set(t, pos); pos += t.byteLength; }
        avisa(1); return salida.buffer;
      }
      const res = como === 'json' ? await r.json() : como === 'bin' ? await r.arrayBuffer() : await r.blob();
      avisa(1); return res;
    });
    BAJADOS.set(url, p); p.catch(() => { BAJADOS.delete(url); PROGRESO.delete(url); }); // si falla, el próximo intento vuelve a pedir
  }
  return p;
}
const imagen = url => baja(url, 'blob').then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));

export const puede = () => typeof WebGL2RenderingContext !== 'undefined' && typeof createImageBitmap === 'function';

/* Precarga silenciosa del teatro en BAJADOS: reporta avance real (0..1) y nunca descarga dos veces */
let precargando = null, avance = 0; const oyentes = new Set();
const marcaAvance = v => { if (v > avance) { avance = limita(v, 0, 1); oyentes.forEach(f => f(avance)); } };
export function estadoPrecarga() { return { listo: avance >= 1, p: avance }; }
export function precarga({ base, movil = false, onProgreso } = {}) {
  if (onProgreso) { oyentes.add(onProgreso); onProgreso(avance); }
  if (precargando) return precargando;
  const raiz = new URL(base, document.baseURI);
  precargando = (async () => {
    const [sala, look] = await Promise.all([baja(new URL('sala.json', raiz).href, 'json'), baja(new URL('visor.json', AQUI).href, 'json')]);
    marcaAvance(.06);
    const dir = new URL((sala.texturas?.[movil ? 'movil' : 'pc'] ?? look.carpetas[movil ? 'movil' : 'pc']) + '/', raiz);
    const ids = Object.entries(sala.materiales).map(([nombre, v]) => ({ ...look.porOmision, ...look.materiales[nombre], ...(typeof v === 'object' ? v : {}) }));
    const conLuz = Object.keys(sala.mallas).filter(k => sala.lmMax[k]);
    const lista = Array.isArray(sala.instancias) ? sala.instancias : [sala.instancias];
    const aoDe = lista.map(g => g.ao ?? `ao_${g.malla ?? look.instanciada}`);
    const urlsTex = [
      new URL(look.tono.archivo, AQUI).href,
      ...conLuz.map(k => new URL(`lm_${k}.webp`, dir).href),
      ...aoDe.map(n => new URL(`${n}.webp`, dir).href),
      ...[...new Set(ids.flatMap(m => [m.col, m.nr]).filter(Boolean))].map(n => new URL(`${n}.webp`, dir).href),
    ];
    let binP = 0, texHechas = 0;
    const actualiza = () => marcaAvance(.06 + .62 * binP + .32 * (texHechas / Math.max(1, urlsTex.length)));
    const pBin = baja(new URL(sala.bin, raiz).href, 'bin', v => { binP = v; actualiza(); }).then(() => { binP = 1; actualiza(); });
    const pTex = Promise.all(urlsTex.map(u => baja(u, 'blob').catch(() => null).finally(() => { texHechas++; actualiza(); })));
    await Promise.all([pBin, pTex]);
    marcaAvance(1);
  })().catch(e => { precargando = null; throw e; });
  return precargando;
}

/* ---------- manifiesto ---------- */
async function lee(base, movil) {
  const [sala, look] = await Promise.all([baja(new URL('sala.json', base).href, 'json'), baja(new URL('visor.json', AQUI).href, 'json')]);
  const bin = await baja(new URL(sala.bin, base).href, 'bin');
  const dir = new URL((sala.texturas?.[movil ? 'movil' : 'pc'] ?? look.carpetas[movil ? 'movil' : 'pc']) + '/', base);
  const lista = Array.isArray(sala.instancias) ? sala.instancias : [sala.instancias];
  const instancias = lista.map(g => ({ malla: look.instanciada, ...g }));
  return { sala, look, bin, dir, instancias };
}

/* Cada triángulo trae su material: se ordenan los índices para dibujar cada material de una vez. */
function porMaterial(bin, m) {
  const ind = m.iStride === 2 ? new Uint16Array(bin, m.iOffset, m.iCount) : new Uint32Array(bin, m.iOffset, m.iCount), v = new Uint8Array(bin, m.vOffset, m.vBytes);
  const grupos = new Map();
  for (let i = 0; i < ind.length; i += 3) { const id = v[ind[i] * 24 + 15]; let g = grupos.get(id); if (!g) grupos.set(id, g = []); g.push(ind[i], ind[i + 1], ind[i + 2]); }
  const orden = new (ind.constructor)(ind.length), tramos = []; let o = 0;
  for (const [id, g] of grupos) { orden.set(g, o); tramos.push({ id, desde: o * m.iStride, n: g.length }); o += g.length; }
  return { orden, tramos };
}

/* ---------- el visor ---------- */
export async function creaVisor({ lienzo, base, butacas, sala: SALA, movil = false, quieto = () => false, teclas = lienzo, alCambiar = () => {}, alPerder = () => {}, alFallar = () => {} }) {
  base = new URL(base, document.baseURI);
  const opciones = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' };
  const gl = lienzo.getContext('webgl2', opciones);
  if (!gl) throw new Error('sin WebGL2');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('sin color en coma flotante');
  const D = await lee(base, movil);
  const mira = D.look.mira;
  const ids = new Map(Object.entries(D.sala.materiales).map(([nombre, v]) => [typeof v === 'number' ? v : v.id, { nombre, ...D.look.porOmision, ...D.look.materiales[nombre], ...(typeof v === 'object' ? v : {}) }]));

  /* Lo primero: la forma, la luz horneada y el tono. Las texturas de los materiales llegan después. */
  const conLuz = Object.keys(D.sala.mallas).filter(k => D.sala.lmMax[k]);
  const aoDe = D.instancias.map(g => g.ao ?? `ao_${g.malla}`);
  const [tono, luces, oclusion] = await Promise.all([
    imagen(new URL(D.look.tono.archivo, AQUI).href),
    Promise.all(conLuz.map(k => imagen(new URL(`lm_${k}.webp`, D.dir).href))),
    Promise.all(aoDe.map(n => imagen(new URL(`${n}.webp`, D.dir).href))),
  ]);
  const nombresTex = [...new Set([...ids.values()].flatMap(m => [m.col, m.nr]).filter(Boolean))];
  const bitmaps = new Map(), colores = new Set([...ids.values()].map(m => m.col));

  const V = { listo: false, muerto: false, butaca: -1, yaw: 0, pitch: 0, fov: FOV, pos: [0, 0, 0], viaje: null, vyaw: 0, vpitch: 0, fovMeta: FOV, teclas: new Set(), agarrado: false, pendiente: 0, antes: 0, lento: 0, escala: 1, ultimo: 0 };
  let G = null; // todo lo que vive en la tarjeta de video

  /* ----- programas y texturas ----- */
  function programa(vs, fs) {
    const p = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s); gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nombre = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[nombre] = gl.getUniformLocation(p, nombre); }
    return { p, u };
  }
  function textura(img, { mip = true, repite = true, srgb = false } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    const borde = repite ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borde); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borde);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    if (G.aniso) gl.texParameterf(gl.TEXTURE_2D, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(mip ? 8 : 2, gl.getParameter(G.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    G.texBytes += img.width * img.height * 4 * (mip ? 4 / 3 : 1);
    return t;
  }
  const lisa = (r, g, b) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, 255])); return t; };

  function lut(img) { // la tabla de tono viene como una tira de N cuadros de N × N: se reordena a un cubo
    const n = img.height, hoja = new OffscreenCanvas(img.width, n).getContext('2d', { willReadFrequently: true }); hoja.drawImage(img, 0, 0);
    const px = hoja.getImageData(0, 0, img.width, n).data, cubo = new Uint8Array(n * n * n * 4);
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) { const o = (y * img.width + z * n) * 4; cubo.set(px.subarray(o, o + n * 4), (z * n + y) * n * 4); }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, cubo);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    return { t, n };
  }

  function vertices(m, orden) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(D.bin, m.vOffset, m.vBytes), gl.STATIC_DRAW);
    const atr = (i, n, tipo, norm, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, tipo, norm, 24, off); };
    atr(0, 3, gl.FLOAT, false, 0); atr(1, 3, gl.BYTE, true, 12); atr(2, 2, gl.SHORT, false, 16); atr(3, 2, gl.UNSIGNED_SHORT, true, 20);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, orden, gl.STATIC_DRAW);
    return vao;
  }

  /* Instancias: posición y giro, más la luz que recibe cada una desde las 6 direcciones (+X, -X, +Y, -Y, +Z, -Z) */
  function instancias(g) {
    const vista = new DataView(D.bin, g.offset, g.bytes), n = g.count, datos = new Float32Array(n * 32), gamma = D.sala.lmGamma, max = D.sala.lmMax[g.luz ?? `${g.malla}s`] ?? D.sala.lmMax[g.malla] ?? 1;
    for (let i = 0; i < n; i++) {
      const o = i * g.stride, q = i * 32, f = k => vista.getFloat32(o + k * 4, true), rx = f(3), ry = f(4), rz = f(5);
      const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz); // Euler XYZ de Blender: Rz · Ry · Rx
      datos.set([cz * cy, sz * cy, -sy, f(0)], q);
      datos.set([cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx, f(1)], q + 4);
      datos.set([cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx, f(2)], q + 8);
      for (let k = 0; k < 18; k++) datos[q + 12 + k] = Math.pow(vista.getUint8(o + 24 + k) / 255, gamma);
      datos[q + 30] = vista.getUint16(o + 42, true) / 65535;
    }
    return { datos, max };
  }

  function sube() {
    gl.getExtension('EXT_color_buffer_float'); // tras perder el contexto hay que pedirlo de nuevo
    G = { texBytes: 0, aniso: gl.getExtension('EXT_texture_filter_anisotropic'), tex: new Map(), mallas: [] };
    G.escena = programa(S.VERTICE, S.FRAGMENTO); G.niebla = programa(S.NIEBLA_V, S.NIEBLA_F); G.brillo = programa(S.PANTALLA, S.BRILLO); G.final = programa(S.PANTALLA, S.FINAL);
    G.blanca = lisa(255, 255, 255); G.plana = lisa(128, 128, 150);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    G.lut = lut(tono);
    G.lm = new Map(conLuz.map((k, i) => [k, textura(luces[i], { mip: false, repite: false })]));
    const instanciadas = new Map(D.instancias.map((g, i) => [g.malla, { g, i }]));
    G.tris = 0;
    for (const [clave, m] of Object.entries(D.sala.mallas)) {
      const { orden, tramos } = porMaterial(D.bin, m), vao = vertices(m, orden), M = { clave, vao, tramos, tipo: m.iStride === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, lm: G.lm.get(clave), max: D.sala.lmMax[clave] ?? 0, copias: 0 };
      const inst = instanciadas.get(clave);
      if (inst) {
        const q = instancias(inst.g), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, q.datos, gl.STATIC_DRAW);
        for (let a = 4; a < 12; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 128, (a - 4) * 16); gl.vertexAttribDivisor(a, 1); }
        M.copias = inst.g.count; M.max = q.max; M.lm = textura(oclusion[inst.i], { repite: false });
      }
      G.tris += m.iCount / 3 * (M.copias || 1); G.mallas.push(M);
    }
    gl.bindVertexArray(null);
    for (const [n, img] of bitmaps) G.tex.set(n, textura(img, { srgb: colores.has(n) }));
    G.focos = focos(); G.cono = cono(); G.w = G.h = 0;
  }

  /* Las luces que dan brillo: las del manifiesto; hacia dónde apunta cada familia lo dice visor.json */
  function focos() {
    const pos = [], col = [], dir = [], niebla = [];
    for (const l of D.sala.lucesSpec ?? []) {
      const f = D.look.luces.find(f => l.nombre.startsWith(f.prefijo)); if (!f || pos.length >= 24 * 4) continue;
      const d = f.hacia ? uno([l.pos[0] * f.hacia.x + (f.hacia.dx ?? 0) - l.pos[0], (f.hacia.y ?? l.pos[1] + f.hacia.dy) - l.pos[1], f.hacia.z - l.pos[2]]) : [0, 0, -1];
      const medio = f.angulo ? Math.cos(f.angulo / 2 * RAD) : -2, dentro = f.angulo ? Math.cos(f.angulo / 2 * RAD * (1 - f.borde)) : -1;
      pos.push(...l.pos, dentro); col.push(...l.color.map(c => c * l.energia / (4 * Math.PI) * (f.brillo ?? 1)), 0); dir.push(...d, medio);
      if (f.niebla) niebla.push({ pos: l.pos, dir: d, color: l.color, fuerza: f.niebla * l.energia / 3000, angulo: f.angulo, largo: f.largo });
    }
    return { pos: new Float32Array(pos), col: new Float32Array(col), dir: new Float32Array(dir), n: pos.length / 4, niebla };
  }
  function cono() { // una malla de cono unitario: la punta en 0 y la boca en z = 1
    const N = 40, p = [0, 0, 0]; for (let i = 0; i <= N; i++) { const a = i / N * 2 * Math.PI; p.push(Math.cos(a), Math.sin(a), 1); }
    const ind = []; for (let i = 1; i <= N; i++) ind.push(0, i, i + 1);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ind), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: ind.length };
  }

  /* ----- los lienzos intermedios ----- */
  function blanco(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  }
  function lienzos(w, h) {
    if (G.w === w && G.h === h) return;
    for (const b of G.fbos ?? []) { gl.deleteFramebuffer(b.f); if (b.t) gl.deleteTexture(b.t); (b.r ?? []).forEach(r => gl.deleteRenderbuffer(r)); }
    G.w = w; G.h = h;
    const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0), color = gl.createRenderbuffer(), fondo = gl.createRenderbuffer(), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.bindRenderbuffer(gl.RENDERBUFFER, fondo); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fondo);
    G.msaa = { f, r: [color, fondo] }; G.muestras = n; G.liso = blanco(w, h);
    G.halo = [4, 8, 16].map(d => [blanco(Math.max(1, w / d | 0), Math.max(1, h / d | 0)), blanco(Math.max(1, w / d | 0), Math.max(1, h / d | 0))]);
    G.fbos = [G.msaa, G.liso, ...G.halo.flat()];
  }
  function tamano() {
    const r = lienzo.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; let w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    const tope = movil ? 1920 * 1080 * .75 : 1920 * 1080, k = Math.min(1, Math.sqrt(tope / (w * h))) * V.escala; w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
    return [w, h];
  }

  /* ----- cámara ----- */
  const ojo = i => { const b = butacas[i]; return aBlender([b.p[0], b.p[1] + SALA.ojos + (b.lado ? .12 : 0), b.p[2]]); }; // en un palco uno se endereza para mirar por encima de la baranda y de quien está adelante
  function orienta(i) { // mira al centro del escenario; si hay filas adelante, baja lo justo para que asomen sus respaldos
    const p = ojo(i), d = resta(mira.centro, p), yaw = Math.atan2(d[0], d[1]); let pitch = Math.atan2(d[2], Math.hypot(d[0], d[1]));
    const b = butacas[i];
    if (!b.lado && (b.fila !== butacas.find(q => !q.lado)?.fila)) pitch = Math.min(pitch, -Math.atan2(mira.asoma.bajo, mira.asoma.lejos) + FOV / 2 * RAD - mira.asoma.margen * RAD);
    return [yaw, pitch];
  }
  const piso = (x, y) => { let m = -Infinity; for (const b of butacas) if (Math.abs(b.p[0] - x) < .9 && Math.abs(-b.p[2] - y) < 1.1) m = Math.max(m, b.p[1]); return m; };
  /* El camino entre dos butacas: sale hacia el aire libre, pasa por sobre los respaldos y baja. */
  function camino(desde, i) {
    const fin = ojo(i), puntos = [desde.slice()], afuera = p => Math.abs(p[0]) > 7.6 ? [Math.sign(p[0]) * 6.7, p[1], p[2] + .25] : null;
    const lejos = Math.hypot(fin[0] - desde[0], fin[1] - desde[1]);
    const a = afuera(desde), z = afuera(fin);
    if (lejos < 1.6 && Math.abs(fin[2] - desde[2]) < .5) { puntos.push([(desde[0] + fin[0]) / 2, (desde[1] + fin[1]) / 2, Math.max(desde[2], fin[2]) + .25], fin); return puntos; }
    const p0 = a ?? [desde[0], desde[1], desde[2] + .7], p1 = z ?? [fin[0], fin[1], fin[2] + .7];
    puntos.push(p0);
    for (let k = 1; k < 10; k++) { const t = k / 10, x = mezcla(p0[0], p1[0], t), y = mezcla(p0[1], p1[1], t); puntos.push([x, y, Math.max(mezcla(p0[2], p1[2], t), piso(x, y) + SALA.ojos + .75)]); }
    puntos.push(p1, fin); return puntos;
  }
  function recorre(puntos, t) {
    const largos = [0]; for (let i = 1; i < puntos.length; i++) largos.push(largos[i - 1] + Math.hypot(...resta(puntos[i], puntos[i - 1])));
    const s = t * largos[largos.length - 1]; let i = 1; while (i < puntos.length - 1 && largos[i] < s) i++;
    const k = limita((s - largos[i - 1]) / (largos[i] - largos[i - 1] || 1), 0, 1); return puntos[i - 1].map((v, j) => mezcla(v, puntos[i][j], k));
  }
  function sienta(i, { directo = false } = {}) {
    if (!butacas[i]) return;
    const [yaw, pitch] = orienta(i), primera = V.butaca < 0; V.butaca = i; V.vyaw = V.vpitch = 0;
    if (primera || directo || quieto()) { V.viaje = null; V.pos = ojo(i); V.yaw = yaw; V.pitch = pitch; V.fov = V.fovMeta = FOV; }
    else {
      const puntos = camino(V.pos, i); let largo = 0; for (let j = 1; j < puntos.length; j++) largo += Math.hypot(...resta(puntos[j], puntos[j - 1]));
      let dy = yaw - V.yaw; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
      V.viaje = { puntos, t: 0, dura: limita(.55 + largo * .07, .6, 2.2), y0: V.yaw, y1: V.yaw + dy, p0: V.pitch, p1: pitch, f0: V.fov }; V.fovMeta = FOV;
    }
    pide();
  }

  /* ----- un cuadro ----- */
  function avanza(dt) {
    let sigue = false;
    const v = V.viaje;
    if (v) {
      v.t = Math.min(1, v.t + dt / v.dura); const e = v.t < .5 ? 4 * v.t ** 3 : 1 - (-2 * v.t + 2) ** 3 / 2;
      V.pos = recorre(v.puntos, e); V.yaw = mezcla(v.y0, v.y1, suave(v.t)); V.pitch = mezcla(v.p0, v.p1, suave(v.t)); V.fov = mezcla(v.f0, FOV, e);
      if (v.t >= 1) V.viaje = null; else sigue = true;
    }
    if (V.teclas.size) { // flechas: aceleran y frenan suave
      const vx = (V.teclas.has('ArrowRight') ? 1 : 0) - (V.teclas.has('ArrowLeft') ? 1 : 0), vy = (V.teclas.has('ArrowUp') ? 1 : 0) - (V.teclas.has('ArrowDown') ? 1 : 0), paso = 60 * RAD * V.fov / FOV;
      const k = quieto() ? 1 : 1 - Math.exp(-dt * 12); V.vyaw += (vx * paso - V.vyaw) * k; V.vpitch += (vy * paso - V.vpitch) * k; sigue = true;
    }
    if (!V.agarrado && (V.vyaw || V.vpitch)) {
      V.yaw += V.vyaw * dt; V.pitch = limita(V.pitch + V.vpitch * dt, -TOPE, TOPE);
      if (!V.teclas.size) { const f = quieto() ? 0 : Math.exp(-dt * 4.2); V.vyaw *= f; V.vpitch *= f; if (Math.hypot(V.vyaw, V.vpitch) < .012) V.vyaw = V.vpitch = 0; }
      sigue = true;
    }
    if (!v && V.fov !== V.fovMeta) { V.fov = quieto() ? V.fovMeta : mezcla(V.fov, V.fovMeta, 1 - Math.exp(-dt * 12)); if (Math.abs(V.fov - V.fovMeta) < .05) V.fov = V.fovMeta; sigue = true; }
    return sigue;
  }
  /* En el sitio, el panel tapa un lado: la vista se centra en lo que queda libre */
  let libre = null;
  const ancha = a => limita(1.15 / a, 1, 1.8);
  const campo = (w, h) => Math.tan(V.fov / 2 * RAD) * (libre ? ancha(libre[2] / libre[3]) * h / libre[3] : ancha(w / h)); // media altura del campo, en tangente
  function centra(cx, cy, ancho, alto) { libre = [cx, cy, Math.max(1, ancho), Math.max(1, alto)]; pide(); }
  const dirige = () => [Math.sin(V.yaw) * Math.cos(V.pitch), Math.cos(V.yaw) * Math.cos(V.pitch), Math.sin(V.pitch)];
  function matriz(w, h) {
    const f = dirige(), r = [Math.cos(V.yaw), -Math.sin(V.yaw), 0], u = cruz(r, f), p = V.pos;
    const r0 = lienzo.getBoundingClientRect(), W = r0.width || w, H = r0.height || h, a = w / h, t = 1 / campo(W, H), sx = libre ? libre[0] / W * 2 - 1 : 0, sy = libre ? 1 - libre[1] / H * 2 : 0, A = (LEJOS + CERCA) / (CERCA - LEJOS), B = 2 * LEJOS * CERCA / (CERCA - LEJOS);
    const tx = -punto(r, p), ty = -punto(u, p), tz = punto(f, p); // vista: filas r, u, -f
    const M = new Float32Array([
      t / a * r[0], t * u[0], -A * f[0], f[0],
      t / a * r[1], t * u[1], -A * f[1], f[1],
      t / a * r[2], t * u[2], -A * f[2], f[2],
      t / a * tx, t * ty, A * tz + B, -tz,
    ]);
    for (let j = 0; j < 16; j += 4) { M[j] += sx * M[j + 3]; M[j + 1] += sy * M[j + 3]; }
    return M;
  }

  function pinta() {
    const [w, h] = tamano(); lienzos(w, h);
    const m = matriz(w, h), F = G.focos; let llamadas = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.msaa.f); gl.viewport(0, 0, w, h); gl.clearColor(.0012, .0008, .0006, 1); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { p, u } = G.escena; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, m); gl.uniform3fv(u.uOjo, V.pos);
    gl.uniform1i(u.uCol, 0); gl.uniform1i(u.uNR, 1); gl.uniform1i(u.uLuz, 2); gl.uniform1f(u.uGamma, D.sala.lmGamma);
    if (F.n) { gl.uniform4fv(u.uLPos, F.pos); gl.uniform4fv(u.uLCol, F.col); gl.uniform4fv(u.uLDir, F.dir); } gl.uniform1i(u.uNLuces, F.n);
    for (const M of G.mallas) {
      gl.bindVertexArray(M.vao); gl.uniform1i(u.uModo, M.copias ? 1 : M.lm ? 0 : 2); gl.uniform1f(u.uMax, M.max);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, M.lm ?? G.blanca);
      for (const t of M.tramos) {
        const k = ids.get(t.id) ?? D.look.porOmision;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.tex.get(k.col) ?? G.blanca);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.tex.get(k.nr) ?? G.plana);
        gl.uniform1i(u.uTipo, { liso: 0, tela: 1, metal: 2, emisor: 3 }[k.tipo] ?? 0);
        gl.uniform3fv(u.uBase, G.tex.has(k.col) || !k.col ? k.color : k.previo ?? k.color);
        gl.uniform3fv(u.uBorde, k.borde ?? k.color);
        gl.uniform4f(u.uUV, k.uv[0], k.uv[1], k.girado ? 1 : 0, k.relieve);
        gl.uniform4f(u.uBrillo, k.rugosidad, k.f0, k.brillo, k.luz);
        gl.uniform4f(u.uExtra, k.variacion, 0, k.entorno ?? 0, k.fuerza ?? 0);
        gl.uniform3fv(u.uVelo, k.velo ?? [0, 0, 0]);
        const r = k.relleno; gl.uniform3fv(u.uRelleno, r?.luz ?? [0, 0, 0]); gl.uniform3fv(u.uCentro, r?.centro ?? [0, 0, 0]); gl.uniform3fv(u.uRadio, r?.radio ?? [1, 1, 1]);
        const off = t.desde; if (M.copias) gl.drawElementsInstanced(gl.TRIANGLES, t.n, M.tipo, off, M.copias); else gl.drawElements(gl.TRIANGLES, t.n, M.tipo, off); llamadas++;
      }
    }
    // la niebla de los focos: conos que suman luz, tapados por lo que esté delante
    if (F.niebla.length) {
      gl.useProgram(G.niebla.p); const n = G.niebla.u; gl.uniformMatrix4fv(n.uVP, false, m); gl.uniform3fv(n.uOjo, V.pos);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.CULL_FACE); gl.bindVertexArray(G.cono.vao);
      for (const c of F.niebla) {
        const r = c.largo * Math.tan(c.angulo / 2 * RAD), ex = uno(cruz(c.dir, Math.abs(c.dir[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), ey = cruz(c.dir, ex);
        gl.uniform4f(n.uPunta, ...c.pos, r / c.largo); gl.uniform4f(n.uEje, ...c.dir, c.largo); gl.uniform3fv(n.uX, ex); gl.uniform3fv(n.uY, ey); gl.uniform3fv(n.uColor, c.color.map(v => v * c.fuerza));
        gl.drawElements(gl.TRIANGLES, G.cono.n, gl.UNSIGNED_SHORT, 0); llamadas++;
      }
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G.msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, G.liso.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindVertexArray(null);
    // resplandor: solo lo muy brillante, achicado y borroneado
    gl.useProgram(G.brillo.p); const b = G.brillo.u; gl.uniform1i(b.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    const paso = (desde, hacia, dx, dy, umbral) => { gl.bindFramebuffer(gl.FRAMEBUFFER, hacia.f); gl.viewport(0, 0, hacia.w, hacia.h); gl.bindTexture(gl.TEXTURE_2D, desde.t); gl.uniform3f(b.uPaso, dx / desde.w, dy / desde.h, umbral); gl.drawArrays(gl.TRIANGLES, 0, 3); llamadas++; };
    let antes = G.liso;
    G.halo.forEach(([a, c], i) => { paso(antes, a, i ? 0 : 1, i ? 0 : 1, i ? 0 : D.look.resplandor.umbral); paso(a, c, 1.5, 0, 0); paso(c, a, 0, 1.5, 0); antes = a; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    const q = G.final; gl.useProgram(q.p); gl.uniform1i(q.u.uTex, 0); gl.uniform1i(q.u.uH0, 1); gl.uniform1i(q.u.uH1, 2); gl.uniform1i(q.u.uH2, 3); gl.uniform1i(q.u.uTono, 4);
    [G.liso, G.halo[0][0], G.halo[1][0], G.halo[2][0]].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); });
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, G.lut.t);
    gl.uniform4f(q.u.uTabla, D.look.tono.minEV, D.look.tono.maxEV, G.lut.n, D.look.exposicion);
    gl.uniform3f(q.u.uAcabado, D.look.resplandor.fuerza, D.look.vineta, D.look.grano);
    gl.drawArrays(gl.TRIANGLES, 0, 3); llamadas++;
    V.llamadas = llamadas;
  }

  function cuadro(ahora) {
    V.pendiente = 0; if (V.muerto || !G || gl.isContextLost()) return;
    const dt = V.antes ? Math.min(.05, (ahora - V.antes) / 1000) : 1 / 60; V.antes = ahora;
    const sigue = avanza(dt); pinta(); alCambiar(V);
    if (sigue) {
      // en un celular que no alcanza, se baja la resolución mientras se mueve
      if (movil && dt > 1 / 24) { if (++V.lento > 12 && V.escala > .6) { V.escala *= .85; V.lento = 0; } } else V.lento = 0;
      pide();
    } else V.antes = 0;
  }
  function pide() { if (!V.pendiente && !V.muerto) V.pendiente = requestAnimationFrame(cuadro); }

  /* ----- las manos ----- */
  const dedos = new Map(); let apriete = 0;
  const porPixel = () => { const r = lienzo.getBoundingClientRect(), h = Math.max(1, r.height); return 2 * Math.atan(campo(Math.max(1, r.width), h)) / h; };
  const eventos = {
    pointerdown(e) {
      if (e.button > 0) return; lienzo.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, rastro: [[e.timeStamp, e.clientX, e.clientY]] });
      V.agarrado = true; V.vyaw = V.vpitch = 0; if (V.viaje) { V.viaje = null; V.fovMeta = V.fov; } // se puede agarrar a mitad de camino
      if (dedos.size === 2) { const [a, b] = [...dedos.values()]; apriete = Math.hypot(a.x - b.x, a.y - b.y); } pide();
    },
    pointermove(e) {
      const d = dedos.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (dedos.size === 2) { const [a, b] = [...dedos.values()], l = Math.hypot(a.x - b.x, a.y - b.y); if (apriete && l) V.fov = V.fovMeta = limita(V.fov * apriete / l, FOV_MIN, FOV); apriete = l; }
      else { const k = porPixel(); V.yaw -= dx * k; V.pitch = limita(V.pitch + dy * k, -TOPE, TOPE); d.rastro.push([e.timeStamp, e.clientX, e.clientY]); while (d.rastro.length > 2 && e.timeStamp - d.rastro[0][0] > 90) d.rastro.shift(); }
      pide();
    },
    pointerup(e) {
      const d = dedos.get(e.pointerId); if (!d) return; dedos.delete(e.pointerId); apriete = 0;
      if (dedos.size) { for (const o of dedos.values()) o.rastro = [[e.timeStamp, o.x, o.y]]; return; }
      V.agarrado = false;
      const [t0, x0, y0] = d.rastro[0], s = (e.timeStamp - t0) / 1000;
      if (!quieto() && e.type === 'pointerup' && s > .008 && e.timeStamp - d.rastro.at(-1)[0] < 60) { const k = porPixel(); V.vyaw = limita(-(d.x - x0) * k / s, -4, 4); V.vpitch = limita((d.y - y0) * k / s, -3, 3); }
      pide();
    },
    wheel(e) { if (e.deltaY > 0 && V.fovMeta >= FOV) return; /* sin acercamiento que quitar, la rueda sigue bajando la página */ e.preventDefault(); V.fovMeta = limita(V.fovMeta * Math.exp(e.deltaY * (e.deltaMode ? .03 : .0012)), FOV_MIN, FOV); pide(); },
  };
  const teclado = {
    keydown(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || lienzo.style.visibility === 'hidden' || e.target.closest?.('select,input')) return;
      if (e.key.startsWith('Arrow')) { e.preventDefault(); e.stopPropagation(); if (V.viaje) { V.viaje = null; V.fovMeta = V.fov; } if (quieto()) { gira((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'), (e.key === 'ArrowUp') - (e.key === 'ArrowDown')); return; } V.teclas.add(e.key); pide(); }
      else if (e.key === '+' || e.key === '=' || e.key === '-') { e.preventDefault(); e.stopPropagation(); V.fovMeta = limita(V.fovMeta * (e.key === '-' ? 1.18 : 1 / 1.18), FOV_MIN, FOV); pide(); }
    },
    keyup(e) { if (V.teclas.delete(e.key)) pide(); },
    focusout() { V.teclas.clear(); },
    };
  eventos.pointercancel = eventos.pointerup;
  function gira(x, y) { const paso = 8 * RAD * V.fov / FOV; V.yaw += x * paso; V.pitch = limita(V.pitch + y * paso, -TOPE, TOPE); pide(); }
  for (const [k, f] of Object.entries(eventos)) lienzo.addEventListener(k, f, { passive: false });
  for (const [k, f] of Object.entries(teclado)) teclas.addEventListener(k, f);
  addEventListener('keyup', teclado.keyup);
  lienzo.style.touchAction = 'none';

  const perdido = e => { e.preventDefault(); G = null; cancelAnimationFrame(V.pendiente); V.pendiente = 0; alPerder(true); };
  const vuelto = () => { try { sube(); alPerder(false); V.antes = 0; pide(); } catch (e) { alFallar(e); } };
  lienzo.addEventListener('webglcontextlost', perdido); lienzo.addEventListener('webglcontextrestored', vuelto);
  const mirador = new ResizeObserver(() => pide()); mirador.observe(lienzo);

  sube();
  V.listo = true;
  /* Las texturas de los materiales, en segundo plano: la sala ya se ve con sus colores mientras llegan */
  const completo = Promise.all(nombresTex.map(n => imagen(new URL(`${n}.webp`, D.dir).href).then(img => { bitmaps.set(n, img); if (G && !V.muerto) { G.tex.set(n, textura(img, { srgb: colores.has(n) })); pide(); } }).catch(e => console.warn('textura', n, e.message))));

  return {
    sienta, gira, centra, completo,
    get butaca() { return V.butaca; },
    estado: () => ({ pos: V.pos.slice(), yaw: V.yaw, pitch: V.pitch, fov: V.fov, viaja: !!V.viaje, butaca: V.butaca, moviendo: !!V.pendiente }),
    pon({ yaw = V.yaw, pitch = V.pitch, fov = V.fov } = {}) { V.yaw = yaw; V.pitch = limita(pitch, -TOPE, TOPE); V.fov = V.fovMeta = limita(fov, FOV_MIN, FOV); V.vyaw = V.vpitch = 0; pide(); },
    pinta() { if (G) pinta(); },
    ojo, camino: (a, i) => { const p = camino(ojo(a), i); return Array.from({ length: 61 }, (_, k) => recorre(p, k / 60)); },
    /* Cuadros por segundo: da una vuelta entera dibujando sin parar */
    async mide(segundos = 4) {
      const y0 = V.yaw; let n = 0; const t0 = performance.now();
      await new Promise(ok => { const paso = t => { if (V.muerto || !G || t - t0 > segundos * 1000) return ok(); V.yaw = y0 + (t - t0) / (segundos * 1000) * 2 * Math.PI; pinta(); n++; requestAnimationFrame(paso); }; requestAnimationFrame(paso); });
      V.yaw = y0; pide(); return n / ((performance.now() - t0) / 1000);
    },
    info: () => ({ triangulos: G ? Math.round(G.tris) : 0, llamadas: V.llamadas ?? 0, texturasMB: G ? +(G.texBytes / MB).toFixed(1) : 0, lienzosMB: G ? +((G.w * G.h * 8 * (1 + G.muestras) + G.w * G.h * 4 * G.muestras) / MB).toFixed(1) : 0, ancho: lienzo.width, alto: lienzo.height, muestras: G?.muestras ?? 0 }),
    destruye() {
      if (V.muerto) return; V.muerto = true; cancelAnimationFrame(V.pendiente); mirador.disconnect();
      for (const [k, f] of Object.entries(eventos)) lienzo.removeEventListener(k, f);
      for (const [k, f] of Object.entries(teclado)) teclas.removeEventListener(k, f);
      removeEventListener('keyup', teclado.keyup);
      lienzo.removeEventListener('webglcontextlost', perdido); lienzo.removeEventListener('webglcontextrestored', vuelto);
      gl.getExtension('WEBGL_lose_context')?.loseContext(); G = null; // suelta toda la memoria de video
      for (const img of bitmaps.values()) img.close(); for (const img of [tono, ...luces, ...oclusion]) img.close(); bitmaps.clear();
    },
  };
}
