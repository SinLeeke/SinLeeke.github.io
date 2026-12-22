/* El agujero negro (modo oscuro) y el agujero blanco (modo claro) del sitio. Lo usan la portada y los juegos.
   Un rayo de luz cerca del agujero (Schwarzschild, rs = 1) siempre se mueve en un plano, y su curva depende solo de qué tan cerca pasa.
   Por eso las curvas se calculan una vez, en una tabla de 256 x 384, y cada píxel solo busca dónde la suya cruza el disco.
   Así va a la resolución real de la pantalla también en un celular, con cualquier cámara. */
window.Agujero = (() => {
  const LOW = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const DC = 24, HM = 16, N = 256, M = 384, HC = Math.sqrt(6.75 / (1 + 6.75 / DC ** 3)), GIRO = 3 * Math.PI; // DC: distancia de la cámara. HC: bajo este impacto la luz cae

  /* u = 1/r a lo largo de la curva (u'' = 1.5u² - u) y su pendiente, por impacto y por ángulo recorrido. Junto a HC hay más muestras: ahí cambia todo */
  function tabla() {
    const d = new Float32Array(N * M * 2), sub = 3, h = GIRO / (M - 1) / sub, f = u => u * (1.5 * u - 1);
    for (let i = 0; i < N; i++) {
      const s = (i + .5) / N * 2 - 1, b = s < 0 ? HC * (1 - s * s) : HC + (HM - HC) * s * s; let u = 1 / DC, p = Math.sqrt(1 - b * b * u * u) / b, fin = 0;
      for (let j = 0; j < M; j++) {
        const o = (j * N + i) * 2; d[o] = fin || u; d[o + 1] = fin ? 0 : p;
        for (let k = 0; k < sub && !fin; k++) { const a1 = f(u), p2 = p + h / 2 * a1, a2 = f(u + h / 2 * p), p3 = p + h / 2 * a2, a3 = f(u + h / 2 * p2), p4 = p + h * a3, a4 = f(u + h * p3); u += h / 6 * (p + 2 * p2 + 2 * p3 + p4); p += h / 6 * (a1 + 2 * a2 + 2 * a3 + a4); if (u >= 1.02) fin = 2; else if (u <= 0) fin = -.05; }
      }
    }
    return d;
  }

  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 R, C; uniform float S, T, EL, ROLL, IG, WH, FL, BR, ON, IA, IF, SE; uniform sampler2D LT;
const float RIN = 2.4, ROUT = 13., HC = ${HC.toFixed(6)};
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float pn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float i0=mod(i.x,P),i1=mod(i.x+1.,P);
  return mix(mix(hs(vec2(i0,i.y)),hs(vec2(i1,i.y)),f.x),mix(hs(vec2(i0,i.y+1.)),hs(vec2(i1,i.y+1.)),f.x),f.y);}
float pf(vec2 p,float P){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*pn(p,P);p*=2.;P*=2.;a*=.5;}return s;}
vec3 ramp(float x){ // brasa: carmesí, naranjo, blanco cálido
  vec3 c=mix(vec3(.30,.01,.04),vec3(.92,.12,.10),smoothstep(0.,.3,x));
  c=mix(c,vec3(1.,.46,.16),smoothstep(.25,.65,x));
  c=mix(c,vec3(1.,.83,.58),smoothstep(.6,1.05,x));
  return mix(c,vec3(1.,.97,.93),smoothstep(1.,1.6,x));}
vec3 ink(float x){ // agujero blanco: tinta del mármol del modo claro (añil, carmesí, coral, rubor)
  vec3 c=mix(vec3(.30,.28,.62),vec3(.72,.07,.16),smoothstep(.05,.4,x));
  c=mix(c,vec3(.96,.45,.36),smoothstep(.35,.8,x));
  c=mix(c,vec3(1.,.86,.82),smoothstep(.8,1.3,x));
  return mix(c,vec3(1.),smoothstep(1.3,1.9,x));}
float gas(float r,float th,float w,float t,float z){ // Kepler: lo de adentro gira más rápido y estira las vetas. En el blanco sale en espiral
  float a=th-t*w*mix(1.5,-.9,WH), f=r-WH*t*.8+z, n=pf(vec2(a*12.,f*2.2),12.), m=smoothstep(.2,.8,pn(vec2(a*5.+n*.4,f*.8+7.),5.));
  return (.5+.7*n)*(.5+.85*m)*(.8+.4*pn(vec2(a*36.,f*10.),36.));}
float corrientes(float r,float th){ // brazos de gas que bajan girando hasta caer (en el blanco, que salen): son los que hacen ver el giro
  float s=0., g=1.-2.*WH;
  for(int i=0;i<5;i++){
    float fi=float(i), P=7.+fi*1.6, c=T/P+fi*.37, e=fract(c), k=6.9/P, ri=9.2-6.9*mix(e,1.-e,WH), wi=1.5*pow(ri,-1.5);
    float d=fract((3./k*(inversesqrt(ri)-.33)+hs(vec2(floor(c),fi+3.))-th)*g), l=min(d,1.-d), x=(r-ri-g*min(k/wi,9.)*(d>.9?d-1.:d))/(.1+.035*ri+.5*l*step(d,.5));
    s+=exp(-x*x)*(exp(-d*5.)*smoothstep(-.004,.05,d)+exp(-l*l*900.)*.9)*smoothstep(0.,.14,e)*smoothstep(1.,.93,e); // cabeza redonda y cola que se abre
  } return s;}
vec4 disco(float r,float th,float g){
  float w=pow(r,-1.5);
  // si girara para siempre, las vetas se apretarían hasta ser grano: van dos capas que se renuevan cada 8 s y se turnan
  float u=T/8., v=u+.5, k=abs(fract(u)*2.-1.), dens=mix(gas(r,th,w,1.8+fract(u)*8.,floor(u)*7.3),gas(r,th,w,1.8+fract(v)*8.,floor(v)*5.1+40.),smoothstep(.15,.85,k));
  float x=RIN/r, temp=pow(x,.75)*pow(max(1.-sqrt(min(x,1.)*.97),0.),.25)*3.4, co=corrientes(r,th);
  float I=temp*pow(g,2.5)*dens*(1.+1.3*FL*(1.-WH)*smoothstep(7.,RIN,r))+co*(.2+.5*temp)*pow(g,1.7);
  I=1.08*(1.-exp(-I*.92)); // el blanco queda solo para lo más caliente: el disco es brasa, no una lámpara
  if(ON>=0.){ // lo tragado calienta el disco de adentro hacia afuera y deja un brazo que se enrolla
    float fr=(r-RIN-ON*8.)/(.7+ON*1.6), d=fract(th-IA-SE*ON*w*3.4+.5)-.5, an=.04+.075*ON;
    I+=IF*dens*(.3+temp)*(2.*exp(-fr*fr-ON*1.5)+4.2*exp(-d*d/(an*an)-ON*1.05)*smoothstep(ROUT-1.,RIN+1.,r)); }
  float eb=mix(ROUT+1.5,RIN-2.,IG), ew=mix(RIN-2.5,ROUT+1.,IG); // negro: se enciende de afuera hacia adentro; blanco: brota del centro hacia afuera
  float form=mix(smoothstep(eb,eb+2.5,r),1.-smoothstep(ew,ew+2.5,r),WH)*smoothstep(0.,.15,IG);
  float al=clamp((dens+co*.6)*(1.25-r/ROUT),0.,1.)*smoothstep(RIN,RIN+.5,r)*(1.-smoothstep(ROUT-4.,ROUT,r));
  vec3 col=WH>.5?ink(I*.9):ramp(I*.9)*I*1.4;
  if(r<RIN+.5){ // más adentro el gas ya no puede girar en paz: se corta en hebras y cae
    float s=pn(vec2((th+r*.55-T*mix(.8,-.55,WH))*7.,r*1.6+T*mix(1.7,-1.4,WH)),7.); s=smoothstep(.38,.95,s)*smoothstep(1.03,1.5,r)*(1.-smoothstep(RIN,RIN+.5,r));
    float Ii=(.55+1.5*s+FL)*pow(g,1.3)*1.7, a2=s*.85; vec3 c2=WH>.5?ink(Ii*.8):ramp(Ii)*Ii*1.3; col=mix(c2,col,al/max(al+a2,1e-3)); al=min(al+a2,1.); }
  return vec4(col,min(al*1.15,1.)*form);}
void main(){
  vec2 px=gl_FragCoord.xy, q=(px-C)/S; float cr=cos(ROLL),sr=sin(ROLL); q=mat2(cr,sr,-sr,cr)*q;
  float bq=length(q), se=sin(EL), ce=cos(EL), ig=smoothstep(0.,1.,IG);
  vec3 P=vec3(0.,se,-ce), E=vec3(q.x,q.y*ce,q.y*se)/max(bq,1e-4); // P: hacia la cámara. E: hacia dónde se aparta el rayo
  float tn=2.598*bq/${DC}., h=${DC}.*tn/sqrt(1.+tn*tn); bool hole=h<HC;
  float X=hole?min(.5-.5*sqrt(1.-h/HC),${(.5 - .5 / N).toFixed(6)}):max(.5+.5*sqrt((h-HC)/${(HM - HC).toFixed(6)}),${(.5 + .5 / N).toFixed(6)});
  float f=atan(se,-E.y); // primer cruce con el plano del disco; los demás van cada media vuelta
  vec4 o=vec4(0.); float haze=0.;
  if(WH>.5){ // chorros: el agujero blanco expulsa materia por los polos
    vec2 j=q*2.598; float jy=abs(j.y), jw=.2+.11*jy, J=1.77*jw*exp(-j.x*j.x/(jw*jw))*smoothstep(1.3,2.6,jy)*exp(-jy*.11);
    if(J>.004){ float jn=pf(vec2(j.x*2.4,jy*2.2-T*3.),1e4), k=jn*jn*1.8, da=(1.-exp(-J*(.15+k)*1.3*(1.+3.*FL)))*ig; o=vec4(ink(.35+1.1*min(J,1.)*k)*da,da); } // nudos de materia que suben por el chorro
  }
  for(int i=0;i<3;i++){
    vec2 L=texture2D(LT,vec2(X,(f*${((M - 1) / GIRO).toFixed(6)}+.5)/${M}.)).xy;
    if(L.x<=.02||L.x>=.99) break; // ya cayó o ya se fue
    float r=1./L.x, cf=cos(f), sf=sin(f); vec3 A=cf*P+sf*E, n=normalize((cf*E-sf*P)-A*L.y/L.x);
    float hz=5.76/(r*r+1.)*min(.9/max(abs(n.y),.05),.8*r)*smoothstep(.9,2.9,r); haze+=hz*(1.-o.a); // resplandor del gas alrededor del plano
    if(r<ROUT&&r>1.03){
      vec3 t=vec3(-A.z,0.,A.x), v=t*sqrt(.5/r)*(1.-.3*WH)+vec3(A.x,0.,A.z)*.3*WH; float g=sqrt(1.-dot(v,v))/(1.+dot(v,n))*sqrt(max(1.-1./r,.05)); // Doppler: el lado que se acerca brilla más
      vec4 k=disco(r,atan(A.z,A.x)/6.2831853,g); o.rgb+=(1.-o.a)*k.rgb*k.a; o.a+=(1.-o.a)*k.a; }
    haze+=hz*(1.-o.a); f+=3.14159265;
  }
  o*=BR; haze*=BR;
  vec2 e=min(px,R-px)/R; float ef=smoothstep(0.,.14,e.x)*smoothstep(0.,.2,e.y), gol=0., bar=0., an=atan(q.y,q.x)/6.2831853;
  if(ON>=0.){ float g=fract(an-IA-SE*ON*1.5+.5)-.5; bar=IF*exp(-g*g/(.006+.02*ON)-ON*1.3); gol=IF*exp(-ON*4.5); } // la luz de lo tragado da vueltas por el anillo
  // el centro: hebras que se enrollan hacia adentro y se apagan antes de llegar al fondo (en el blanco, nacen ahí y salen)
  float vo=0.; if(bq<1.02){ float l=log(bq+.05), d=mix(1.,-1.,WH), a=an+l*.42*d-T*.1*d, s1=pn(vec2(a*9.,l*2.6+T*1.15*d),9.), s2=pn(vec2(a*23.+4.,l*4.+T*1.9*d),23.); vo=smoothstep(.44,.95,s1*.7+s2*.4)*smoothstep(.16,.95,bq)*(1.+2.*FL+3.*gol); }
  float ch=fract(an-T*.33), ci=fract(an+T*.21+.4), br=.75+.6*pn(vec2(an*7.-T*1.1,T*.7),7.)+1.5*exp(-ch*7.)*smoothstep(0.,.05,ch)+1.1*exp(-ci*11.)*smoothstep(0.,.05,ci); // destellos que corren por el anillo de fotones
  if(WH>.5){ // del horizonte sólo sale luz: núcleo blanco, resplandor, sombra de lente añil para que se lea sobre el papel y borde de tinta
    float ca=smoothstep(0.,.25,IG);
    if(hole){ vec3 core=mix(mix(vec3(1.,.9,.88),vec3(1.),smoothstep(1.,.2,bq)),vec3(.93,.42,.38),min(vo*.55,.7)); o.rgb+=(1.-o.a)*core*ca; o.a+=(1.-o.a)*ca; }
    float gw=(.7+.3*FL)*exp(-max(bq-1.,0.)*7.)*smoothstep(.97,1.01,bq)*ca; o.rgb+=(1.-o.a)*gw; o.a+=(1.-o.a)*gw;
    float ry=pn(vec2(an*28.,bq*1.4-T*.7),28.)*pn(vec2(an*11.+3.,bq*.8-T*.4),11.), rs=pow(ry,1.6)*1.1*exp(-max(bq-1.,0.)*1.5)*smoothstep(.99,1.1,bq)*ca; o.rgb+=(1.-o.a)*vec3(1.,.95,.93)*rs; o.a+=(1.-o.a)*rs; // rayos que salen del núcleo
    float sd=.5*BR*exp(-max(bq-1.,0.)*1.5)*smoothstep(.98,1.06,bq)*ca; o.rgb+=(1.-o.a)*vec3(.16,.1,.28)*sd; o.a+=(1.-o.a)*sd;
    float rk=min(1.,exp(-pow((bq-1.006)*(34.-14.*FL)/(.8+.3*br+1.6*bar+gol),2.))*(.8+.15*bar))*ca; // al expulsar, el borde se ensancha un instante
    o=o*(1.-rk)+vec4(mix(vec3(.5,.04,.12),vec3(.9,.14,.14),min(1.,bar+gol+.35*br-.2)),1.)*rk;
    gl_FragColor=o*ef; return;
  }
  if(hole) haze*=.12; // dentro de la sombra no sale luz: sólo el gas que queda delante y lo último que alcanza a verse caer
  float pr=exp(-pow((bq-1.012)*30./(1.+.9*bar+.5*gol),2.))*br+.3*exp(-pow((bq-1.04)*8.,2.)); // anillo de fotones: fino, pegado al borde de la sombra
  vec3 col=o.rgb+vec3(1.,.3,.1)*haze*.14*ig*(1.+3.*gol)+vec3(1.,.78,.55)*pr*.6*(.15+.85*ig)*(1.+2.2*FL+5.*bar+3.*gol)+(1.-o.a)*ramp(.12+.5*vo*bq)*vo*.75*ig*BR;
  col=1.-exp(-col*1.25);
  float al=hole?1.:clamp(max(o.a,max(col.r,max(col.g,col.b))),0.,1.);
  gl_FragColor=vec4(min(col,vec3(al)),al)*ef;
}`;
  const UNI = ['R', 'C', 'S', 'T', 'EL', 'ROLL', 'IG', 'WH', 'FL', 'BR', 'ON', 'IA', 'IF', 'SE', 'LT'];

  /* motor(canvas): null si el equipo no puede. pinta() ubica el canvas y dibuja. r es el radio de la sombra en px */
  function motor(cv) {
    const op = { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }, gl2 = cv.getContext('webgl2', op), gl = gl2 || cv.getContext('webgl', op); if (!gl) return null;
    let U = null, listo = false, cw = 0, ch = 0, sc = 0, tope = 0, lento = 0, ult = 0, n = 0; const datos = tabla();
    function arma() {
      const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false; gl.useProgram(pr); U = Object.fromEntries(UNI.map(k => [k, gl.getUniformLocation(pr, k)]));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      if (gl2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, N, M, 0, gl.RG, gl.FLOAT, datos);
      else { if (!gl.getExtension('OES_texture_float') || !gl.getExtension('OES_texture_float_linear')) return false; const d = new Float32Array(N * M * 4); for (let i = 0; i < N * M; i++) { d[i * 4] = datos[i * 2]; d[i * 4 + 1] = datos[i * 2 + 1]; } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, M, 0, gl.RGBA, gl.FLOAT, d); }
      for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
      gl.uniform1i(U.LT, 0); cw = 0; return listo = true;
    }
    if (!arma()) return null;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); listo = false; }); cv.addEventListener('webglcontextrestored', arma);
    return { pinta({ x, y, r, t, claro, destello = 0, brillo = 1, quieto = false, W = innerWidth, trago = null, golpe = 1, el = .1175, roll = -.04, ig = 1, gs = 1, ya = false }) {
      if (!listo) return false;
      const w = Math.round(r * 11), h = Math.round(r * (claro ? 7.4 : 5.6)), pausa = t - ult; ult = t; // el blanco es más alto: lleva chorros
      // si el equipo no da abasto, primero el disco va a la mitad de los cuadros y después baja la resolución. 30 cuadros parejos no cuentan como lento: es el ahorro de batería
      if (!quieto && pausa > 0 && pausa < 200) { lento = lento * .96 + (pausa > 42 ? .04 : 0); if (lento > .6) { lento = 0; tope++; cw = 0; } }
      const x0 = Math.max(0, Math.round(x - w / 2)), vw = Math.max(1, Math.min(W, Math.round(x + w / 2)) - x0); // sólo la parte que cabe en pantalla
      if (vw !== cw || h !== ch) { cw = vw; ch = h; sc = Math.max(.6, Math.min(devicePixelRatio || 1, LOW ? 2.5 : 2, Math.sqrt((LOW ? 9e5 : 2.6e6) / (vw * h))) * Math.pow(.8, Math.max(0, tope - 1))); cv.width = Math.round(vw * sc); cv.height = Math.round(h * sc); cv.style.width = vw + 'px'; cv.style.height = h + 'px'; cv.style.transformOrigin = `${x - x0}px ${h / 2}px`; gl.viewport(0, 0, cv.width, cv.height); n = 0; }
      cv.style.transform = `translate3d(${x0}px,${y - h / 2}px,0)${golpe === 1 ? '' : ` scale(${golpe.toFixed(4)})`}`;
      if (tope && !ya && n++ & 1) return true;
      gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2f(U.C, (x - x0) * cv.width / vw, cv.height / 2); gl.uniform1f(U.S, r * cv.width / vw * gs); gl.uniform1f(U.T, quieto ? 40 : 30 + t / 1000 % 3600); gl.uniform1f(U.EL, el); gl.uniform1f(U.ROLL, roll);
      gl.uniform1f(U.IG, ig); gl.uniform1f(U.WH, claro ? 1 : 0); gl.uniform1f(U.FL, Math.min(1, destello)); gl.uniform1f(U.BR, brillo);
      const T = trago && !quieto ? trago : null; gl.uniform1f(U.ON, T ? T.t : -1); gl.uniform1f(U.IA, T ? Math.atan2(-Math.sin(T.a), Math.cos(T.a)) / (2 * Math.PI) : 0); gl.uniform1f(U.IF, T ? T.f : 0); gl.uniform1f(U.SE, T ? -T.g : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
    } };
  }

  /* sin WebGL: disco y sombra a mano, quietos */
  function aMano(cv) {
    const c = cv.getContext('2d');
    return ({ x, y, r, claro, W, H, dpr, brillo }) => {
      cv.width = W * dpr; cv.height = H * dpr; cv.style.cssText = `width:${W}px;height:${H}px`; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.translate(x, y);
      const tono = claro ? ['#4D479E', '#B8141C', '#F5735C'] : ['#4D030A', '#EB1F1A', '#FFD494'], aro = (a, b, ini, fin) => { for (let i = 0; i < 40; i++) { const u = i / 39; c.strokeStyle = tono[u > .75 ? 2 : u > .35 ? 1 : 0]; c.globalAlpha = (.15 + .5 * u) * brillo; c.lineWidth = r * .05; c.beginPath(); c.ellipse(0, 0, r * (a - (a - 1.1) * u), r * (b - (b - b * .35) * u), 0, ini, fin); c.stroke(); } };
      aro(4.8, .55, Math.PI, 2 * Math.PI); aro(1.75, 1.75, Math.PI, 2 * Math.PI); c.globalAlpha = 1; c.fillStyle = claro ? '#FFF9F7' : '#000'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = claro ? '#8C0D1F' : '#FFE3BD'; c.lineWidth = 2; c.stroke(); aro(4.8, .55, 0, Math.PI); c.globalAlpha = 1; return true;
    };
  }
  /* para los juegos: siempre devuelve algo que pinta. ?agujero=mano prueba la versión sin WebGL */
  function crear(cv) {
    const m = new URLSearchParams(location.search).get('agujero') === 'mano' ? null : motor(cv); if (m) return { vivo: true, pinta: m.pinta };
    const c2 = cv.cloneNode(); cv.replaceWith(c2); return { vivo: false, pinta: aMano(c2) };
  }
  return { motor, crear };
})();
