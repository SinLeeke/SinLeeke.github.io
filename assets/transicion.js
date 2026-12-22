/* Cambio de tema: a oscuro la página se dobla como tela y cae al agujero; a claro el agujero revienta y sus granos se posan hasta formar la página.
   window.Transicion.cambiar(fn): fn() cambia el tema de golpe; todo lo demás pasa en un lienzo encima.
   1. pinta() dibuja en un canvas lo que se ve de la página, leyendo el DOM: esa es la textura que se deforma.
   2. Un shader dobla la textura con caída libre real; otro mueve partículas de la misma página; el brillo va al final.
   3. Donde la página vieja ya no está, el lienzo es transparente y se ve el sitio nuevo, vivo. Por eso no hay corte al terminar. */
(() => {
  const root = document.documentElement, TAU = Math.PI * 2;
  const LENTO = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, seg = (t, a, b) => lim((t - a) / (b - a)), sua = u => u * u * (3 - 2 * u), mez = (a, b, u) => a + (b - a) * u;

  /* ---------- la página como textura: se dibuja lo visible, en el orden del DOM ---------- */
  const rg = document.createRange(), ANCHO = [[92, 'condensed'], [106, 'normal'], [118.7, 'semi-expanded'], [137, 'expanded'], [999, 'extra-expanded']];
  const partes = s => s.split(/,(?![^(]*\))/).map(x => x.trim()), hay = c => c && c !== 'transparent' && !/^rgba\(.*, 0\)$|\/ 0\)$/.test(c);
  function pinta(W, H, esc, sinHoyo) {
    const cv = document.createElement('canvas'); cv.width = Math.round(W * esc); cv.height = Math.round(H * esc);
    const g = cv.getContext('2d', { alpha: false }), Z = +getComputedStyle(document.body).zoom || 1; g.scale(cv.width / W, cv.height / H);
    const forma = (r, R, m = 0) => { g.beginPath(); const a = [r.left + m, r.top + m, Math.max(0, r.width - 2 * m), Math.max(0, r.height - 2 * m)]; R ? g.roundRect(...a, R.map(v => Math.max(0, v - m))) : g.rect(...a); };
    const radio = (cs, r) => { const q = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(k => { const v = cs['border' + k + 'Radius'], n = parseFloat(v); return Math.min(v.includes('%') ? n / 100 * r.width : n * Z, r.width / 2, r.height / 2); }); return q.some(v => v > 0) ? q : null; };
    const grad = (s, r) => { // linear-gradient(ángulo, color posición, …)
      const m = /^linear-gradient\((.*)\)$/.exec(partes(s)[0]); if (!m) return null; const q = partes(m[1]), a = (/deg$/.test(q[0]) ? parseFloat(q.shift()) : 180) * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), L = (Math.abs(r.width * dx) + Math.abs(r.height * dy)) / 2, x = r.left + r.width / 2, y = r.top + r.height / 2;
      const l = g.createLinearGradient(x - dx * L, y - dy * L, x + dx * L, y + dy * L); q.forEach((c, i) => { const p = /^(.*?)(?: (-?[\d.]+)%)?$/.exec(c); l.addColorStop(lim(p[2] ? p[2] / 100 : i / (q.length - 1)), p[1]); }); return l; };
    const caja = (cs, r, R) => {
      const sm = cs.boxShadow === 'none' ? [] : partes(cs.boxShadow).map(s => /^(.+?\)) (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px( inset)?$/.exec(s)).filter(m => m && +m[4] === 0).reverse();
      for (const m of sm) if (!m[6]) { g.fillStyle = m[1]; const e = +m[5]; g.beginPath(); g.roundRect(r.left - e + +m[2], r.top - e + +m[3], r.width + 2 * e, r.height + 2 * e, R ? R.map(v => v + e) : 0); g.fill(); }
      if (hay(cs.backgroundColor)) { g.fillStyle = cs.backgroundColor; forma(r, R); g.fill(); }
      if (cs.backgroundImage !== 'none') { let l = null; try { l = grad(cs.backgroundImage, r); } catch (e) {} if (l) { g.fillStyle = l; forma(r, R); g.fill(); } }
      for (const m of sm) if (m[6]) { g.save(); forma(r, R); g.clip(); g.fillStyle = m[1]; g.fillRect(r.left, r.top, r.width, +m[3]); g.restore(); }
      const b = ['Top', 'Right', 'Bottom', 'Left'].map(k => [cs['border' + k + 'Style'] === 'none' ? 0 : parseFloat(cs['border' + k + 'Width']) * Z, cs['border' + k + 'Color']]);
      if (b.every(x => x[0] && x[0] === b[0][0] && x[1] === b[0][1])) { if (hay(b[0][1])) { g.strokeStyle = b[0][1]; g.lineWidth = b[0][0]; forma(r, R, b[0][0] / 2); g.stroke(); } }
      else b.forEach(([w, c], i) => { if (!w || !hay(c)) return; g.fillStyle = c; i % 2 ? g.fillRect(i === 1 ? r.right - w : r.left, r.top, w, r.height) : g.fillRect(r.left, i ? r.bottom - w : r.top, r.width, w); });
    };
    const letra = cs => { const st = parseFloat(cs.fontStretch) || 100, k = ANCHO.find(a => st < a[0])[1], ls = parseFloat(cs.letterSpacing) || 0, f = parseFloat(cs.fontSize) * Z;
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${k === 'normal' ? '' : k + ' '}${f}px ${cs.fontFamily}`; if ('fontStretch' in g) g.fontStretch = k; if ('letterSpacing' in g) g.letterSpacing = ls * Z + 'px'; return f; };
    const linea = (t, x, y, an, cs) => { // una línea de texto en su lugar exacto; el ancho se ajusta al que midió el navegador
      const k = an ? an / (g.measureText(t).width || an) : 1, tr = parseFloat(cs.webkitTextStrokeWidth) || 0, c = cs.webkitTextFillColor || cs.color; g.save(); g.translate(x, y); if (Math.abs(k - 1) > .002) g.scale(k, 1);
      if (hay(c)) { g.fillStyle = c; g.fillText(t, 0, 0); } if (tr) { g.strokeStyle = cs.webkitTextStrokeColor; g.lineWidth = tr * Z; g.miterLimit = 4; g.strokeText(t, 0, 0); } g.restore(); };
    const texto = (n, cs) => {
      const s = n.nodeValue; if (!/\S/.test(s)) return; rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); if (q.bottom <= 0 || q.top >= H || q.right <= 0 || q.left >= W) return;
      const f = letra(cs), ls = [], re = /\S+/g; let m, l = null;
      while ((m = re.exec(s))) { rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const rs = rg.getClientRects();
        for (let i = 0, a = m.index, d = rs.length > 1 ? 1 : m[0].length; a < m.index + m[0].length; a += d, i++) { let r = rs[0]; if (d === 1) { rg.setStart(n, a); rg.setEnd(n, a + 1); r = rg.getClientRects()[0]; } if (!r) continue; // palabra partida en dos líneas: letra por letra
          if (l && Math.abs(r.top - l.t) < 2 && r.left >= l.r - 2) { l.b = a + d; l.r = r.right; } else ls.push(l = { a, b: a + d, x: r.left, r: r.right, t: r.top, h: r.height }); } }
      const M = g.measureText('Hg'), A = M.fontBoundingBoxAscent || f * .88, D = M.fontBoundingBoxDescent || f * .21, su = cs.textDecorationLine.includes('underline');
      for (l of ls) { if (l.t > H || l.t + l.h < 0) continue; let t = s.slice(l.a, l.b).replace(/\s+/g, ' '); if (cs.textTransform === 'uppercase') t = t.toUpperCase(); const y = l.t + (l.h - A - D) / 2 + A; linea(t, l.x, y, l.r - l.x, cs);
        if (su) { g.fillStyle = cs.textDecorationColor; g.fillRect(l.x, Math.round(y + (parseFloat(cs.textUnderlineOffset) || f * .1)), l.r - l.x, parseFloat(cs.textDecorationThickness) || 1); } }
    };
    const foto = (el, cs, r, R) => {
      const w = el.naturalWidth || el.videoWidth || el.width, h = el.naturalHeight || el.videoHeight || el.height; if (!w || !h) return; let a = [0, 0, w, h];
      if (cs.objectFit === 'cover') { const k = Math.max(r.width / w, r.height / h), p = cs.objectPosition.split(' ').map(v => parseFloat(v) / 100); a = [(w - r.width / k) * p[0], (h - r.height / k) * p[1], r.width / k, r.height / k]; }
      g.save(); if (R) { forma(r, R); g.clip(); } if (cs.filter !== 'none' && 'filter' in g) g.filter = cs.filter; g.imageSmoothingEnabled = cs.imageRendering !== 'pixelated'; try { g.drawImage(el, ...a, r.left, r.top, r.width, r.height); } catch (e) {} g.restore();
    };
    const dibujo = (el, r) => { // iconos y trazos SVG
      const b = el.viewBox.baseVal, w = b && b.width || r.width, h = b && b.height || r.height; let x = r.width / w, y = r.height / h; if (el.getAttribute('preserveAspectRatio') !== 'none') x = y = Math.min(x, y);
      g.save(); g.translate(r.left + (r.width - w * x) / 2, r.top + (r.height - h * y) / 2); g.scale(x, y); if (b) g.translate(-b.x, -b.y);
      el.querySelectorAll('path,circle,polygon').forEach(f => { const c = getComputedStyle(f), p = new Path2D(f.tagName === 'path' ? f.getAttribute('d') : f.tagName === 'polygon' ? 'M' + f.getAttribute('points') + 'Z' : ''); if (f.tagName === 'circle') p.arc(+f.getAttribute('cx'), +f.getAttribute('cy'), +f.getAttribute('r'), 0, TAU);
        const o = g.globalAlpha; g.globalAlpha = o * c.opacity; if (hay(c.fill) && c.fill !== 'none') { g.fillStyle = c.fill; g.fill(p); } if (hay(c.stroke) && c.stroke !== 'none') { g.strokeStyle = c.stroke; g.lineWidth = parseFloat(c.strokeWidth); g.lineCap = c.strokeLinecap; g.lineJoin = c.strokeLinejoin; g.setLineDash(c.strokeDasharray === 'none' ? [] : c.strokeDasharray.split(/[ ,]+/).map(parseFloat)); g.stroke(p); g.setLineDash([]); } g.globalAlpha = o; });
      g.restore(); };
    const adorno = (el, r, lado) => { // ::before y ::after que se ven: guiones de lista, números y asteriscos
      const c = getComputedStyle(el, lado), t = c.content; if (!t || t === 'none' || t === 'normal' || c.display === 'none') return;
      const x = r.left + (parseFloat(c.left) || 0) * Z + (parseFloat(c.marginLeft) || 0) * Z, y = r.top + (parseFloat(c.top) || 0) * Z;
      if (t === '""') { if (c.position === 'absolute') { const q = { left: x, top: y, width: parseFloat(c.width) * Z, height: parseFloat(c.height) * Z }; q.right = q.left + q.width; q.bottom = q.top + q.height; caja(c, q, radio(c, q)); } return; }
      const s = t[0] === '"' ? t.slice(1, -1) : String([...el.parentNode.children].indexOf(el) + 1).padStart(2, '0'), f = letra(c), M = g.measureText(s);
      if (c.position === 'absolute') linea(s, x, y + (M.fontBoundingBoxAscent || f), 0, c); else linea(s, r.right - (parseFloat(c.marginRight) || 0) * Z - M.width, r.top + r.height / 2 + f * .33, 0, c); };
    const nodo = (el, al) => {
      const r = el.getBoundingClientRect(), nada = !r.width && !r.height; if (nada ? !el.firstElementChild : r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= W) return;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || !(al *= +cs.opacity)) return; g.globalAlpha = al;
      if (el.tagName === 'svg') return dibujo(el, r);
      const R = radio(cs, r), ci = /^inset\((.+?)(?: round .*)?\)$/.exec(cs.clipPath), co = cs.overflowX !== 'visible';
      if (ci) { const q = ci[1].split(' ').map((v, i) => parseFloat(v) * (v.includes('%') ? (i % 2 ? r.width : r.height) / 100 : 1)), a = q[0], b = q[1] ?? a, c = q[2] ?? a, d = q[3] ?? b; g.save(); g.beginPath(); g.rect(r.left + d, r.top + a, Math.max(0, r.width - b - d), Math.max(0, r.height - a - c)); g.clip(); }
      if (el.classList.contains('mo-io__cover')) { const p = cs.getPropertyValue.bind(cs); g.save(); g.beginPath(); g.rect(r.left, r.top, r.width, r.height); g.arc(r.left + parseFloat(p('--mo-cx')), r.top + parseFloat(p('--mo-cy')), parseFloat(p('--mo-r')) || 0, 0, TAU, true); g.clip('evenodd'); caja(cs, r, R); g.restore(); return; }
      caja(cs, r, R);
      if (el.matches('li,.phone,.xp article')) adorno(el, r, '::before');
      if (/^(IMG|CANVAS|VIDEO)$/.test(el.tagName)) foto(el, cs, r, R);
      else if (el.type === 'range') { const x = r.left + r.width / 2, k = (el.value - el.min) / (el.max - el.min), y = r.bottom - 8 - k * (r.height - 16); g.fillStyle = cs.color; g.globalAlpha = al * .3; g.fillRect(x - 3, r.top, 6, r.height); g.globalAlpha = al; g.fillStyle = cs.accentColor; g.fillRect(x - 3, y, 6, r.bottom - y); g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fill(); }
      else { if (co) { g.save(); forma(r, R); g.clip(); } for (const h of el.childNodes) { g.globalAlpha = al; if (h.nodeType === 3) texto(h, cs); else if (h.nodeType === 1) nodo(h, al); } if (co) g.restore(); }
      if (el.parentNode.className === 'track') { g.globalAlpha = al; adorno(el, r, '::after'); }
      if (ci) g.restore();
    };
    g.fillStyle = getComputedStyle(document.body).backgroundColor; g.fillRect(0, 0, W, H); const hijos = [...document.body.children].filter(e => !/^(SCRIPT|STYLE)$/.test(e.tagName) && e.id !== 'intro');
    for (const c of hijos) if (c.tagName === 'CANVAS' && c.style.display !== 'none' && !(sinHoyo && c === hoyo())) { const r = c.getBoundingClientRect(); try { g.drawImage(c, r.left, r.top, r.width, r.height); } catch (e) {} }
    hijos.filter(e => e.tagName !== 'CANVAS').sort((a, b) => (a.tagName === 'NAV') - (b.tagName === 'NAV')).forEach(e => nodo(e, 1));
    return cv;
  }
  const hoyo = () => [...document.querySelectorAll('body > canvas')].find(c => !c.id);

  /* ---------- shaders ---------- */
  const COMUN = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uP,uQ,uRu; uniform vec2 uR,uC,uPx;
uniform float uE,uT,uRo,uM,uH,uHv,uA,uAv,uG,uCa,uFu,uHa,uAn,uDi,uS,uSm,uDe,uTe,uPm,uPw,uUm,uCal,uIg,uPl,uRa,uZ;
float sv(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);} // smoothstep que también acepta los bordes al revés
float ga(float x){return exp(-x*x);}
float h1(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ru(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(uRu,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;} // ruido suave, leído de una textura chica
vec4 az(vec2 c){return texelFetch(uRu,ivec2(c)&255,0);} // cuatro números al azar por celda
float fb(vec2 p){float s=0.,a=.53;for(int i=0;i<4;i++){s+=a*ru(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
vec3 brasa(float x){ // la brasa del agujero del sitio
  vec3 c=mix(vec3(.30,.01,.04),vec3(.92,.12,.10),sv(0.,.3,x));c=mix(c,vec3(1.,.46,.16),sv(.25,.65,x));
  c=mix(c,vec3(1.,.83,.58),sv(.6,1.05,x));return mix(c,vec3(1.,.97,.93),sv(1.,1.6,x));}
// caída libre desde el reposo, al revés: qué punto de la página está ahora en p. A = hasta qué distancia ya se tragó el agujero.
// uPl: cerca del agujero la caída se aplana sobre el plano del disco
vec2 plano(vec2 d){d.y*=1.+uPl*sv(6.*uRo,uRo,length(d));return d;}
vec3 cae(vec2 p,float A){vec2 d=plano(p-uC);float r=max(length(d),.01),a=pow(r,1.5),q=pow(.5*(a+sqrt(a*a+4.*A*A*A)),.66667),g=uG*(sqrt(q/r)-1.),c=cos(g),s=sin(g);return vec3(uC+mat2(c,s,-s,c)*d*(q/r),q);}
float orilla(vec2 q){vec2 b=uR*.5,k=abs(q-b)-b+uRa;return uRa-length(max(k,0.))-min(max(k.x,k.y),0.);} // px hasta el borde de la página; uRa redondea las esquinas
// el frente de la explosión: distancia al centro corregida por sus irregularidades, y a qué hora llega
float frente(vec2 d){float r=length(d);vec2 n=d/max(r,.01);return r/(1.+.20*(fb(n*2.1+5.)-.5)+.05*(ru(n*9.)-.5));}
float llega(float rr){return uDe*pow(rr/uSm,1.613);}
// la página como granos irregulares: sem() es el centro de cada uno y miga() dice a cuál pertenece un punto
vec2 sem(vec2 c){return (c+.1+.8*az(c).ba)*uZ;}
vec2 miga(vec2 p){vec2 b=floor(p/uZ),m=b;float k=1e9;for(int i=0;i<9;i++){vec2 c=b+vec2(i%3-1,i/3-1),v=sem(c)-p;float q=dot(v,v);if(q<k){k=q;m=c;}}return m;}
float posa(vec2 c){return llega(frente(sem(c)-uC))*1.06+.05+.15*az(c+vec2(5.,41.)).r;} // a claro: cuándo se posa
`;
  const LLENO = COMUN + 'void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}';
  const CABEZA = 'out vec4 o;\nvoid main(){vec2 p=vec2(gl_FragCoord.x,uPx.y-gl_FragCoord.y)/uE,d=p-uC;float r=length(d);vec2 n=d/max(r,.01);float ja=h1(gl_FragCoord.xy+fract(uT)*61.);vec4 c=vec4(0.);\n';
  const HORIZONTE = `
  float ho=sv(uH+.9,uH-.9,r)*uHv;c=mix(c,vec4(0.,0.,0.,1.),ho);
  float x=r/max(uH,1.);c.rgb+=vec3(1.,.78,.55)*(ga((x-1.012)*30.)+.3*ga((x-1.04)*8.))*uAn*(1.-.4*n.x);
  if(uDi>0.){vec2 e=d/uRo;float q=length(e),st=.6+.7*ru(vec2(q*7.,atan(e.y,e.x)*2.+uT*3.)); // agujero prestado: cuando el del sitio quedó fuera de pantalla
    float ar=sv(1.,1.05,q)*exp(-(q-1.)*2.4)*st,ba=ga((e.y-.12)/(.05+.035*abs(e.x)))*sv(4.8,1.,abs(e.x))*(.6+.6*st)*sv(.2,1.1,q+.4);
    c.rgb+=brasa((ar+ba)*1.05)*(ar+ba)*1.2*uDi;}
  o=c;}`;
  const OSCURO = COMUN + CABEZA + `
  vec3 s=cae(p,uA);vec2 uv=s.xy/uR,gx=dFdx(uv),gy=dFdy(uv),n0=normalize(s.xy-uC+.001);
  float est=s.z/max(r,1.),tir=sv(1.3,4.2,est),fi=ru(n0*46.+s.z*.005)*.6+ru(n0*131.-s.z*.009)*.4;
  float co=sv(60.,460.,uA)*((fb(n0*6.+s.z*.003)-.45)*120.*(.22+tir)+(fi-.4)*110.*tir*tir*sv(1.02,.7,uA/uM)),e0=orilla(s.xy)-co,fw=max(length(vec2(dFdx(e0),dFdy(e0))),.02);
  for(int i=0;i<MUE;i++){vec3 q=cae(p,mix(uAv,uA,(float(i)+ja)/float(MUE)));c+=vec4(textureGrad(uP,q.xy/uR,gx,gy).rgb,1.)*clamp((orilla(q.xy)-co)/fw+.5,0.,1.);}
  c/=float(MUE);
  // la tela se frunce al pasar por un agujero más chico que ella: pliegues con luz y sombra
  vec2 m0=n0*11.+s.z*.0016,m1=vec2(.30,.22);c.rgb*=1.+((ru(m0)-ru(m0+m1))+(ru(m0*2.7)-ru(m0*2.7+m1))*.5)*sv(1.06,2.4,est);
  // el borde se quema apenas se despega de la pantalla
  float bd=max(e0/fw,0.),br=.25+1.15*ru(n0*19.+uT*1.1),k=uFu*c.a*sv(6.,70.,s.z-r);
  c.rgb*=mix(vec3(1.),vec3(.60,.34,.26),exp(-bd/(9.+9.*br))*k);c.rgb=mix(c.rgb,brasa(.35+.75*br)*(.7+.7*br)*c.a,exp(-bd*bd/(2.+5.*br))*k);` + `
  // cerca del horizonte la materia se tuesta, se oscurece y vuelve a salir como brasa
  float rf=length(plano(d)),te=pow(uH/max(rf,uH),1.5)*uCa,lu=dot(c.rgb,vec3(.3,.55,.15))/max(c.a,.01),dop=1.+.42*dot(n,vec2(-.97,.1));
  c.rgb*=mix(vec3(1.),vec3(.42,.17,.12),sv(.09,.40,te));c.rgb+=brasa(te*1.12*dop*(.5+.8*fi))*pow(max(te-.03,0.),1.25)*1.8*(.16+.95*lu)*dop*c.a;
  c.rgb+=brasa(.36)*uHa*exp(-max(rf-uH,0.)/(uRo*1.15))*(1.-c.a*.75);` + HORIZONTE;
  const CLARO = COMUN + CABEZA + `
  if(uTe<0.){ // se traga su propio disco y se comprime
    vec3 s=cae(p,uA);vec2 uv=s.xy/uR,gx=dFdx(uv),gy=dFdy(uv);
    for(int i=0;i<MUE;i++)c.rgb+=textureGrad(uP,cae(p,mix(uAv,uA,(float(i)+ja)/float(MUE))).xy/uR,gx,gy).rgb;
    c=vec4(c.rgb/float(MUE),1.);float te=exp(-r/(uRo*.9))*uCa;c.rgb*=1.+1.1*te;c.rgb+=brasa(te*.9)*te*te*.7;
    c.rgb+=vec3(1.,.88,.72)*ga(r/(uRo*(.05+.09*uCa)))*2.2*sv(.7,1.,uCa);
  }else{
    float rr=frente(d),z=rr-uS,w=uPw,le=z/w*exp(-z*z/(w*w*.5)),ed=max(uTe-llega(rr),0.);
    vec3 vi=textureLod(uP,cae(p-n*(uPm*exp(-max(z,0.)/w)+uPm*.5*le),uA).xy/uR,0.).rgb; // afuera: la página vieja, empujada y con la luz doblada
    float luz=uCal*exp(-max(z,0.)/(w*1.3));vi=vi*(1.+1.4*luz)+brasa(.30+.35*luz)*luz*.42;` + `
    vec2 ce=miga(p);float en=uTe-posa(ce),h=az(ce+vec2(19.,7.)).a; // entre el frente y los granos queda un vacío encendido
    c=vec4(z>0.?vi:mix(vi,vec3(.045,.03,.033),sv(0.,.1,ed))+brasa(.2)*uCal*.22*exp(-ed*9.),1.);
    if(en>0.){float k=exp(-en/.055);vec3 nu=mix(textureLod(uQ,p/uR,0.).rgb*mix(vec3(1.),vec3(.62,.50,.46),k),brasa(.45+.6*h)*1.1,exp(-en/.045)*step(.45,h));c=vec4(nu,1.)*sv(.03,.4,k)*sv(1.1*uRo,2.4*uRo,r)*uIg;} // el grano ya se posó: página nueva que todavía se enfría
    c.rgb+=vec3(1.,.80,.56)*ga(z/(1.6+w*.02))*(.25+uCal)*.6;` + `
    c.rgb+=vec3(1.,.90,.76)*exp(-r/(uRo*1.1))*exp(-uTe*16.)*1.4; // el golpe de luz, solo alrededor del agujero
  }` + HORIZONTE;
  const CUADRO = `
flat out vec4 vC;flat out vec3 vS;out vec2 vQ;uniform float uN;
void sale(vec2 a,vec2 b,float w,vec4 col,float cu){ // cápsula de a hasta b, de medio ancho w
  int k=gl_VertexID%6;vec2 q=vec2(k==1||k==2||k==4?1.:-1.,k==2||k==4||k==5?1.:-1.),e=(b-a)*step(distance(a,b),48.);float L=length(e),m=max(w,.7/uE);col*=w/m;vec2 d=L>.01?e/L:vec2(1.,0.);
  float me=L*.5+m;vec2 p=b-e*.5+d*q.x*me+vec2(-d.y,d.x)*q.y*m;vQ=vec2(q.x*me,q.y*m);vS=vec3(L*.5,m,cu);vC=col;gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0.,1.);} // si da un salto por detrás del agujero, va sin estela
void main(){
  float id=floor(float(gl_VertexID/6));vec2 ce=vec2(mod(id,uN),floor(id/uN)),p0=sem(ce);vec4 h=az(ce+vec2(19.,7.));
  gl_Position=vec4(3.,3.,3.,1.);vC=vec4(0.);vS=vec3(0.);vQ=vec2(0.);vec2 d0=p0-uC;float r0=length(d0);
`;
  const RESTOS = COMUN + CUADRO + `
  float tl=posa(ce),u=uTe/tl,v=max(uTe-.006,0.)/tl;if(uTe<=0.||u>=1.)return; // todos salen del centro al reventar; cada uno frena y se posa en su lugar de la página nueva
  float e1=1.-pow(1.-u,2.3),e2=1.-pow(1.-v,2.3),zz=(h.z*1.3-.35)*260.;vec2 la=vec2(-d0.y,d0.x)*(ru(d0*.02+7.)-.5);
  vec2 a=uC+(d0*e1+la*e1*(1.-e1))*900./(900.-zz*sin(u*3.1416)),b=uC+(d0*e2+la*e2*(1.-e2))*900./(900.-zz*sin(v*3.1416));
  float s=sv(.80,1.,u),T=max(1.25*exp(-uTe*(1.2+2.4*h.x))*(.35+1.3*fb(d0*.008+11.)),.22+.3*h.x);
  vec3 pa=mix(textureLod(uQ,p0/uR,0.).rgb*vec3(.62,.50,.46),brasa(.45+.6*h.w)*1.1,step(.45,h.w));
  sale(b,a,mix(.45+1.1*h.y*h.y+1.6*step(.985,h.w),uZ*.6,s),vec4(mix(brasa(T)*(.30+.80*T)*(.45+.9*h.z),pa,s),1.)*mix(.85,1.,s),1.-.5*s);
}`;
  const GRANO = COMUN + `flat in vec4 vC;flat in vec3 vS;in vec2 vQ;out vec4 o;
void main(){float q=length(vec2(max(abs(vQ.x)-vS.x,0.),vQ.y))/vS.y,a=mix(1.,sv(1.,.4,q),vS.z);o=vec4(vC.rgb*mix(1.,1.2-.6*q*q,vS.z),vC.a)*a;}`;
  const BRILLO = COMUN + 'uniform vec2 uD;uniform float uUm2;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/uPx*uE;vec3 s=vec3(0.);float t=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);vec3 c=texture(uP,u+uD*float(i)).rgb;if(uUm2>0.)c=max(c-1.,0.)*.8+c*clamp(c.r-c.b-.3,0.,1.)*.35;s+=min(c,vec3(4.))*w;t+=w;}o=vec4(s/t,1.);}';
  const FINAL = COMUN + 'uniform float uBr;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/uPx*uE;vec4 c=texture(uP,u);c.rgb+=texture(uQ,u).rgb*uBr;float m=max(c.r,max(c.g,c.b));if(m>1.)c.rgb=mix(c.rgb/m,vec3(1.,.965,.91),1.-1./m);c.rgb+=(h1(gl_FragCoord.xy)-.5)/255.*step(.004,c.r+c.g);o=min(c,vec4(1.));}';

  /* ---------- WebGL: se prepara en tiempo muerto y se reutiliza ---------- */
  let gl, lz, P = {}, cola = [], nace = 0, par, flot, roto = false, act = null;
  const F = { oscuro: [LLENO, OSCURO], claro: [LLENO, CLARO], brillo: [LLENO, BRILLO], final: [LLENO, FINAL], restos: [RESTOS, GRANO] };
  const usa = modo => modo === 'claro' ? ['claro', 'restos', 'brillo', 'final'] : ['oscuro', 'brillo', 'final'];
  const compila = (vs, fs) => { const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, x]) => { const o = gl.createShader(t); gl.shaderSource(o, x.replace(/MUE/g, LENTO ? '4' : '8')); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return { p, s, u: {} }; };
  const pon = (q, v) => { gl.useProgram(q.p); for (const k in v) { const l = k in q.u ? q.u[k] : (q.u[k] = gl.getUniformLocation(q.p, k)), x = v[k]; if (l) x.length ? gl.uniform2f(l, x[0], x[1]) : gl.uniform1f(l, x); } };
  function abre() { // el lienzo y el ruido
    if (gl !== undefined) return; lz = document.createElement('canvas'); lz.setAttribute('aria-hidden', 'true');
    gl = lz.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }); if (!gl) { gl = null; return; }
    lz.addEventListener('webglcontextlost', () => { roto = true; termina(); }); par = gl.getExtension('KHR_parallel_shader_compile'); flot = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('EXT_texture_filter_anisotropic'); nace = performance.now();
    const d = new Uint8Array(262144); let x = 7; for (let i = 0; i < 262144; i++) { x = Math.imul(x, 1664525) + 1013904223 | 0; d[i] = x >>> 24; } for (let i = 0; i < 65536; i++) d[i * 4 + 1] = d[(((i >> 8) + 17 & 255) << 8 | i + 37 & 255) * 4]; // el canal verde es el rojo corrido: así una lectura da ruido 3D
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
    const m = root.dataset.theme === 'light' ? 'oscuro' : 'claro'; cola = [...new Set([...usa(m), ...Object.keys(F)])];
  }
  const sigue = () => { const k = cola.shift(); if (k) P[k] = compila(...F[k]); return k; };
  const lista = (ks, ya) => gl && !roto && ks.every(k => P[k] && (P[k].ok || (par ? gl.getProgramParameter(P[k].p, par.COMPLETION_STATUS_KHR) : ya || performance.now() - nace > 1500))); // Firefox no avisa cuándo terminó: se le da tiempo antes de preguntar
  const revisa = ks => ks.every(k => { const q = P[k]; if (q.ok) return true; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { console.warn('transicion', k, gl.getProgramInfoLog(q.p), ...q.s.map(s => gl.getShaderInfoLog(s))); roto = true; return false; } gl.useProgram(q.p); ['uP', 'uQ', 'uRu'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(q.p, n), i)); return q.ok = true; });
  const ocio = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 160 }) : setTimeout(f, 60);
  function calienta() { // el primer dibujo de cada shader cuesta: se hace antes, en un píxel y de a uno por pausa
    if (act || !gl || roto) return; if (sigue()) { ocio(calienta); return; } const k = Object.keys(P).find(k => !P[k].calor);
    if (k) { if (!lista([k])) { setTimeout(() => ocio(calienta), 60); return; } if (!revisa([k])) return; P[k].calor = 1; gl.viewport(0, 0, 1, 1); gl.useProgram(P[k].p); gl.drawArrays(gl.TRIANGLES, 0, 3); ocio(calienta); return; }
    const m = document.getElementById('neb'), n = m && root.dataset.theme !== 'light' && m.getContext('webgl'); if (n) { n.viewport(0, 0, 1, 1); n.drawArrays(n.TRIANGLES, 0, 3); } // y el mármol del sitio, que aparece recién con el tema claro
  }
  const alCargar = () => setTimeout(() => ocio(() => { abre(); ocio(calienta); }), 200); document.readyState === 'complete' ? alCargar() : addEventListener('load', alCargar, { once: true });

  const textura = (cv, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, LENTO ? 4 : 12); } return t; };
  const lienzo = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); flot ? gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h) : gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };

  /* ---------- guion: cada valor en función del tiempo, en segundos ---------- */
  const DUR = { oscuro: 1.95, claro: 1.74 }, TB = .36, DE = 1.2; // TB: cuándo revienta. DE: cuánto tarda el frente en cruzar
  const traga = (t, a) => a.M * 1.1 * Math.pow(seg(t, 0, 1.62), 1.36);
  function guion(a, t) {
    const R = a.R, bh = window.__bh, u = { uR: [a.W, a.H], uC: a.C, uT: t, uRo: R, uM: a.M, uDi: 0, uHa: 0, uPl: 0, uRa: 0, uTe: t - TB, uIg: a.nueva ? 1 : 0 };
    if (a.modo === 'oscuro') {
      const abre = 1 - Math.pow(1 - seg(t, 0, .55), 3), fin = seg(t, 1.28, 1.68), va = a.presta ? sua(seg(t, 1.35, 1.9)) : 0;
      if (a.presta) a.C[1] = a.y + (1 - sua(seg(t, 0, .3))) * -R * .9 - va * R * 3.4;
      Object.assign(u, { uH: Math.max(.5, R * abre), uA: traga(t, a), uAv: traga(Math.max(0, t - .015), a), uG: .25 + .4 * seg(t, .2, 1.4), uCa: seg(t, .02, .3), uFu: sua(seg(t, .05, .3)), uPl: 1.35 * sua(seg(t, .3, 1.25)), uRa: Math.min(a.W, a.H) * .5 * sua(seg(t, .26, .95)),
        uHv: a.presta ? 1 : 1 - sua(fin), uAn: (a.presta ? .7 : .62 * (1 - sua(fin))) * seg(t, .03, .2), uHa: .4 * sua(seg(t, .2, .9)) * (1 - sua(seg(t, 1.25, 1.8))), uDi: a.presta ? sua(seg(t, .5, 1.3)) : 0 });
      if (bh) { bh.gs = lim(abre, .05); bh.ig = sua(seg(t, .2, 1.5)); } if (t > 1.3 && !a.luz) { a.luz = 1; const b = window.__bhPos; if (b) { b.flash = 1; b.trago = { t0: performance.now(), a: Math.PI }; } } // lo último que cae enciende el disco
    } else {
      const te = t - TB, c = seg(t, 0, .33), S = te > 0 ? a.Sm * Math.pow(lim(te / DE), .62) : 0;
      if (a.presta) a.C[1] = a.y;
      Object.assign(u, { uA: 2.5 * R * sua(c), uAv: 2.5 * R * sua(seg(t - .015, 0, .33)), uG: .30, uCa: te < 0 ? c : 0, uH: te < 0 ? R * (t < .14 ? 1 + .1 * sua(seg(t, 0, .14)) : mez(1.1, .04, Math.pow(seg(t, .14, .34), 2))) : .01, uHv: te < 0 ? seg(t, .01, .12) : 0, uAn: te < 0 ? seg(t, .01, .12) * (.6 + 1.6 * c * c) : 0,
        uS: Math.max(S, .01), uSm: a.Sm, uDe: DE, uPm: 70 * (1 - Math.exp(-S / 160)) * (1 - .5 * lim(te / DE)), uPw: 32 + .15 * S, uUm: mez(-.35, 1.2, Math.pow(seg(te, 0, .68), .85)), uCal: te > 0 ? 1.4 * Math.exp(-2.5 * te) : 0 });
      if (bh) { bh.ig = sua(seg(te, .04, 1.2)); const g = seg(te, 0, .75); bh.gs = te < 0 ? .3 : .3 + .7 * (1 - Math.pow(1 - g, 3)); }
    }
    return u;
  }
  function dibuja(a, t) {
    const u = guion(a, t), w = Math.round(lz.width * a.q), h = Math.round(lz.height * a.q), E = lz.width / a.W * a.q, F = a.F, tri = n => gl.drawArrays(gl.TRIANGLES, 0, n), toma = (i, x) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); };
    u.uE = E; u.uPx = [w, h]; u.uZ = a.z; gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, F[0].f); gl.viewport(0, 0, w, h); toma(1, a.nueva || a.vieja); toma(0, a.vieja); pon(P[a.modo], u); tri(3);
    if (a.modo === 'claro' && u.uTe > 0) { const pol = P.restos; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); pon(pol, u); pon(pol, { uN: a.nx }); tri(a.nx * a.ny * 6); gl.disable(gl.BLEND); }
    const bw = Math.round(F[1].w * a.q), bh = Math.round(F[1].h * a.q), paso = (de, a2, d, um) => { gl.bindFramebuffer(gl.FRAMEBUFFER, a2.f); gl.viewport(0, 0, bw, bh); toma(0, de.t); pon(P.brillo, { uPx: [bw, bh], uE: a.q, uD: d, uUm2: um }); tri(3); };
    paso(F[0], F[1], [1 / F[1].w * .8, 0], 1); paso(F[1], F[2], [0, 1.4 / F[1].h], 0); paso(F[2], F[1], [2.6 / F[1].w, 0], 0); paso(F[1], F[2], [0, 3 / F[1].h], 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, lz.width, lz.height); toma(1, F[2].t); toma(0, F[0].t); pon(P.final, { uPx: [lz.width, lz.height], uE: a.q, uBr: .85 }); tri(3); gl.activeTexture(gl.TEXTURE0);
  }

  /* ---------- arranque, cuadro a cuadro y limpieza ---------- */
  function termina() {
    const a = act; if (!a) return; act = null; a.hazFn(); clearTimeout(a.seguro); removeEventListener('resize', a.talla); a.el && a.el.remove(); if (a.F) { a.F.forEach(f => { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }); [a.vieja, a.nueva].forEach(t => t && gl.deleteTexture(t)); lz.width = lz.height = 1; }
    if (window.__bh) { window.__bh.ig = 1; window.__bh.gs = 1; } delete root.dataset.vt;
  }
  function cambiar(fn) {
    let hecho = false; const hazFn = () => { if (!hecho) { hecho = true; fn(); } };
    if (root.dataset.motion === 'reduce' || document.hidden) { termina(); hazFn(); return; }
    let antes = null; if (act) { const p = act; p.hazFn(); if (p.F && p.t !== undefined) { dibuja(p, p.t); antes = document.createElement('canvas'); antes.width = lz.width; antes.height = lz.height; antes.getContext('2d').drawImage(lz, 0, 0); } termina(); } // clic a mitad de camino: lo que se ve pasa a ser la página que cae o revienta
    abre(); while (gl && sigue()); const W = innerWidth, H = innerHeight, b = window.__bhPos, dentro = b && b.r && b.y > -b.r * .6 && b.y < H + b.r * .6, R = dentro ? b.r : Math.min(W, H) * (W < 700 ? .2 : .13), y = dentro ? b.y : b && b.y > H ? H : 0, x = lim(b && b.x || W / 2, W * .2, W * .8);
    const modo = root.dataset.theme === 'light' ? 'oscuro' : 'claro', M = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
    const a = act = { modo, W, H, C: [x, y], y, R, M, Sm: M * 1.14 + 60, presta: !dentro, hazFn, q: 1, t: undefined, n: 0, lento: 0 }; root.dataset.vt = modo === 'oscuro' ? 'cae' : 'estalla';
    a.talla = () => { if (Math.abs(innerWidth - W) > 2 || Math.abs(innerHeight - H) > 140) termina(); }; addEventListener('resize', a.talla); a.seguro = setTimeout(() => act === a && termina(), 5500);
    const pov = document.querySelector('#pov canvas'), s = document.getElementById('povl'), m = s && /(?:fila|row) ([A-G]).*?(\d+)/.exec(s.textContent); if (pov) dispatchEvent(new CustomEvent('seat-look', { detail: m ? 'ABCDEFG'.indexOf(m[1]) + '-' + (m[2] - 1) : null })); // la sala 3D se vuelve a dibujar para poder leerla
    let vueltas = 0; const parte = now => { if (act !== a) return; const ks = usa(modo); if (gl && !roto && !lista(ks, 1) && vueltas++ < 9) { requestAnimationFrame(parte); return; } try { lista(ks, 1) && revisa(ks) ? conGL(a, now, antes) : sinGL(a, now); } catch (e) { console.warn('transicion', e); termina(); } }; requestAnimationFrame(parte); // si los shaders aún compilan, espera unos cuadros
  }
  const encima = (a, el) => { el.style.cssText = `position:fixed;left:0;top:0;width:${a.W}px;height:${a.H}px;pointer-events:none;z-index:2147483647`; root.append(a.el = el); };
  function conGL(a, now, antes) {
    const { W, H } = a, esc = Math.min(devicePixelRatio || 1, 2, Math.sqrt((LENTO ? 1.9e6 : 5.2e6) / (W * H))), bh = window.__bh, b = window.__bhPos;
    if (bh && b) bh.draw(b, now); const pag = pinta(W, H, esc); if (antes) { const g = pag.getContext('2d'); g.drawImage(antes, 0, 0, W, H); }
    lz.width = pag.width; lz.height = pag.height; a.vieja = textura(pag, true); a.F = [lienzo(lz.width, lz.height), lienzo(lz.width >> 2, lz.height >> 2), lienzo(lz.width >> 2, lz.height >> 2)];
    a.z = Math.max(W < 700 ? 4 : 5, Math.sqrt(W * H / (LENTO ? 22000 : 56000))); a.nx = Math.ceil(W / a.z); a.ny = Math.ceil(H / a.z);
    a.t = 0; dibuja(a, 0); encima(a, lz); let u = now;
    const k = x => { if (act !== a) return; const dt = x - u; u = x; a.n++; a.t += Math.min(dt, 40) / 1000;
      try {
        if (a.n === 1) a.hazFn(); // la página vieja ya está encima: el tema cambia debajo sin que se note
        if (a.modo === 'claro') { if (a.n === 4) a.pag2 = pinta(W, H, esc, true); if (a.n === 6) { a.nueva = textura(a.pag2, false); a.pag2 = null; } }
        if (a.n > 6 && !document.hidden) { a.lento = a.lento * .85 + (dt > 23 ? .15 : 0); if (a.lento > .6 && a.q > .5) { a.q *= .75; a.lento = 0; } } // si el equipo no da, baja la resolución sin cortar
        if (a.t >= DUR[a.modo]) { termina(); return; } dibuja(a, a.t);
      } catch (e) { console.warn('transicion', e); termina(); return; }
      requestAnimationFrame(k); };
    requestAnimationFrame(k);
  }
  /* sin WebGL 2: la misma caída, por anillos en canvas 2D */
  function sinGL(a, now) {
    const { W, H, C: [x, y], R, M } = a, E = Math.min(1, Math.sqrt(9e5 / (W * H))), pag = pinta(W, H, E), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = pag.width; c.height = pag.height; const N = 90, ley = (r, A) => { const q = Math.pow(r, 1.5); return Math.pow((q + Math.sqrt(q * q + 4 * A * A * A)) / 2, 2 / 3); };
    const anillos = (A, de, emp) => { for (let i = 0; i < N; i++) { const r1 = de + (M - de) * Math.pow(i / N, 1.5), r2 = de + (M - de) * Math.pow((i + 1) / N, 1.5), r = (r1 + r2) / 2, r0 = Math.max(ley(r, A) - (emp ? emp * Math.exp(-(r - de) / 90) : 0), 1); if (r0 > M) break; const s = r / r0; g.save(); g.beginPath(); g.arc(x, y, r2 + .8, 0, TAU); g.arc(x, y, Math.max(r1 - .8, 0), 0, TAU, true); g.clip(); g.translate(x, y); g.scale(s, s); g.translate(-x, -y); g.drawImage(pag, 0, 0, W, H); g.restore(); } };
    const aro = (r, an, f, de = Math.max(r - an * .4, 0)) => { const q = g.createRadialGradient(x, y, de, x, y, r + an); [['255,247,237', 0], ['255,212,148', .12], ['255,117,41', .35], ['235,31,26', .65], ['77,3,10', 1]].forEach(([k, p]) => q.addColorStop(p, `rgba(${k},${f * (1 - p)})`)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r + an, 0, TAU); g.arc(x, y, de, 0, TAU, true); g.fill(); };
    const pone = t => { const u = guion(a, t); g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); g.clearRect(0, 0, W, H);
      if (a.modo === 'oscuro') { const A = traga(t, a), q = 1 - seg(t, 1.5, 1.9); anillos(A, 0); g.globalAlpha = q; aro(u.uH, R * .9, u.uCa, u.uH); g.globalAlpha = 1; if (q > 0) { g.globalAlpha = q; g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, u.uH, 0, TAU); g.fill(); g.globalAlpha = 1; } }
      else if (u.uTe < 0) { g.drawImage(pag, 0, 0, W, H); anillos(u.uA, 0); aro(u.uH, R * .7, u.uCa); g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, u.uH, 0, TAU); g.fill(); } else { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.arc(x, y, u.uS, 0, TAU, true); g.clip('evenodd'); g.drawImage(pag, 0, 0, W, H); g.restore(); anillos(u.uA, u.uS, u.uPm); aro(u.uS, 60 + u.uS * .1, lim(u.uCal * 1.2)); } };
    a.t = 0; pone(0); encima(a, c); let u = now; const k = q => { if (act !== a) return; a.t += Math.min(q - u, 40) / 1000; u = q; if (!a.n++) a.hazFn(); if (a.t >= DUR[a.modo]) { termina(); return; } pone(a.t); requestAnimationFrame(k); }; requestAnimationFrame(k);
  }
  window.Transicion = { cambiar };
})();
