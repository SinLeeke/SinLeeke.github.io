/* Retrato en órbitas. La foto nunca se mueve: es un campo de luz fijo, y lo que gira es el gas que pasa por él.
   Cada anillo tiene su profundidad y está escalado para calzar sólo desde el frente. De canto, los mismos anillos son un disco
   de acreción: la gravedad levanta la mitad de atrás sobre la sombra. Al abrirse, el agujero se cierra y queda la cara. */
(() => {
const root = document.documentElement, caja = document.getElementById('retrato');
let cv = caja.querySelector('canvas');
const q = new URLSearchParams(location.search), mq = matchMedia('(prefers-reduced-motion: reduce)');
const TXT = {
  es: 'Retrato de Juan José Gómez hecho de arcos de luz en órbita. Las flechas cambian el punto de vista. Enter lo vuelve un disco y lo arma de nuevo.',
  en: 'Portrait of Juan José Gómez made of orbiting arcs of light. Arrow keys change the point of view. Enter turns it into a disc and back.'
};

/* ---------- shaders ---------- */
const COMUN = `#version 300 es
precision highp float; precision highp int;
const float ROUT=1.7, TAU=6.2831853, RS=.128;
float hs(float n){return fract(sin(n*127.1)*43758.5453);}
vec3 brasa(float x){
  vec3 c=mix(vec3(.302,.012,.039),vec3(.922,.122,.102),smoothstep(0.,.34,x));
  c=mix(c,vec3(1.,.459,.161),smoothstep(.28,.62,x));
  c=mix(c,vec3(1.,.831,.58),smoothstep(.56,.86,x));
  return mix(c,vec3(1.,.969,.929),smoothstep(.84,1.1,x));}
`;
const VS = COMUN + `
uniform vec2 V,GIRO; uniform float S,P,PH,N,M,IMG,MASA,ROLL,FAR;
out vec2 vF; out vec3 vL; out float vD,vK,vR,vA,vVer; flat out float vI,vE;
vec4 lugar(float r0,float a,float fi,float k,float s1,float s2){
  float r=mix(RS*2.45+r0*(1.-RS*2.45/ROUT)+(s2-.5)*2.6*ROUT/N*step(.05,r0),r0,k); // de canto, anillos disparejos: sin muaré
  float z=(sin(fi*2.+s1*TAU)*.6+sin(fi*3.+s2*TAU)*.4)*.035+(s1-.5)*.13; z*=.22+2.6*k*(1.-k); // cada anillo ondula a su propia altura
  z+=.17*k*(1.-r0*r0);                                                // y al centro el pozo se vuelve relieve
  vec3 p=vec3(vec2(cos(a),sin(a))*r*(FAR-z)/FAR,z);                   // calza sólo desde el frente
  float inc=(1.-k)*1.47, ps=ROLL*(1.-k)+1.1*k*(1.-k), c=cos(ps), s=sin(ps);
  p.xy=mat2(c,-s,s,c)*p.xy;
  c=cos(inc); s=sin(inc); p=vec3(p.x,p.y*c+p.z*s,-p.y*s+p.z*c);
  c=cos(ps); s=sin(ps); p.xy=mat2(c,s,-s,c)*p.xy;
  c=cos(GIRO.y); s=sin(GIRO.y); p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);
  c=cos(GIRO.x); s=sin(GIRO.x); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);
  vec2 b=p.xy*FAR/(FAR-p.z); float ver=1.;
  float bl=max(length(b),1e-4), at=max(-p.z,0.), e2=2.*RS*MASA*FAR*at*at/(at+.06)/(FAR-p.z), rz=sqrt(bl*bl+4.*e2);
  if(IMG>0.) b*=.5*(bl+rz)/bl;                                        // lente: la luz de atrás rodea la sombra
  else { float t=.5*(rz-bl); b*=-t/bl; ver=smoothstep(RS*2.45,RS*2.75,t)*step(p.z,0.)*MASA; }
  return vec4(b,p.z,ver);
}
void main(){
  float i=float(gl_InstanceID), lado=float(gl_VertexID&1)*2.-1., fi=float(gl_VertexID>>1)/M*TAU;
  float r0=(i+.5)/N*ROUT, x=clamp(P*1.5-.5*(1.-r0/ROUT),0.,1.), k=x*x*x*(x*(x*6.-15.)+10.);
  float s1=hs(i+1.), s2=hs(i+71.), a=fi+s2*TAU-PH*pow(r0+.22,-1.5);
  vec4 A=lugar(r0,a,fi,k,s1,s2), B=lugar(r0,a+.012,fi+.012,k,s1,s2);
  vec2 t=B.xy-A.xy; t=length(t)>1e-6?normalize(t):vec2(1.,0.);
  float e=ROUT/N*S, an=mix(e*.4,e*1.15,k)+1.;
  vec2 g=A.xy*S+vec2(-t.y,t.x)*lado*an;
  vL=A.xyz; vF=r0*vec2(cos(a),sin(a)); vD=lado*an; vK=k; vR=r0; vA=fi; vVer=A.w; vI=i; vE=e;
  gl_Position=vec4(g/V,0.,1.);
}`;
const FS = COMUN + `
uniform sampler2D F; uniform float CLARO,G,DPR,IMG,MASA; uniform vec2 V;
in vec2 vF; in vec3 vL; in float vD,vK,vR,vA,vVer; flat in float vI,vE; out vec4 o;
float ruido(float x,float per,float s){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hs(mod(i,per)+s*19.7),hs(mod(i+1.,per)+s*19.7),f);}
void main(){
  float ver=vVer*((vL.z<0.||IMG<0.)?smoothstep(2.35,2.62,length(vL.xy)/(RS*MASA+1e-4)):1.); // nada de lo de atrás cruza la sombra
  if(ver<.01) discard;
  float u=vA/TAU, s=vI+3., na=2.+floor(hs(s)*4.), f=fract(u*na+hs(s+9.)); // cada anillo son 2 a 5 arcos con la punta afilada
  float corte=smoothstep(0.,.05,f)*smoothstep(1.,.95,f), punta=smoothstep(0.,.22,f)*smoothstep(1.,.78,f);
  float gas=ruido(u*9.,9.,s)*.6+ruido(u*31.,31.,s+.5)*.4;
  // disco: caliente adentro y del lado que viene hacia ti
  float dop=.62-.38*vF.x/max(vR,.01), borde=1.-smoothstep(1.05,ROUT,vR);
  float disco=(.16+.95*pow(1.-vR/ROUT,1.5))*(.35+1.1*gas)*(.35+dop)*borde;
  // cara: el tono de la foto manda
  vec2 uv=clamp(vF/2.2034+.5,.002,.998); uv.y=1.-uv.y;
  float tono=texture(F,vec2(uv.x*.5,uv.y)).r, sd=(texture(F,vec2(min(uv.x,.997)*.5+.5,uv.y)).r-.5)*28.;
  float dentro=smoothstep(.6,2.2,sd)*(1.-smoothstep(.86,1.08,vR));
  float hombro=smoothstep(-.47,-.62,vF.y);
  tono*=mix(1.,smoothstep(1.,5.5,sd),max(hombro,smoothstep(.45,.6,vF.y)));
  float luz=pow(clamp((tono-.06)/.84,0.,1.),1.18)*mix(1.,.72,hombro);
  float cerca=exp(-max(-sd,0.)/3.6)*(1.-smoothstep(.8,1.1,vR));
  float fuera=(.13+.30*cerca)*(.45+.9*gas)*(.3+1.1*dop)*borde;
  float chispa=smoothstep(.80,1.,ruido(u*7.,7.,s+.2))*smoothstep(.3,.9,gas); // destellos que viajan con el gas
  float vivo=(.84+.12*punta+.14*gas)*(1.+.2*chispa); corte=mix(corte,1.-.35*(1.-corte)*(1.-dentro),vK); float l, hw, al; vec3 c;
  float aa=.55/DPR, d=abs(vD);
  float enc=smoothstep(0.,1.,G*2.4-1.4*(1.-vR/ROUT)); // se enciende de afuera hacia adentro
  if(CLARO<.5){
    float cara=mix(fuera,luz*vivo,dentro);
    l=mix(disco,cara,vK)*corte;
    hw=vE*.5*mix(.10,.94,clamp(l,0.,1.));
    float nucleo=1.-smoothstep(hw-aa,hw+aa,d), halo=exp(-d/vE*2.6)*.24;
    float I=(nucleo*(.22+.9*l)*smoothstep(0.,.05,l)+halo*l)*enc*ver*mix(.26,1.,vK);
    c=brasa(l*1.12+.05)*I; al=min(1.,max(c.r,max(c.g,c.b)));
    o=vec4(c,al);
  } else {
    float tinta=1.-clamp((tono-.03)/.78,0.,1.)*.97; tinta=mix(tinta,tinta*.8,hombro);
    float cara=mix(fuera*.62,tinta*vivo,dentro);
    l=mix(disco*.8,cara,vK)*corte;
    hw=vE*.5*mix(.05,1.02,clamp(l,0.,1.))*mix(.5,1.,vK);
    al=(1.-smoothstep(hw-aa,hw+aa,d))*smoothstep(.01,.08,l)*enc*ver*mix(.5,1.,vK);
    vec3 rojo=mix(mix(vec3(.93,.36,.28),vec3(.80,.16,.15),vK),vec3(.66,.05,.09),smoothstep(.1,.45,l));
    float negro=mix(smoothstep(.35,.95,vR/ROUT)*.7,smoothstep(.68,.86,l)*dentro,vK);
    c=mix(rojo,vec3(.075,.06,.07),negro);
    o=vec4(c*al,al);
  }
  vec2 e=1.-abs(gl_FragCoord.xy/DPR/V-1.); o*=smoothstep(0.,.10,e.x)*smoothstep(0.,.10,e.y);
}`;
// la sombra: anillo de fotones en oscuro, núcleo de luz con borde de tinta en claro
const VQ = COMUN + `void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`;
const FQ = COMUN + `
uniform float CLARO,G,DPR,S,MASA; uniform vec2 V; out vec4 o;
void main(){
  vec2 p=(gl_FragCoord.xy/DPR-V)/S; float R=RS*2.6*MASA+1e-3, b=length(p)/R, v=smoothstep(.02,.35,MASA)*smoothstep(.55,1.,G);
  if(CLARO<.5){
    float w=1./(R*S), a=exp(-pow((b-1.01)/(.018+w),2.))+.28*exp(-pow((b-1.03)*8.,2.));
    vec3 c=vec3(1.,.78,.55)*a*.85*v*(.75-.3*p.x/R)+vec3(1.,.27,.09)*.15*exp(-max(b-1.,0.)*1.5)*smoothstep(.96,1.02,b)*v;
    o=vec4(c,min(1.,max(c.r,max(c.g,c.b))));
  } else {
    float w=1./(R*S), n=1.-smoothstep(.97,1.,b), a=exp(-pow((b-1.005)/(.016+w),2.))*.9, h=.14*exp(-max(b-1.,0.)*2.2)*smoothstep(.97,1.03,b);
    vec4 k=vec4(mix(vec3(1.),vec3(1.,.93,.91),b),1.)*n; k=k*(1.-h)+vec4(.75,.1,.14,1.)*h; k=k*(1.-a)+vec4(.55,.04,.1,1.)*a;
    o=k*v;
  }
  o=max(o+(hs(dot(gl_FragCoord.xy,vec2(.113,.417)))-.5)/255.*step(.002,o.a),0.); o.rgb=min(o.rgb,vec3(o.a)); // sin bandas
}`;

/* ---------- estado ---------- */
const E = { p: 0, g: 0, fase: 40, meta: 0, espera: 0, gx: 0, gy: 0, tx: 0, ty: 0, t: 0, visto: false };
let quieto = false, foto = null, motor = null, raf = 0, antes = 0, W = 0, H = 0, S = 1, sc = 1, lento = 0, N = 0, M = 0;

function gl2() {
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const prog = (v, f, us) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, src]) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(p, o); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s))); return null; }
    const u = {}; us.split(' ').forEach(k => { u[k] = gl.getUniformLocation(p, k); });
    return { p, u };
  };
  const A = prog(VS, FS, 'V GIRO S P PH N M IMG MASA ROLL FAR CLARO G DPR F'), Q = prog(VQ, FQ, 'V S CLARO G DPR MASA');
  if (!A || !Q) return null;
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foto);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
  return () => {
    const claro = root.dataset.theme === 'light' ? 1 : 0, dpr = cv.width / W;
    const kc = suave(Math.min(1, Math.max(0, E.p * 1.5 - .5))), masa = 1 - kc;
    const abierto = suave(Math.min(1, E.p * 1.15)), cabe = Math.min(1, W * .5 / (S * 1.78)), z = S * (cabe + (1 - cabe) * abierto);
    gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, claro ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
    if (masa > .02) {
      gl.useProgram(Q.p); const u = Q.u;
      gl.uniform2f(u.V, W / 2, H / 2); gl.uniform1f(u.S, z); gl.uniform1f(u.CLARO, claro); gl.uniform1f(u.G, E.g); gl.uniform1f(u.DPR, dpr); gl.uniform1f(u.MASA, masa);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.useProgram(A.p); const u = A.u;
    gl.uniform2f(u.V, W / 2, H / 2); gl.uniform2f(u.GIRO, E.gx, E.gy);
    for (const [k, v] of [['S', z], ['P', E.p], ['PH', E.fase], ['N', N], ['M', M], ['MASA', masa], ['ROLL', .09], ['FAR', 3.9], ['CLARO', claro], ['G', E.g], ['DPR', dpr]]) gl.uniform1f(u[k], v);
    for (const img of masa > .02 ? [-1, 1] : [1]) { gl.uniform1f(u.IMG, img); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (M + 1) * 2, N); }
  };
}

/* sin WebGL2: el mismo retrato, quieto, trazado en 2D */
function plano() {
  const viejo = cv; cv = viejo.cloneNode(); viejo.replaceWith(cv);
  const c = cv.getContext('2d'), m = document.createElement('canvas'), n = foto.naturalHeight; m.width = foto.naturalWidth; m.height = n;
  const mx = m.getContext('2d'); mx.drawImage(foto, 0, 0);
  const px = mx.getImageData(0, 0, m.width, n).data, en = (x, y, o) => px[(Math.min(n - 1, Math.max(0, y | 0)) * n * 2 + Math.min(n - 1, Math.max(0, x | 0)) + o) * 4] / 255;
  const BR = [[77, 3, 10], [235, 31, 26], [255, 117, 41], [255, 212, 148], [255, 247, 237]];
  const paso = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  return () => {
    const claro = root.dataset.theme === 'light', d = cv.width / W, e = 1.7 / N;
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    for (let i = 0; i < N; i++) for (let j = 0, r = (i + .5) * e; j < M; j++) {
      const a = j / M * 6.2832, a2 = (j + 1.15) / M * 6.2832, x = r * Math.cos(a), y = r * Math.sin(a), X = (x / 2.2034 + .5) * n, Y = (y / 2.2034 + .5) * n;
      const dentro = paso(.52, .58, en(X, Y, n)) * (1 - paso(.86, 1.08, r)), borde = Math.abs(y) > .45 ? paso(.54, .7, en(X, Y, n)) : 1, t = en(X, Y, 0) * (claro ? 1 : borde), fuera = .13 * (1 - paso(.8, 1.65, r)) * (1.2 - x / r * .6);
      const l = fuera * (1 - dentro) + dentro * (claro ? 1 - paso(.1, .86, t) * .97 : Math.pow(Math.min(1, Math.max(0, (t - .06) / .84)), 1.4)); if (l < .004) continue;
      const g = Math.min(3.99, l * 4), k = g | 0, col = claro ? (l > .6 ? [19, 15, 18] : [176, 20, 28]) : BR[k].map((v, z) => v + (BR[k + 1][z] - v) * (g - k));
      c.strokeStyle = 'rgb(' + col.map(Math.round) + ')'; c.globalAlpha = Math.min(1, l * 9); c.lineWidth = Math.max(.35, e * S * l * .94);
      c.beginPath(); c.arc(W / 2, H / 2, r * S, a, a2); c.stroke();
    }
  };
}

const suave = x => x * x * x * (x * (x * 6 - 15) + 10);
function medir() {
  W = caja.clientWidth; H = caja.clientHeight; if (!W || !H) return;
  S = Math.min(W * .485, H * .43);
  const real = Math.min(devicePixelRatio || 1, 2), e = Math.max(real < 1.5 ? 2.9 : 2.1, Math.min(3.4, S / 108)); // separación entre anillos: más fina en pantallas chicas, sin bajar de lo que la pantalla resuelve
  N = Math.round(1.7 * S / e); M = S > 260 ? 320 : 220;
  const d = (S < 260 ? 2 : real) * sc, // en chico dibuja al doble: sin eso los anillos hacen muaré
    w = Math.round(W * d), h = Math.round(H * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}
function pintar() { if (motor && W && H) motor(); }

function cuadro(ahora) {
  raf = 0; if (!activo()) return;
  const paso = ahora - antes, dt = antes && paso < 150 ? paso / 1000 : .016; antes = ahora;
  if (paso < 150) { // si el equipo no da abasto, baja la resolución interna
    lento = lento * .95 + (paso > 26 ? .05 : 0);
    if (lento > .6 && sc > .55) { sc *= .85; lento = 0; medir(); }
  }
  E.t += dt;
  E.g = Math.min(1, E.g + dt / .8);
  if (E.meta === 0 && E.p === 0 && (E.espera -= dt) <= 0) E.meta = 1;
  if (E.g > .5) E.p = E.meta ? Math.min(1, E.p + dt / 2.9) : Math.max(0, E.p - dt / 1.7);
  E.fase += dt * (.95 - .81 * suave(E.p));
  const s = 1 - Math.exp(-dt * 5), calma = suave(E.p);
  E.gx += ((E.tx + Math.sin(E.t * .53) * .05) * calma - E.gx) * s;
  E.gy += ((E.ty + Math.sin(E.t * .37 + 1) * .035) * calma - E.gy) * s;
  pintar(); pide();
}
const activo = () => motor && E.visto && !document.hidden && !quieto && !motor.fijo;
function pide() { if (!raf && activo()) raf = requestAnimationFrame(cuadro); }
function fijo() { E.p = 1; E.g = 1; E.meta = 1; E.fase = 40; E.gx = E.tx; E.gy = E.ty; pintar(); }

function aplica(o) {
  if (o.theme === 'dark' || o.theme === 'light') root.dataset.theme = o.theme;
  if (o.lang === 'es' || o.lang === 'en') { root.dataset.lang = root.lang = o.lang; }
  if ('motion' in o) o.motion === 'reduce' ? root.dataset.motion = 'reduce' : delete root.dataset.motion;
  else if (mq.matches && !root.dataset.motion) root.dataset.motion = 'reduce';
  caja.setAttribute('aria-label', TXT[root.dataset.lang]);
  const q2 = root.dataset.motion === 'reduce';
  if (q2 !== quieto) { quieto = q2; E.tx = E.ty = 0; antes = 0; }
  if (quieto || motor && motor.fijo) fijo(); else pintar();
  pide();
}

/* ---------- entrada ---------- */
const MAX = .2;
let bajo = null, arrastro = false;
const mira = e => { const b = caja.getBoundingClientRect(), r = Math.min(b.width, b.height) * .6; E.tx = MAX * Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / r)); E.ty = MAX * .8 * Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / r)); };
const suelta = () => { E.tx = E.ty = 0; };
caja.addEventListener('pointerdown', e => { bajo = [e.clientX, e.clientY]; arrastro = false; });
caja.addEventListener('pointermove', e => {
  if (quieto) return;
  if (bajo && Math.hypot(e.clientX - bajo[0], e.clientY - bajo[1]) > 8) arrastro = true;
  mira(e);
});
caja.addEventListener('pointerup', e => { bajo = null; if (e.pointerType !== 'mouse') suelta(); });
caja.addEventListener('pointercancel', () => { bajo = null; suelta(); });
caja.addEventListener('pointerleave', suelta);
caja.addEventListener('blur', suelta);
caja.addEventListener('click', () => {
  if (arrastro) { arrastro = false; return; }
  if (quieto) return;
  if (E.meta) { E.meta = 0; E.espera = .7; } else E.meta = 1;
});
caja.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d) { if (e.key === 'Escape') { suelta(); if (quieto) fijo(); } return; }
  e.preventDefault();
  E.tx = Math.max(-MAX, Math.min(MAX, E.tx + d[0] * .08)); E.ty = Math.max(-MAX * .8, Math.min(MAX * .8, E.ty + d[1] * .08));
  if (quieto) fijo();
});
addEventListener('message', e => { if (e.data && typeof e.data === 'object') aplica(e.data); });
mq.addEventListener('change', () => aplica({ motion: mq.matches ? 'reduce' : '' }));
document.addEventListener('visibilitychange', () => { antes = 0; pide(); });
new ResizeObserver(() => { medir(); pintar(); }).observe(caja);
new IntersectionObserver(es => {
  const r = es[es.length - 1].intersectionRatio;
  if (r === 0) { E.visto = false; if (!quieto) { E.p = E.g = E.meta = 0; E.espera = .25; } } // la próxima vez vuelve a entrar como disco
  else if (r >= .3 && !E.visto) { E.visto = true; antes = 0; pide(); }
}, { threshold: [0, .3] }).observe(caja);

const ini = { theme: q.get('theme'), lang: q.get('lang') }; if (q.has('motion')) ini.motion = q.get('motion');
E.espera = .25; aplica(ini);
foto = new Image();
foto.onload = () => {
  const arma = () => { medir(); motor = gl2(); if (!motor) { motor = plano(); motor.fijo = true; medir(); } quieto || motor.fijo ? fijo() : pide(); };
  arma();
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); motor = null; });
  cv.addEventListener('webglcontextrestored', arma);
};
foto.src = window.MAPA;
window.__retrato = E;
})();
