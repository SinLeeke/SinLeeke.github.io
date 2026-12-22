/* Escena WebGL y fallback Canvas 2D para retrato-eclipse.
   Recibe estado desde window.EclipseEstado; no contiene lógica de negocio. */
(function (global) {
  'use strict';

  var E = global.EclipseEstado;
  var root = document.documentElement;
  var stage = document.getElementById('escenario');
  var canvas = document.getElementById('gl');
  var live = document.getElementById('estado-luz');
  var fbWrap = document.getElementById('fallback');
  var fbImg = document.getElementById('fallback-img');
  var fbCorona = document.getElementById('fallback-corona');

  function leerPrefsIniciales() {
    var q = new URLSearchParams(location.search);
    var t = q.get('theme');
    var l = q.get('lang');
    var m = q.get('motion');
    return {
      theme: (t === 'light' || t === 'dark') ? t : (root.dataset.theme || 'dark'),
      lang: (l === 'en' || l === 'es') ? l : (root.dataset.lang || 'es'),
      motion: (m === 'reduce' || root.dataset.motion === 'reduce') ? 'reduce' : 'normal'
    };
  }

  var estado = E.crearEstadoInicial(leerPrefsIniciales());

  function sincronizarAtributos() {
    root.dataset.theme = estado.theme;
    root.dataset.lang = estado.lang;
    root.dataset.motion = estado.motion;
    root.lang = estado.lang;
    stage.dataset.estado = estado.ui;
    var txt = E.TEXTOS[estado.lang] || E.TEXTOS.es;
    document.title = txt.title;
    stage.setAttribute('aria-label', txt.stageLabel);
    stage.setAttribute('aria-roledescription', txt.roleDesc);
    if (fbImg) fbImg.alt = txt.alt;
  }

  function anunciarLuz() {
    if (live) live.textContent = E.describirLuz(estado);
  }

  // Blur de caja 1D con sumas acumuladas O(W*H) para generar mapa óptico de borde sin costo
  function blurAlpha(src, w, h, rad) {
    var tmp = new Float32Array(w * h);
    var dst = new Float32Array(w * h);
    var inv = 1 / (rad * 2 + 1);
    for (var y = 0; y < h; y++) {
      var row = y * w;
      var sum = src[row] * (rad + 1);
      for (var ix = 1; ix <= rad; ix++) sum += src[row + (ix < w ? ix : w - 1)];
      for (var x = 0; x < w; x++) {
        tmp[row + x] = sum * inv;
        var outIdx = x - rad;
        var inIdx = x + rad + 1;
        sum -= src[row + (outIdx < 0 ? 0 : outIdx)];
        sum += src[row + (inIdx >= w ? w - 1 : inIdx)];
      }
    }
    for (var x2 = 0; x2 < w; x2++) {
      var sumY = tmp[x2] * (rad + 1);
      for (var iy = 1; iy <= rad; iy++) sumY += tmp[(iy < h ? iy : h - 1) * w + x2];
      for (var y2 = 0; y2 < h; y2++) {
        dst[y2 * w + x2] = sumY * inv;
        var outY = y2 - rad;
        var inY = y2 + rad + 1;
        sumY -= tmp[(outY < 0 ? 0 : outY) * w + x2];
        sumY += tmp[(inY >= h ? h - 1 : inY) * w + x2];
      }
    }
    return dst;
  }

  // Construye textura auxiliar RGBA:
  // R,G = normal exterior de la silueta (en espacio p: +x derecha, +y arriba)
  // B   = borde fino (pelo y costura de hombros, ~2.5 px)
  // A   = envoltura óptica suave (halación de contraluz, ~11 px)
  function construirMapaBorde(img) {
    var w = img.naturalWidth || 320;
    var h = img.naturalHeight || 320;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var cx = c.getContext('2d');
    cx.drawImage(img, 0, 0, w, h);
    var raw = cx.getImageData(0, 0, w, h).data;
    var alpha = new Float32Array(w * h);
    for (var i = 0; i < w * h; i++) alpha[i] = raw[i * 4 + 3] / 255;

    var aFine = blurAlpha(blurAlpha(alpha, w, h, 2), w, h, 2);
    var aSoft = blurAlpha(blurAlpha(alpha, w, h, 6), w, h, 6);

    var out = new Uint8Array(w * h * 4);
    for (var y = 0; y < h; y++) {
      var ym = y > 2 ? y - 2 : 0;
      var yp = y < h - 3 ? y + 2 : h - 1;
      for (var x = 0; x < w; x++) {
        var xm = x > 2 ? x - 2 : 0;
        var xp = x < w - 3 ? x + 2 : w - 1;
        var idx = y * w + x;
        // Gradiente hacia el exterior: si afuera está a la derecha, aSoft(xm) > aSoft(xp) => nx > 0
        // Si afuera está arriba, aSoft(yp) > aSoft(ym) => ny > 0 (+y apunta arriba en el shader)
        var nx = aSoft[y * w + xm] - aSoft[y * w + xp];
        var ny = aSoft[yp * w + x] - aSoft[ym * w + x];
        var len = Math.hypot(nx, ny);
        if (len > 1e-4) {
          nx /= len;
          ny /= len;
        } else {
          // Respaldo radial desde el centro de cabeza/pecho
          var rdx = (x - w * 0.5);
          var rdy = (h * 0.48 - y);
          var rlen = Math.hypot(rdx, rdy) || 1;
          nx = rdx / rlen;
          ny = rdy / rlen;
        }
        var fine = Math.max(0, Math.min(1, (1 - aFine[idx]) * 2.25));
        var soft = Math.max(0, Math.min(1, (1 - aSoft[idx]) * 1.9));
        var o = idx * 4;
        out[o] = Math.round((nx * 0.5 + 0.5) * 255);
        out[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        out[o + 2] = Math.round(fine * 255);
        out[o + 3] = Math.round(soft * 255);
      }
    }
    return { width: w, height: h, data: out };
  }

  var VERT_SRC = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}';

  var FRAG_SRC = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform vec2 uRes;',
    'uniform vec2 uCenter;',
    'uniform float uScale;',
    'uniform float uTime;',
    'uniform vec2 uLight;',
    'uniform float uReveal;',
    'uniform float uTheme;',
    'uniform sampler2D uPhoto;',
    'uniform sampler2D uRim;',
    '',
    'const float DC = 24.0;',
    'const float RIN = 2.35;',
    'const float ROUT = 12.6;',
    '',
    'float hs(vec2 p){',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    'float pn(vec2 p, float P){',
    '  vec2 i = floor(p), f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  float i0 = mod(i.x, P), i1 = mod(i.x + 1.0, P);',
    '  return mix(mix(hs(vec2(i0, i.y)), hs(vec2(i1, i.y)), f.x),',
    '             mix(hs(vec2(i0, i.y + 1.0)), hs(vec2(i1, i.y + 1.0)), f.x), f.y);',
    '}',
    'float pf(vec2 p, float P){',
    '  float s = 0.0, a = 0.5;',
    '  for(int i = 0; i < 4; i++){ s += a * pn(p, P); p *= 2.0; P *= 2.0; a *= 0.5; }',
    '  return s;',
    '}',
    'float n2(vec2 p){',
    '  vec2 i = floor(p), f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x),',
    '             mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y);',
    '}',
    'float fbm3(vec2 p){',
    '  float s = 0.0, a = 0.5;',
    '  for(int i = 0; i < 3; i++){ s += a * n2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }',
    '  return s;',
    '}',
    '',
    '// Paleta de brasa del sitio: #4D030A -> #EB1F1A -> #FF7529 -> #FFD494 -> #FFF7ED',
    'vec3 brasa(float x){',
    '  vec3 c = mix(vec3(0.302, 0.012, 0.039), vec3(0.922, 0.122, 0.102), smoothstep(0.0, 0.30, x));',
    '  c = mix(c, vec3(1.0, 0.459, 0.161), smoothstep(0.25, 0.65, x));',
    '  c = mix(c, vec3(1.0, 0.831, 0.580), smoothstep(0.60, 1.05, x));',
    '  return mix(c, vec3(1.0, 0.969, 0.929), smoothstep(1.0, 1.55, x));',
    '}',
    '',
    '// Paleta de tinta del agujero blanco (modo claro): añil, carmesí #B8141C, coral, papel',
    'vec3 tintaDisco(float x){',
    '  vec3 c = mix(vec3(0.25, 0.23, 0.52), vec3(0.722, 0.078, 0.110), smoothstep(0.04, 0.38, x));',
    '  c = mix(c, vec3(0.95, 0.43, 0.35), smoothstep(0.35, 0.82, x));',
    '  c = mix(c, vec3(1.0, 0.86, 0.82), smoothstep(0.80, 1.32, x));',
    '  return mix(c, vec3(1.0), smoothstep(1.30, 1.85, x));',
    '}',
    '',
    'float safeAtan(float y, float x){',
    '  float sx = abs(x) < 1e-5 ? (x < 0.0 ? -1e-5 : 1e-5) : x;',
    '  return atan(y, sx);',
    '}',
    '',
    'vec4 sampleDisk(vec3 p, vec3 v, float dirBoost){',
    '  float r = length(p.xz);',
    '  if(r < RIN || r > ROUT) return vec4(0.0);',
    '  float th = safeAtan(p.z, p.x) / 6.2831853;',
    '  float w = pow(max(r, 0.5), -1.35);',
    '  float dirSpin = mix(1.0, -0.7, uTheme);',
    '  float baseRot = th - uTime * 0.15 * dirSpin;',
    '  // Advección en doble fase: rotación kepleriana continua sin enrollarse en moiré con el tiempo',
    '  float cyc = uTime * 0.16;',
    '  float ph0 = fract(cyc);',
    '  float ph1 = fract(cyc + 0.5);',
    '  float blend = abs(ph0 * 2.0 - 1.0);',
    '  float sh0 = (ph0 - 0.5) * 3.8 * w * dirSpin;',
    '  float sh1 = (ph1 - 0.5) * 3.8 * w * dirSpin;',
    '  float n0 = pf(vec2((baseRot - sh0) * 12.0, (r - uTheme * ph0 * 2.2) * 2.15), 12.0);',
    '  float n1 = pf(vec2((baseRot - sh1) * 12.0, (r - uTheme * ph1 * 2.2) * 2.15), 12.0);',
    '  float n = mix(n0, n1, blend);',
    '  float m = pf(vec2((baseRot - sh0 * 0.45) * 4.0 + n * 0.3, r * 0.72 + 7.0), 4.0);',
    '  float dens = (0.50 + 0.72 * n) * (0.90 + 0.10 * sin(r * 5.0 + n * 6.0)) * (0.65 + 0.60 * m);',
    '  float x = RIN / r;',
    '  float temp = pow(max(x, 0.0), 0.75) * pow(max(1.0 - sqrt(max(x * 0.97, 0.0)), 0.0), 0.25) * 3.35;',
    '  vec3 tang = vec3(-p.z, 0.0, p.x) / max(r, 1e-4);',
    '  vec3 radOut = vec3(p.x, 0.0, p.z) / max(r, 1e-4);',
    '  vec3 vel = tang * sqrt(0.5 / max(r, 0.5)) * (1.0 - 0.3 * uTheme) + radOut * 0.28 * uTheme;',
    '  float b2 = min(dot(vel, vel), 0.85);',
    '  vec3 vn = v / max(length(v), 1e-4);',
    '  float dop = sqrt(max(1.0 - b2, 0.05)) / max(1.0 + dot(vel, vn) * 0.55, 0.25);',
    '  float g = dop * sqrt(max(1.0 - 1.0 / max(r, 1.05), 0.05));',
    '  float I = temp * pow(max(g, 0.0), 2.2) * dens * dirBoost;',
    '  float al = clamp(dens * (1.24 - r / ROUT), 0.0, 1.0)',
    '           * smoothstep(RIN, RIN + 0.52, r) * (1.0 - smoothstep(ROUT - 4.0, ROUT, r));',
    '  vec3 col = uTheme > 0.5 ? tintaDisco(I * 0.92) : brasa(I * 0.92) * I * 1.38;',
    '  return vec4(col, min(al * 1.14, 1.0));',
    '}',
    '',
    '// Fondo del sitio: en oscuro #0A0708 + estrellas sutiles; en claro #F6F2F1 + mármol muy calmo',
    'vec3 siteBackground(vec2 px, vec2 p, vec2 bhC){',
    '  if(uTheme > 0.5){',
    '    vec2 uv = (px - 0.5 * uRes) / max(uRes.y, 1.0);',
    '    vec2 mp = uv * 1.65;',
    '    vec2 q = vec2(fbm3(mp + 0.4), fbm3(mp + vec2(5.2, 1.3)));',
    '    float f = fbm3(mp + 2.4 * q);',
    '    vec3 paper = vec3(0.965, 0.949, 0.945);',
    '    vec3 wash = mix(vec3(0.722, 0.078, 0.110), vec3(0.55, 0.52, 0.76), smoothstep(0.32, 0.72, q.x));',
    '    float tint = smoothstep(0.34, 0.76, f) * 0.085;',
    '    vec3 col = mix(paper, mix(paper, wash, 0.45), tint);',
    '    float vein = abs(fract(f * 5.0) - 0.5);',
    '    col = mix(col, vec3(0.14, 0.12, 0.15), smoothstep(0.475, 0.50, vein) * 0.045);',
    '    return col;',
    '  }',
    '  vec3 bg = vec3(0.039, 0.027, 0.031);',
    '  float d = length(p - bhC);',
    '  bg += vec3(0.22, 0.028, 0.036) * exp(-d * 0.72) * 0.22;',
    '  // Campo sutil de estrellas del mundo del sitio (estático, sin parpadeo con motion=reduce)',
    '  vec2 cell = floor(px / 54.0);',
    '  vec2 local = fract(px / 54.0);',
    '  vec2 sp = vec2(hs(cell + 1.3), hs(cell + 9.7)) * 0.72 + 0.14;',
    '  float sd = length((local - sp) * 54.0);',
    '  float exist = step(0.83, hs(cell * 1.7 + 3.1));',
    '  float star = exist * exp(-sd * sd * 0.55) * (0.28 + 0.55 * hs(cell + 4.4));',
    '  vec3 sCol = mix(vec3(0.95, 0.89, 0.86), vec3(1.0, 0.42, 0.34), step(0.72, hs(cell + 6.2)));',
    '  return bg + sCol * star * smoothstep(0.8, 2.2, d);',
    '}',
    '',
        '// Foto ampliada con filtro bicúbico: suaviza los 120 px reales de la cara sin dibujar nada nuevo',
    'vec4 foto(vec2 uv){',
    '  vec2 t = uv * 400.0 - 0.5, f = fract(t); t -= f;',
    '  vec2 a = f * f, b = a * f;',
    '  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * a + 3.0 * b) / 6.0, w3 = b / 6.0, w2 = 1.0 - w0 - w1 - w3;',
    '  vec2 g0 = w0 + w1, g1 = w2 + w3;',
    '  vec2 h0 = (t + w1 / g0 - 0.5) / 400.0, h1 = (t + w3 / g1 + 1.5) / 400.0;',
    '  vec4 blando = g0.y * (g0.x * texture2D(uPhoto, h0) + g1.x * texture2D(uPhoto, vec2(h1.x, h0.y))) + g1.y * (g0.x * texture2D(uPhoto, vec2(h0.x, h1.y)) + g1.x * texture2D(uPhoto, h1));',
    '  vec4 fino = texture2D(uPhoto, uv);',
    '  return vec4(max(blando.rgb + (fino.rgb - blando.rgb) * 0.75, 0.0), blando.a);',
    '}',
    'void main(){',
    '  vec2 px = gl_FragCoord.xy;',
    '  vec2 p = (px - uCenter) / uScale;',
    '  vec2 bhC = vec2(-0.02, -0.30);',
    '  float bhR = 1.12;',
    '  vec2 qRaw = (p - bhC) / bhR;',
    '  float bqRaw = length(qRaw);',
    '',
    '  // Vector de la fuente de luz alrededor del centro del eclipse',
    '  vec2 Lrel = uLight - vec2(0.0, 0.18);',
    '  float Ldist = length(Lrel);',
    '  vec2 Lunit = Lrel / max(Ldist, 1e-4);',
    '  float alignScreen = dot(qRaw / max(bqRaw, 1e-4), Lunit);',
    '  float focusAmt = smoothstep(0.06, 0.62, Ldist);',
    '  float dirBoost = mix(1.05, mix(0.46, 1.92, smoothstep(-0.9, 0.95, alignScreen)), focusAmt);',
    '  dirBoost *= mix(0.55, 1.0, uReveal);',
    '',
    '  // Muestreo de la foto real de Juan (sin mover ni deformar un solo píxel)',
    '  vec2 uv = vec2(0.5025 + 0.4 * p.x, 0.43 - 0.4 * p.y);',
    '  vec4 photo = vec4(0.0);',
    '  vec4 rim = vec4(0.0);',
    '  if(uv.x > 0.002 && uv.x < 0.998 && uv.y > 0.002 && uv.y < 0.998){',
    '    photo = foto(uv);',
    '    photo.a *= smoothstep(-0.80, -0.56, p.y) * (1.0 - smoothstep(0.80, 1.16, abs(p.x)));',
    '    rim = texture2D(uRim, uv);',
    '  }',
    '',
    '  vec3 bgCol = siteBackground(px, p, bhC);',
    '  vec3 eclipseCol = bgCol;',
    '',
    '  // Trazado relativista de Gargantúa / Agujero Blanco solo donde no está 100% tapado por Juan',
    '  vec4 front = vec4(0.0);',
    '  if(bqRaw < 4.5 && (photo.a < 0.996 || p.y < -0.2)){',
    '    float el = 0.085 - clamp(Lrel.y, -0.95, 0.95) * 0.022;',
    '    float roll = -0.05 + clamp(Lrel.x, -1.05, 1.05) * 0.05;',
    '    float cr = cos(roll), sr = sin(roll);',
    '    vec2 q = mat2(cr, sr, -sr, cr) * qRaw;',
    '    float bq = length(q);',
    '    vec3 pos = vec3(0.0, sin(el), -cos(el)) * DC;',
    '    vec3 fw = -pos / DC;',
    '    vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));',
    '    vec3 up = cross(fw, rt);',
    '    vec3 vel = normalize(fw + (rt * q.x + up * q.y) * (2.598 / DC));',
    '    vec3 Lorb = cross(pos, vel);',
    '    float h2 = dot(Lorb, Lorb);',
    '    vec4 acc = vec4(0.0);',
    '    float haze = 0.0, ring = 0.0;',
    '    bool hole = false;',
    '    for(int i = 0; i < 68; i++){',
    '      float r = length(pos);',
    '      if(r < 1.0){ hole = true; break; }',
    '      if(r > DC * 1.18 && dot(pos, vel) > 0.0) break;',
    '      if(acc.a > 0.98) break;',
    '      float dt = clamp(0.072 * r, 0.022, 1.55);',
    '      float r5 = r * r * r * r * r;',
    '      vel += -0.75 * h2 * pos / max(r5, 1e-3) * dt;',
    '      vec3 np = pos + vel * dt;',
    '      float nr = length(np);',
    '      float nr5 = nr * nr * nr * nr * nr;',
    '      vel += -0.75 * h2 * np / max(nr5, 1e-3) * dt;',
    '      if(pos.y * np.y < 0.0){',
    '        vec3 xp = mix(pos, np, pos.y / (pos.y - np.y));',
    '        vec4 d = sampleDisk(xp, vel, dirBoost);',
        '        if(xp.z < 0.0 && i < 40 && front.a == 0.0){ front = vec4(d.rgb * d.a, d.a); }',
    '        else { acc.rgb += (1.0 - acc.a) * d.rgb * d.a; acc.a += (1.0 - acc.a) * d.a; }',
    '      }',
    '      float rr = length(np.xz);',
    '      haze += dt * exp(-abs(np.y) * 1.1) * (RIN * RIN / (rr * rr + 1.0)) * smoothstep(RIN - 1.5, RIN + 0.5, rr) * (1.0 - acc.a);',
    '      ring += dt * exp(-pow((r - 1.5) * 13.5, 2.0)) * (1.0 - acc.a);',
    '      pos = np;',
    '    }',
    '    float ef = 1.0 - smoothstep(3.3, 4.45, bqRaw);',
    '    if(uTheme > 0.5){',
    '      vec4 o = acc;',
    '      if(hole){',
    '        vec3 core = mix(vec3(1.0, 0.93, 0.91), vec3(1.0), 1.0 - smoothstep(0.15, 1.0, bq));',
    '        o.rgb += (1.0 - o.a) * core;',
    '        o.a = 1.0;',
    '      }',
    '      // Resplandor blanco + sombra de lente añil + anillo carmesí del agujero blanco',
    '      float flare = (0.62 + 0.52 * smoothstep(-0.4, 1.0, alignScreen) * focusAmt) * exp(-max(bq - 1.0, 0.0) * 5.2) * smoothstep(0.96, 1.02, bq);',
    '      o.rgb += (1.0 - o.a) * vec3(1.0, 0.99, 0.98) * flare;',
    '      o.a += (1.0 - o.a) * flare;',
    '      float sd = 0.16 * exp(-max(bq - 1.0, 0.0) * 1.65) * smoothstep(0.98, 1.07, bq);',
    '      o.rgb += (1.0 - o.a) * vec3(0.17, 0.11, 0.27) * sd;',
    '      o.a += (1.0 - o.a) * sd;',
    '      float rk = exp(-pow((bq - 1.008) * 30.0, 2.0)) * 0.82;',
    '      o = mix(o, vec4(vec3(0.62, 0.06, 0.12), 1.0), rk);',
    '      eclipseCol = mix(bgCol, o.rgb, clamp(o.a * ef, 0.0, 1.0));',
    '    } else {',
    '      if(hole){ haze *= 0.22; ring = 0.0; }',
    '      float pr = exp(-pow((bq - 1.012) * 28.0, 2.0)) + 0.34 * exp(-pow((bq - 1.045) * 7.5, 2.0));',
    '      float flareL = 0.55 + 1.05 * pow(max(0.0, 0.5 + 0.5 * alignScreen), 2.2) * focusAmt;',
    '      vec3 col = acc.rgb',
    '               + vec3(1.0, 0.30, 0.10) * haze * 0.15 * dirBoost',
    '               + vec3(1.0, 0.80, 0.56) * (ring * 0.30 + pr * 0.68 * flareL);',
    '      col = 1.0 - exp(-col * 1.28);',
    '      float ha = hole ? 1.0 : clamp(max(acc.a, max(col.r, max(col.g, col.b))), 0.0, 1.0);',
    '      vec3 holeVoid = vec3(0.018, 0.010, 0.013);',
    '      vec3 fg = hole ? mix(holeVoid, col, clamp(acc.a, 0.0, 1.0)) : col;',
    '      eclipseCol = mix(bgCol, fg, ha * ef);',
    '    }',
    '  }',
    '',
    '  // Retrato real de Juan: iluminación fotográfica desde luminancia y fuente orbital',
    '  vec3 finalCol = eclipseCol;',
    '  if(photo.a > 0.003){',
    '    vec3 lin = pow(max(photo.rgb, vec3(0.0)), vec3(2.2));',
    '    float Y = dot(lin, vec3(0.2126, 0.7152, 0.0722));',
    '',
    '    // Máscara suave de rostro/cabeza vs traje: el traje importa poco y se funde en sombra/papel abajo',
    '    vec2 fp = (p - vec2(-0.018, 0.21)) / vec2(0.35, 0.45);',
    '    float faceZone = exp(-pow(length(fp), 2.35));',
    '    float suitSubdue = mix(0.14, 1.0, smoothstep(-0.62, -0.05, p.y));',
    '    // Neutraliza el tinte azul frío de exterior en camisa, corbata y chaqueta',
    '    vec3 warmGray = vec3(Y * 1.05, Y * 0.95, Y * 0.91);',
    '    vec3 albedo = mix(mix(warmGray, lin, 0.18), mix(warmGray, lin, 0.84), faceZone);',
    '    // Baja el brillo blanco-azulado del cuello de camisa para que mande siempre la cara',
    '    float shirtMask = (1.0 - faceZone) * smoothstep(0.10, 0.34, Y);',
    '    albedo *= mix(1.0, 0.38, shirtMask);',
    '    albedo *= suitSubdue;',
    '',
    '    // Campo de luz direccional de estudio sobre cabeza y hombros (sin inventar relieve que deforme rasgos)',
    '    vec2 fc = vec2(-0.018, 0.19);',
    '    vec2 Ld = uLight - fc;',
    '    float Llen = length(Ld);',
    '    vec2 Ldir = Ld / max(Llen, 1e-4);',
    '    float Lreach = clamp(Llen / 0.68, 0.0, 1.35);',
    '',
    '    vec2 hp = (p - fc) / vec2(0.37, 0.48);',
    '    float hx = clamp(hp.x * 0.88, -0.96, 0.96);',
    '    float hy = clamp(hp.y * 0.68, -0.92, 0.92);',
    '    float hz = sqrt(max(0.08, 1.0 - hx * hx * 0.72 - hy * hy * 0.58));',
    '    vec3 Hn = normalize(vec3(hx, hy, hz));',
    '    vec3 L3 = normalize(vec3(Ldir * (0.48 + 1.05 * Lreach), 0.16 + 0.50 * smoothstep(0.04, 0.90, Lreach) * uReveal));',
    '    float ndl = dot(Hn, L3);',
    '    float eclipseOpen = 0.14 + 0.86 * smoothstep(0.02, 0.56, Lreach);',
    '    float key = smoothstep(-0.26, 0.84, ndl) * uReveal * eclipseOpen;',
    '',
    '    // Geometría de luz de borde: solo pelo, orejas, cuello y lomo superior de hombros (cero brillo en el arco inferior)',
    '    vec2 nSil = normalize(rim.rg * 2.0 - 1.0 + vec2(1e-4, 0.0));',
    '    float fineRim = rim.b;',
    '    float softWrap = rim.a;',
    '    float validRim = clamp(',
    '      smoothstep(-0.14, 0.28, nSil.y) * smoothstep(-0.44, -0.22, p.y)',
    '      + smoothstep(-0.54, -0.28, p.y) * smoothstep(0.34, 0.74, nSil.y) * 0.78,',
    '      0.0, 1.0);',
    '    vec2 toSource = (uLight - p * 0.58);',
    '    vec2 toSourceDir = toSource / max(length(toSource), 1e-4);',
    '    float rimAlign = clamp(dot(nSil, toSourceDir) * 0.58 + 0.42, 0.0, 1.0);',
    '    float rimFocus = mix(0.65, pow(rimAlign, 1.70) * 1.32 + 0.08, focusAmt);',
    '    float hairZone = smoothstep(-0.02, 0.26, p.y);',
    '    float strandMod = mix(0.75 + 0.55 * sqrt(max(Y, 0.0)), 0.48 + 1.42 * sqrt(max(Y + 0.012, 0.0)), hairZone);',
    '    float nearCorona = exp(-abs(bqRaw - 1.06) * 2.6);',
    '',
    '    vec3 portraitCol;',
    '    if(uTheme < 0.5){',
    '      // OSCURO: la foto en claroscuro. El arco es la luz principal; el disco del pecho la rebota desde abajo',
    '      float g = pow(max(Y, 0.0), 0.4545);',
    '      float detalle = smoothstep(0.02, 0.86, g);',
    '      float tono = detalle * detalle * (0.62 + 0.38 * faceZone) * (1.0 - smoothstep(0.56, 0.68, p.y) * smoothstep(0.24, 0.40, g));',
    '      float lado = pow(smoothstep(-0.30, 0.96, ndl), 1.35);',
    '      float clave = lado * uReveal * eclipseOpen;',
    '      float rebote = smoothstep(0.32, -0.42, p.y) * (0.45 + 0.55 * uReveal);',
    '      vec3 piel = mix(vec3(1.0), lin / max(Y, 0.02), 0.34 * faceZone);',
    '      vec3 luzClave = mix(vec3(1.0, 0.34, 0.12), vec3(1.0, 0.88, 0.72), smoothstep(0.10, 0.62, clave));',
    '      vec3 lit = tono * piel * (luzClave * clave * 2.55 + vec3(1.0, 0.27, 0.07) * rebote * 0.42 + vec3(0.30, 0.035, 0.045) * 0.42);',
    '      lit *= mix(1.0, 0.42, (1.0 - faceZone) * smoothstep(0.34, 0.62, g));',
    '      float borde = validRim * (0.35 + 0.65 * uReveal);',
    '      lit += brasa(0.55 + 0.75 * rimAlign) * pow(max(fineRim, 0.0), 2.6) * rimFocus * strandMod * 0.95 * borde;',
    '      lit += brasa(0.30 + 0.45 * rimAlign) * softWrap * softWrap * rimFocus * 0.05 * borde;',
    '      lit *= smoothstep(-0.78, -0.30, p.y) * (1.0 - smoothstep(0.55, 1.05, abs(p.x)));',
    '      lit = 1.0 - exp(-lit * 1.45);',
    '      portraitCol = pow(max(lit, vec3(0.0)), vec3(0.4545)) + vec3(0.016, 0.009, 0.012);',
    '    } else {',
    '      // MODO CLARO: agujero blanco detrás y Juan en huecograbado continuo de tinta sobre papel',
    '      vec3 paper = vec3(0.965, 0.949, 0.945);',
    '      vec3 paperBright = vec3(0.996, 0.988, 0.984);',
    '      vec3 inkCarbon = vec3(0.082, 0.088, 0.106);',
    '      vec3 inkGraphite = vec3(0.28, 0.225, 0.245);',
    '      vec3 inkWash = vec3(0.62, 0.53, 0.55);',
    '      vec3 inkCrimson = vec3(0.58, 0.075, 0.115);',
    '',
    '      // Curva tonal fotográfica continua desde luminancia real: piel luminosa y limpia en reposo, negros profundos en ojos y pelo',
    '      float yNorm = clamp(Y * mix(1.70, 2.45, faceZone), 0.0, 1.0);',
    '      float baseTone = pow(yNorm, 0.58);',
    '      float eclipseDim = mix(0.55, 1.0, smoothstep(0.04, 0.48, Lreach));',
    '      float lightMod = mix(0.60, 1.08, key) * mix(0.36, 1.0, uReveal) * eclipseDim;',
    '      float tone = clamp(baseTone * lightMod * (1.0 - smoothstep(0.56, 0.68, p.y) * smoothstep(0.24, 0.40, baseTone)), 0.0, 0.97);',
    '',
    '      // Huecograbado en tinta sobre papel #F6F2F1: carbón profundo -> grafito cálido -> aguada suave -> papel',
    '      vec3 darkToMid = mix(inkCarbon, inkGraphite, smoothstep(0.06, 0.38, tone));',
    '      vec3 midToLight = mix(darkToMid, inkWash, smoothstep(0.30, 0.68, tone));',
    '      float terminatorInk = smoothstep(0.20, 0.48, tone) * (1.0 - smoothstep(0.48, 0.78, tone));',
    '      midToLight = mix(midToLight, inkCrimson, terminatorInk * (1.0 - key * 0.6) * 0.11 * faceZone);',
    '      vec3 targetPaper = mix(paper, paperBright, pow(max(key, 0.0), 1.3) * 0.75);',
    '      vec3 printed = mix(midToLight, targetPaper, smoothstep(0.26, 0.89, tone));',
    '',
    '      // Contraluz del agujero blanco en pelo y hombros: luz blanca que abre la tinta + fino halo carmesí',
    '      float rimW = validRim * (0.44 + 0.56 * uReveal);',
    '      float crimsonHalo = softWrap * (1.0 - fineRim * 0.65) * rimFocus * (0.20 + 0.18 * nearCorona) * rimW;',
    '      printed = mix(printed, inkCrimson, clamp(crimsonHalo, 0.0, 0.36));',
    '      float whiteEdge = pow(max(fineRim, 0.0), 1.30) * rimFocus * strandMod * 0.82 * rimW;',
    '      float whiteWrap = softWrap * pow(max(rimAlign, 0.0), 2.1) * 0.20 * rimW;',
    '      printed = mix(printed, paperBright, clamp(whiteEdge + whiteWrap, 0.0, 0.90));',
    '',
        '      float bottomWash = smoothstep(-0.95, -0.45, p.y) * (1.0 - smoothstep(0.62, 1.12, abs(p.x)));',
    '      portraitCol = mix(eclipseCol, printed, bottomWash);',
    '    }',
    '',
        '    finalCol = mix(eclipseCol, portraitCol, photo.a);',
    '  }',
    '  // El borde cercano del disco pasa por delante del pecho',
    '  float efF = 1.0 - smoothstep(3.3, 4.45, bqRaw);',
    '  if(uTheme > 0.5) finalCol = mix(finalCol, front.rgb / max(front.a, 1e-3), front.a * efF);',
    '  else { vec3 cf = 1.0 - exp(-front.rgb * 1.28); finalCol = mix(finalCol, cf, clamp(max(front.a, max(cf.r, max(cf.g, cf.b))), 0.0, 1.0) * efF); }',
    '',
    '  // Grano fílmico / fibra de papel sutilísima (evita banding de 8 bits; estático en motion=reduce)',
    '  float grainSeed = hs(px + fract(uTime * 0.13) * 100.0);',
    '  finalCol += (grainSeed - 0.5) * (uTheme > 0.5 ? 0.011 : 0.008);',
    '  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  var gl = null;
  var prog = null;
  var uniforms = {};
  var texPhoto = null;
  var texRim = null;
  var rafId = 0;
  var lastNow = 0;
  var visibleEnPantalla = true;
  var dprScale = Math.min(global.devicePixelRatio || 1, 1.5);
  var slowFrames = 0;
  var cw = 0, ch = 0, cssW = 0, cssH = 0, scaleCSS = 160;

  function compilarShader(tipo, fuente) {
    var s = gl.createShader(tipo);
    gl.shaderSource(s, fuente);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function iniciarWebGL(img) {
    try {
      gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
      });
    } catch (e) {
      gl = null;
    }
    if (!gl) return false;

    var vs = compilarShader(gl.VERTEX_SHADER, VERT_SRC);
    var fs = compilarShader(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return false;

    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var nombres = ['uRes', 'uCenter', 'uScale', 'uTime', 'uLight', 'uReveal', 'uTheme', 'uPhoto', 'uRim'];
    for (var i = 0; i < nombres.length; i++) {
      uniforms[nombres[i]] = gl.getUniformLocation(prog, nombres[i]);
    }

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);

    texPhoto = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texPhoto);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    var mapa = construirMapaBorde(img);
    texRim = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texRim);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mapa.width, mapa.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, mapa.data);

    gl.uniform1i(uniforms.uPhoto, 0);
    gl.uniform1i(uniforms.uRim, 1);
    return true;
  }

  function calcularEscala(w, h) {
    // La cabeza ocupa cerca de un tercio del alto y el arco del agujero la rodea entera
    return Math.max(150, Math.min(390, Math.min(w * 0.52, h * 0.366)));
  }

  function redimensionar() {
    cssW = global.innerWidth || document.documentElement.clientWidth || 390;
    cssH = global.innerHeight || document.documentElement.clientHeight || 844;
    scaleCSS = calcularEscala(cssW, cssH);

    // El aro interactivo para foco de teclado abraza el retrato y el horizonte del eclipse
    var stagePx = Math.round(Math.min(Math.min(cssW, cssH) * 0.88, scaleCSS * 2.25));
    stage.style.width = stagePx + 'px';
    stage.style.height = stagePx + 'px';

    if (!gl) return;
    var targetW = Math.max(1, Math.round(cssW * dprScale));
    var targetH = Math.max(1, Math.round(cssH * dprScale));
    if (targetW !== cw || targetH !== ch) {
      cw = targetW;
      ch = targetH;
      canvas.width = cw;
      canvas.height = ch;
      gl.viewport(0, 0, cw, ch);
    }
  }

  function dibujarFallback() {
    if (!fbWrap || !fbCorona) return;
    var ox = Math.round(estado.lx * 36);
    var oy = Math.round(-estado.ly * 32);
    fbCorona.style.transform = 'translate3d(' + ox + 'px,' + oy + 'px,0)';
  }

  function dibujar() {
    if (!estado.ready) return;
    if (estado.fallback || !gl) {
      dibujarFallback();
      return;
    }
    redimensionar();
    var cx = cw * 0.5;
    var cy = ch * 0.47;
    var sc = scaleCSS * dprScale;
    var t = estado.motion === 'reduce' ? 3.4 : estado.elapsed;

    gl.useProgram(prog);
    gl.uniform2f(uniforms.uRes, cw, ch);
    gl.uniform2f(uniforms.uCenter, cx, cy);
    gl.uniform1f(uniforms.uScale, sc);
    gl.uniform1f(uniforms.uTime, t);
    gl.uniform2f(uniforms.uLight, estado.lx, estado.ly);
    gl.uniform1f(uniforms.uReveal, estado.reveal);
    gl.uniform1f(uniforms.uTheme, estado.theme === 'light' ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function debeAnimar() {
    return estado.ready && !estado.fallback && estado.motion !== 'reduce' && !document.hidden && visibleEnPantalla;
  }

  function detenerLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastNow = 0;
  }

  function bucle(now) {
    rafId = 0;
    if (!debeAnimar()) {
      lastNow = 0;
      return;
    }
    var dt = lastNow ? (now - lastNow) / 1000 : 0.016;
    // Calidad adaptable para celulares modestos: baja resolución interna si cae bajo ~33 fps sostenidos
    if (lastNow && dt > 0.005 && dt < 0.15) {
      slowFrames = slowFrames * 0.94 + (dt > 0.031 ? 1 : 0) * 0.06;
      if (slowFrames > 0.62 && dprScale > 0.75) {
        dprScale = Math.max(0.75, dprScale * 0.85);
        slowFrames = 0;
        cw = 0;
      }
    }
    lastNow = now;
    var prevUi = estado.ui;
    estado = E.transicion(estado, { tipo: 'TICK', dt: dt });
    if (estado.ui !== prevUi) stage.dataset.estado = estado.ui;
    dibujar();
    if (debeAnimar()) rafId = requestAnimationFrame(bucle);
  }

  function asegurarLoopOPintar() {
    sincronizarAtributos();
    if (debeAnimar()) {
      if (!rafId) rafId = requestAnimationFrame(bucle);
    } else {
      detenerLoop();
      dibujar();
    }
  }

  function clienteAEspacioRetrato(clientX, clientY) {
    var cx = cssW * 0.5;
    var cy = cssH * 0.53; // En CSS +y baja; el centro óptico está en 1 - 0.47 = 0.53 desde arriba
    return {
      px: (clientX - cx) / Math.max(scaleCSS, 1),
      py: (cy - clientY) / Math.max(scaleCSS, 1)
    };
  }

  function manejarPuntero(clientX, clientY) {
    var pt = clienteAEspacioRetrato(clientX, clientY);
    estado = E.transicion(estado, { tipo: 'PUNTERO', px: pt.px, py: pt.py });
    stage.dataset.estado = estado.ui;
    if (estado.motion === 'reduce' || estado.fallback) dibujar();
    else asegurarLoopOPintar();
  }

  // Eventos de mouse y dedo
  var arrastrandoToque = false;
  global.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' && !arrastrandoToque) return;
    manejarPuntero(e.clientX, e.clientY);
  }, { passive: true });

  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') {
      arrastrandoToque = true;
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    }
    manejarPuntero(e.clientX, e.clientY);
  });

  global.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'touch') arrastrandoToque = false;
  }, { passive: true });

  global.addEventListener('pointercancel', function () {
    arrastrandoToque = false;
  }, { passive: true });

  document.addEventListener('pointerleave', function () {
    estado = E.transicion(estado, { tipo: 'SALIR' });
    stage.dataset.estado = estado.ui;
    if (estado.motion === 'reduce' || estado.fallback) dibujar();
  });

  // Teclado accesible sobre el escenario
  stage.addEventListener('keydown', function (e) {
    var mapa = {
      ArrowLeft: 'izq', a: 'izq', A: 'izq',
      ArrowRight: 'der', d: 'der', D: 'der',
      ArrowUp: 'mas', w: 'mas', W: 'mas',
      ArrowDown: 'menos', s: 'menos', S: 'menos',
      Home: 'reset', Escape: 'reset', '0': 'reset', ' ': 'reset'
    };
    var acc = mapa[e.key];
    if (!acc) return;
    e.preventDefault();
    estado = E.transicion(estado, { tipo: 'TECLA', accion: acc });
    stage.dataset.estado = estado.ui;
    anunciarLuz();
    if (estado.motion === 'reduce' || estado.fallback) dibujar();
    else asegurarLoopOPintar();
  });

  // Comunicación en vivo con el padre (iframe) y preferencias del sistema
  global.addEventListener('message', function (e) {
    var d = e && e.data;
    if (!d || typeof d !== 'object') return;
    if (!('theme' in d) && !('lang' in d) && !('motion' in d)) return;
    estado = E.transicion(estado, {
      tipo: 'PREFS',
      theme: d.theme,
      lang: d.lang,
      motion: d.motion
    });
    anunciarLuz();
    asegurarLoopOPintar();
  });

  var mqMotion = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (mqMotion && mqMotion.addEventListener) {
    mqMotion.addEventListener('change', function (ev) {
      var q = new URLSearchParams(location.search);
      if (q.get('motion') === 'reduce') return;
      estado = E.transicion(estado, { tipo: 'PREFS', motion: ev.matches ? 'reduce' : 'normal' });
      asegurarLoopOPintar();
    });
  }

  global.addEventListener('resize', function () {
    dprScale = Math.min(global.devicePixelRatio || 1, 1.5);
    cw = 0;
    redimensionar();
    dibujar();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) detenerLoop();
    else asegurarLoopOPintar();
  });

  if ('IntersectionObserver' in global) {
    new IntersectionObserver(function (entries) {
      if (!entries.length) return;
      visibleEnPantalla = entries[0].isIntersecting;
      if (!visibleEnPantalla) detenerLoop();
      else asegurarLoopOPintar();
    }, { threshold: 0.01 }).observe(stage);
  }

  // Carga de la foto real de Juan e inicio
  sincronizarAtributos();
  redimensionar();

  var img = new Image();
  img.decoding = 'async';
  img.onload = function () {
    var ok = iniciarWebGL(img);
    if (!ok) {
      canvas.hidden = true;
      if (fbWrap) fbWrap.hidden = false;
    }
    estado = E.transicion(estado, { tipo: 'LISTO', fallback: !ok });
    anunciarLuz();
    asegurarLoopOPintar();
  };
  img.onerror = function () {
    canvas.hidden = true;
    if (fbWrap) fbWrap.hidden = false;
    estado = E.transicion(estado, { tipo: 'LISTO', fallback: true });
    asegurarLoopOPintar();
  };
  img.src = './retrato.png';
})(window);
