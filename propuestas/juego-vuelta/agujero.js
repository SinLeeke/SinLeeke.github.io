/* El agujero de la portada (window.__bh de index.html) para el tablero, y el mármol del modo claro pintado una sola vez.
   La luz siempre se curva igual, porque la cámara no se mueve: ese cálculo, que es lo caro, se hace una vez y se guarda en texturas.
   Después cada cuadro solo pinta el disco encima, y así va a la resolución real de la pantalla también en un celular.
   Si el equipo no permite guardarlo, se calcula completo en cada cuadro con menos resolución. */
window.Agujero = (() => {
  const LOW = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const PRE = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  function programa(gl, frag, nombres) {
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, PRE + frag)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return Object.assign(Object.fromEntries(nombres.map(k => [k, gl.getUniformLocation(pr, k)])), { pr });
  }

  const BASE = `
uniform vec2 R, C; uniform float S, WH;
const float DC = 24., RIN = 2.4, ROUT = 13., EL = .1175, ROLL = -.04;
vec2 gira(vec2 px){float c=cos(ROLL),s=sin(ROLL);return mat2(c,s,-s,c)*((px-C)/S);}`;

  /* el camino de cada rayo. a, b, c: los cruces con el disco (radio, ángulo, brillo por velocidad, neblina antes de cruzar). d: si cae, anillo o chorro */
  const RAYO = pasos => `
void rayo(vec2 q,out vec4 a,out vec4 b,out vec4 c,out vec4 d){
  a=vec4(0.);b=vec4(0.);c=vec4(0.);
  vec3 p=vec3(0.,sin(EL),-cos(EL))*DC, fw=normalize(-p), rt=normalize(cross(vec3(0.,1.,0.),fw)), up=cross(fw,rt);
  vec3 v=normalize(fw+(rt*q.x+up*q.y)*(2.598/DC)), L=cross(p,v);
  float h2=dot(L,L), n=0., hz=0., ring=0., J=0., ju=0., jj=0.; bool hole=false;
  for(int i=0;i<${pasos};i++){
    float r=length(p);
    if(r<1.){hole=true;break;}
    if(r>DC*1.2&&dot(p,v)>0.) break;
    float dt=clamp(.065*r,.02,1.5);
    v+=-.75*h2*p/(r*r*r*r*r)*dt;
    vec3 np=p+v*dt; float nr=length(np);
    v+=-.75*h2*np/(nr*nr*nr*nr*nr)*dt;
    if(p.y*np.y<0.){ vec3 x=mix(p,np,p.y/(p.y-np.y)); float k=length(x.xz);
      if(k>RIN&&k<ROUT){
        vec3 u=normalize(vec3(-x.z,0.,x.x))*sqrt(.5/k)*(1.-.3*WH)+normalize(vec3(x.x,0.,x.z))*.3*WH;
        float g=sqrt(1.-dot(u,u))/(1.+dot(u,normalize(v)))*sqrt(max(1.-1./k,.05)); vec4 e=vec4(k,atan(x.z,x.x)/6.2831853,g,hz);
        if(n<.5)a=e; else if(n<1.5)b=e; else if(n<2.5)c=e; n+=1.; hz=0.; } }
    float rr=length(np.xz);
    if(WH>.5){ float jy=abs(np.y), jw=.2+.11*jy, k=exp(-rr*rr/(jw*jw))*smoothstep(1.3,2.6,jy)*exp(-jy*.11)*dt; J+=k; ju+=k*(np.x*2.4+np.z*1.7); jj+=k*jy; }
    hz+=dt*exp(-abs(np.y)*1.1)*(RIN*RIN/(rr*rr+1.))*smoothstep(RIN-1.5,RIN+.5,rr);
    ring+=dt*exp(-pow((r-1.5)*14.,2.));
    p=np;
  }
  if(n<.5)a.w=hz; else if(n<1.5)b.w=hz; else if(n<2.5)c.w=hz;
  d=vec4(hole?1.:0.,WH>.5?J:ring,ju/max(J,1e-3),jj/max(J,1e-3));
}`;

  /* el disco vivo. ON: segundos desde que se tragó algo (negativo: nada), IA: por dónde entró, IF: cuánta fuerza, SE: hacia dónde giraba */
  const LUZ = `
uniform float T, FL, BR, ON, IA, IF, SE;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float pn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float i0=mod(i.x,P),i1=mod(i.x+1.,P);
  return mix(mix(hs(vec2(i0,i.y)),hs(vec2(i1,i.y)),f.x),mix(hs(vec2(i0,i.y+1.)),hs(vec2(i1,i.y+1.)),f.x),f.y);}
float pf(vec2 p,float P){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*pn(p,P);p*=2.;P*=2.;a*=.5;}return s;}
vec3 ramp(float x){ // brasa: carmesí, naranjo, blanco cálido
  vec3 c=mix(vec3(.30,.01,.04),vec3(.92,.12,.10),smoothstep(0.,.3,x));
  c=mix(c,vec3(1.,.46,.16),smoothstep(.25,.65,x));
  c=mix(c,vec3(1.,.83,.58),smoothstep(.6,1.05,x));
  return mix(c,vec3(1.,.97,.93),smoothstep(1.,1.6,x));}
vec3 ink(float x){ // tinta del modo claro: añil, carmesí, coral, rubor
  vec3 c=mix(vec3(.30,.28,.62),vec3(.72,.07,.16),smoothstep(.05,.4,x));
  c=mix(c,vec3(.96,.45,.36),smoothstep(.35,.8,x));
  c=mix(c,vec3(1.,.86,.82),smoothstep(.8,1.3,x));
  return mix(c,vec3(1.),smoothstep(1.3,1.9,x));}
float gas(float r,float th,float w,float t,float z){ // lo de adentro gira más rápido y estira las vetas
  float a=th-t*w*mix(.9,-.6,WH), f=r-WH*t*.8+z, n=pf(vec2(a*12.,f*2.2),12.), m=pn(vec2(a*4.+n*.3,f*.7+7.),4.);
  return (.5+.7*n)*(.9+.1*sin(r*5.+n*6.))*(.6+.6*m)*(.8+.4*pn(vec2(a*36.,f*10.),36.));}
vec4 disco(vec4 e){
  float r=e.x, th=e.y, w=pow(r,-1.5);
  // si girara para siempre, las vetas se apretarían hasta ser grano: van dos capas que se renuevan cada 22 s y se turnan
  float u=T/22., v=u+.5, k=abs(fract(u)*2.-1.), dens=mix(gas(r,th,w,7.+fract(u)*22.,floor(u)*7.3),gas(r,th,w,7.+fract(v)*22.,floor(v)*5.1+40.),smoothstep(.15,.85,k));
  float x=RIN/r, temp=pow(x,.75)*pow(max(1.-sqrt(x*.97),0.),.25)*3.4;
  float I=temp*pow(e.z,2.5)*dens*(1.+1.3*FL*(1.-WH)*smoothstep(7.,RIN,r));
  if(ON>=0.){ // lo tragado calienta el disco de adentro hacia afuera y deja un brazo que se enrolla
    float fr=(r-RIN-ON*8.)/(.7+ON*1.6), d=fract(th-IA-SE*ON*w*3.4+.5)-.5, an=.04+.075*ON;
    I+=IF*dens*(.3+temp)*(2.*exp(-fr*fr-ON*1.5)+4.2*exp(-d*d/(an*an)-ON*1.05)*smoothstep(ROUT-1.,RIN+1.,r)); }
  float al=clamp(dens*(1.25-r/ROUT),0.,1.)*smoothstep(RIN,RIN+.5,r)*(1.-smoothstep(ROUT-4.,ROUT,r));
  return vec4(WH>.5?ink(I*.9):ramp(I*.9)*I*1.4,min(al*1.15,1.));}
void capa(vec4 e,inout vec4 o,inout float hz){ hz+=e.w*(1.-o.a); if(e.x>0.){vec4 k=disco(e); o.rgb+=(1.-o.a)*k.rgb*k.a; o.a+=(1.-o.a)*k.a;} }
vec4 compone(vec4 a,vec4 b,vec4 c,vec4 d,vec2 q,vec2 px){
  vec4 o=vec4(0.); float haze=0.; bool hole=d.x>.5;
  if(WH>.5&&d.y>.004){ float jn=pf(vec2(d.z,d.w*2.2-T*3.),1e4), k=jn*jn*1.8, F=1.+3.*FL, da=1.-exp(-d.y*(.15+k)*1.3*F); o.rgb=ink(.35+1.1*min(d.y,1.)*k)*da; o.a=da; }
  capa(a,o,haze); capa(b,o,haze); capa(c,o,haze); o*=BR; haze*=BR;
  vec2 e=min(px,R-px)/R; float ef=smoothstep(0.,.14,e.x)*smoothstep(0.,.2,e.y), bq=length(q), gol=0., bar=0.;
  if(ON>=0.){ float g=fract(atan(q.y,q.x)/6.2831853-IA-SE*ON*1.5+.5)-.5; bar=IF*exp(-g*g/(.006+.02*ON)-ON*1.3); gol=IF*exp(-ON*4.5); } // la luz de la estrella da vueltas por el anillo
  if(WH>.5){
    if(hole){ vec3 core=mix(vec3(1.,.9,.88),vec3(1.),smoothstep(1.,.2,bq)); o.rgb+=(1.-o.a)*core; o.a=1.; }
    float gw=(.7+.3*FL)*exp(-max(bq-1.,0.)*7.)*smoothstep(.97,1.01,bq); o.rgb+=(1.-o.a)*gw; o.a+=(1.-o.a)*gw;
    float sd=.5*BR*exp(-max(bq-1.,0.)*1.5)*smoothstep(.98,1.06,bq); o.rgb+=(1.-o.a)*vec3(.16,.1,.28)*sd; o.a+=(1.-o.a)*sd;
    float rk=min(1.,exp(-pow((bq-1.006)*(34.-14.*FL)/(1.+1.6*bar+gol),2.))*(.85+.15*bar));
    o=o*(1.-rk)+vec4(mix(vec3(.55,.05,.12),vec3(.88,.12,.14),min(1.,bar+gol)),1.)*rk;
    return o*ef;
  }
  float ring=hole?0.:d.y*(1.-o.a); if(hole)haze*=.25;
  float pr=exp(-pow((bq-1.012)*30./(1.+.9*bar+.5*gol),2.))+.3*exp(-pow((bq-1.04)*8.,2.)); // anillo de fotones
  vec3 col=o.rgb+vec3(1.,.3,.1)*haze*.14*(1.+3.*gol)+vec3(1.,.78,.55)*(ring*.3+pr*.6)*(1.+2.2*FL+5.*bar+3.*gol);
  col=1.-exp(-col*1.25);
  float al=hole?1.:clamp(max(o.a,max(col.r,max(col.g,col.b))),0.,1.);
  return vec4(min(col,vec3(al)),al)*ef;
}`;
  const VIVOS = ['R', 'C', 'S', 'WH', 'T', 'FL', 'BR', 'ON', 'IA', 'IF', 'SE'];
  const HORNO = BASE + RAYO(240) + '\nuniform float M;void main(){vec4 a,b,c,d;rayo(gira(gl_FragCoord.xy),a,b,c,d);gl_FragColor=M<.5?a:M<1.5?b:M<2.5?c:d;}';
  const GUARDADO = BASE + LUZ + '\nuniform sampler2D A0,A1,A2,A3;void main(){vec2 p=gl_FragCoord.xy,u=p/R;gl_FragColor=compone(texture2D(A0,u),texture2D(A1,u),texture2D(A2,u),texture2D(A3,u),gira(p),p);}';
  const DIRECTO = BASE + RAYO(LOW ? 96 : 150) + LUZ + '\nvoid main(){vec2 p=gl_FragCoord.xy,q=gira(p);vec4 a,b,c,d;rayo(q,a,b,c,d);gl_FragColor=compone(a,b,c,d,q,p);}';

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

  /* pinta() devuelve true cuando ya hay algo en pantalla; mientras prepara las texturas devuelve false */
  function crear(cv) {
    const op = { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }, sin = new URLSearchParams(location.search).get('agujero'), gl = sin === 'mano' ? null : (sin !== 'directo' && cv.getContext('webgl2', op)) || cv.getContext('webgl', op);
    let hor = null, viv = null, dir = null, tex = [], fbs = [], paso = 0, clave = '', listo = false, cuadros = 0, lento = 0, ult = 0, salta = false, perdido = false;
    const guarda = () => gl.texStorage2D && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    function arma() { hor = viv = dir = null; tex = []; fbs = []; clave = ''; listo = false; if (guarda()) { hor = programa(gl, HORNO, ['R', 'C', 'S', 'WH', 'M']); viv = hor && programa(gl, GUARDADO, [...VIVOS, 'A0', 'A1', 'A2', 'A3']); } if (!viv) { hor = null; dir = programa(gl, DIRECTO, VIVOS); } return !!(viv || dir); }
    if (!gl || !arma()) { let c2 = cv; if (gl) { c2 = cv.cloneNode(); cv.replaceWith(c2); } return { vivo: false, pinta: aMano(c2) }; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; }); cv.addEventListener('webglcontextrestored', () => { perdido = !arma(); });
    function moldes(w, h) { // cuatro texturas de media precisión, sin suavizar: un punto guardado por cada punto de pantalla
      fbs.forEach(f => gl.deleteFramebuffer(f)); tex.forEach(t => gl.deleteTexture(t)); tex = []; fbs = [];
      for (let i = 0; i < 4; i++) { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); tex.push(t); fbs.push(f); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); return false; } }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); return true;
    }
    let P = null; // medidas de lo que está en pantalla
    return { vivo: true, get modo() { return viv ? 'guardado' : 'directo'; }, pinta({ x, y, r, t, claro, destello, brillo, quieto, W, trago, golpe = 1 }) {
      if (perdido) return false;
      const w = Math.round(r * 11), h = Math.round(r * (claro ? 7.4 : 5.6)), x0 = Math.max(0, Math.round(x - w / 2)), vw = Math.max(1, Math.min(W, Math.round(x + w / 2)) - x0), pausa = t - ult; ult = t;
      const real = Math.min(devicePixelRatio || 1, 3), sc = viv ? Math.min(real, Math.sqrt(1.1e6 / (vw * h))) : Math.min(real, LOW ? 1.1 : 2), c = [vw, h, sc, claro, x - x0].join();
      if (!quieto && pausa > 0 && pausa < 200) { lento = lento * .96 + (pausa > 42 ? .04 : 0); salta = lento > .6; } // equipo muy justo: el disco va a la mitad de los cuadros, sin perder nitidez
      if (c !== clave) { clave = c; paso = 0; listo = !viv; if (!P || P.claro !== claro) cv.style.opacity = 0; if (viv && !moldes(Math.round(vw * sc), Math.round(h * sc))) { hor = viv = null; dir = programa(gl, DIRECTO, VIVOS); clave = ''; if (!dir) perdido = true; return false; } if (!viv) P = null; }
      const pw = Math.round(vw * sc), ph = Math.round(h * sc);
      if (!listo) { // ocho tandas, una por cuadro, para que nada se trabe
        const k = paso >> 1, mitad = Math.ceil(ph / 2); gl.useProgram(hor.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, fbs[k]); gl.viewport(0, 0, pw, ph); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, paso & 1 ? mitad : 0, pw, mitad);
        gl.uniform2f(hor.R, pw, ph); gl.uniform2f(hor.C, (x - x0) * pw / vw, ph / 2); gl.uniform1f(hor.S, r * sc); gl.uniform1f(hor.WH, claro ? 1 : 0); gl.uniform1f(hor.M, k); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (++paso < 8) return false; listo = true; P = null;
      }
      if (!P) { P = { claro }; cv.width = pw; cv.height = ph; cv.style.width = vw + 'px'; cv.style.height = h + 'px'; cv.style.transformOrigin = `${x - x0}px ${h / 2}px`; cv.style.opacity = 1; cuadros = 0; }
      cv.style.transform = `translate(${x0}px,${y - h / 2}px)${golpe === 1 ? '' : ` scale(${golpe.toFixed(4)})`}`;
      if (salta && cuadros++ & 1) return true;
      const U = viv || dir; gl.useProgram(U.pr); gl.viewport(0, 0, pw, ph); if (viv) for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform1i(viv['A' + i], i); }
      gl.uniform2f(U.R, pw, ph); gl.uniform2f(U.C, (x - x0) * pw / vw, ph / 2); gl.uniform1f(U.S, r * sc); gl.uniform1f(U.WH, claro ? 1 : 0); gl.uniform1f(U.T, quieto ? 40 : 30 + t / 1000 % 4400); gl.uniform1f(U.FL, Math.min(1, destello)); gl.uniform1f(U.BR, brillo);
      const T = trago && !quieto ? trago : null; gl.uniform1f(U.ON, T ? T.t : -1); gl.uniform1f(U.IA, T ? Math.atan2(-Math.sin(T.a), Math.cos(T.a)) / (2 * Math.PI) : 0); gl.uniform1f(U.IF, T ? T.f : 0); gl.uniform1f(U.SE, T ? -T.g : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
    } };
  }

  /* mármol del modo claro: gas de tinta muy diluido con vetas finas */
  const MARMOL = `
uniform vec2 R;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/min(R.x,R.y)*1.7+3.;
  vec2 q=vec2(fbm(p),fbm(p+vec2(5.2,1.3))), r=vec2(fbm(p+3.*q+vec2(1.7,9.2)),fbm(p+3.*q+vec2(8.3,2.8)));
  float f=fbm(p+3.*r);
  vec3 tinta=mix(vec3(.80,.80,.92),vec3(.97,.74,.72),smoothstep(.35,.62,r.x));
  vec3 c=mix(vec3(.965,.95,.945),tinta,smoothstep(.42,.75,f)*.55);
  c=mix(c,vec3(.25,.18,.26),smoothstep(.472,.5,abs(fract(f*6.)-.5))*.13);
  gl_FragColor=vec4(c,1.);
}`;
  let mg = null;
  function marmol(ctx, W, H) {
    if (mg === null) { const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }), U = gl && programa(gl, MARMOL, ['R']); mg = U ? { cv, gl, U } : false; }
    if (!mg) return;
    mg.cv.width = Math.round(W * .75); mg.cv.height = Math.round(H * .75); mg.gl.viewport(0, 0, mg.cv.width, mg.cv.height); mg.gl.uniform2f(mg.U.R, mg.cv.width, mg.cv.height); mg.gl.drawArrays(mg.gl.TRIANGLES, 0, 3);
    ctx.drawImage(mg.cv, 0, 0, W, H);
  }
  return { crear, marmol };
})();
