/* El agujero de la portada (window.__bh de index.html) adaptado al tablero, y el mármol del modo claro pintado una sola vez.
   Cambios: BR baja la luz del disco para que mande el trazo, y el borde de tinta del agujero blanco vuelve a dibujarse. */
window.Agujero = (() => {
  const LOW = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const PRE = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  function programa(gl, frag, nombres) {
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, PRE + frag)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return Object.fromEntries(nombres.map(k => [k, gl.getUniformLocation(pr, k)]));
  }

  const HOYO = `
uniform vec2 R, C; uniform float S, T, EL, ROLL, WH, FL, BR;
const float DC = 24., RIN = 2.4, ROUT = 13.;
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
vec4 disk(vec3 p,vec3 v){
  float r=length(p.xz);
  if(r<RIN||r>ROUT) return vec4(0.);
  float th=atan(p.z,p.x)/6.2831853, w=pow(r,-1.5);
  float a=th-T*w*mix(.9,-.6,WH), fl=WH*T*.8;
  float n=pf(vec2(a*12.,(r-fl)*2.2),12.), m=pf(vec2(a*4.+n*.3,(r-fl)*.7+7.),4.);
  float dens=(.5+.7*n)*(.9+.1*sin(r*5.+n*6.))*(.65+.6*m);
  float x=RIN/r, temp=pow(x,.75)*pow(max(1.-sqrt(x*.97),0.),.25)*3.4;
  vec3 vel=normalize(vec3(-p.z,0.,p.x))*sqrt(.5/r)*(1.-.3*WH)+normalize(vec3(p.x,0.,p.z))*.3*WH;
  float b2=dot(vel,vel), dop=sqrt(1.-b2)/(1.+dot(vel,normalize(v)));
  float g=dop*sqrt(max(1.-1./r,.05)), I=temp*pow(g,2.5)*dens*(1.+1.3*FL*(1.-WH)*smoothstep(7.,RIN,r));
  float al=clamp(dens*(1.25-r/ROUT),0.,1.)*smoothstep(RIN,RIN+.5,r)*(1.-smoothstep(ROUT-4.,ROUT,r));
  return vec4(WH>.5?ink(I*.9):ramp(I*.9)*I*1.4,min(al*1.15,1.));}
void main(){
  vec2 px=gl_FragCoord.xy, q=(px-C)/S;
  float cr=cos(ROLL),sr=sin(ROLL); q=mat2(cr,sr,-sr,cr)*q;
  vec3 p=vec3(0.,sin(EL),-cos(EL))*DC, fw=normalize(-p), rt=normalize(cross(vec3(0.,1.,0.),fw)), up=cross(fw,rt);
  vec3 v=normalize(fw+(rt*q.x+up*q.y)*(2.598/DC));
  vec3 L=cross(p,v); float h2=dot(L,L);
  vec4 acc=vec4(0.); float haze=0., ring=0.; bool hole=false;
  for(int i=0;i<${LOW ? 96 : 150};i++){
    float r=length(p);
    if(r<1.){hole=true;break;}
    if(r>DC*1.2&&dot(p,v)>0.) break;
    if(acc.a>.98) break;
    float dt=clamp(.065*r,.02,1.5);
    v+=-.75*h2*p/(r*r*r*r*r)*dt;
    vec3 np=p+v*dt; float nr=length(np);
    v+=-.75*h2*np/(nr*nr*nr*nr*nr)*dt;
    if(p.y*np.y<0.){ vec3 xp=mix(p,np,p.y/(p.y-np.y)); vec4 d=disk(xp,v); acc.rgb+=(1.-acc.a)*d.rgb*d.a; acc.a+=(1.-acc.a)*d.a; }
    float rr=length(np.xz);
    if(WH>.5){ // chorros del agujero blanco
      float jy=abs(np.y), jw=.2+.11*jy, jd=exp(-rr*rr/(jw*jw))*smoothstep(1.3,2.6,jy)*exp(-jy*.11);
      if(jd>.01){ float jn=pf(vec2(np.x*2.4+np.z*1.7,jy*2.2-T*3.),1e4), k=jn*jn*1.8, da=clamp(jd*(.15+k)*dt*1.3,0.,1.);
        acc.rgb+=(1.-acc.a)*ink(.35+1.1*jd*k)*da; acc.a+=(1.-acc.a)*da; }
    }
    haze+=dt*exp(-abs(np.y)*1.1)*(RIN*RIN/(rr*rr+1.))*smoothstep(RIN-1.5,RIN+.5,rr)*(1.-acc.a);
    ring+=dt*exp(-pow((r-1.5)*14.,2.))*(1.-acc.a);
    p=np;
  }
  acc*=BR; haze*=BR;
  vec2 e=min(px,R-px)/R; float ef=smoothstep(0.,.14,e.x)*smoothstep(0.,.2,e.y), bq=length(q);
  if(WH>.5){
    vec4 o=acc;
    if(hole){ vec3 core=mix(vec3(1.,.9,.88),vec3(1.),smoothstep(1.,.2,bq)); o.rgb+=(1.-o.a)*core; o.a=1.; }
    float gw=(.7+.3*FL)*exp(-max(bq-1.,0.)*7.)*smoothstep(.97,1.01,bq); o.rgb+=(1.-o.a)*gw; o.a+=(1.-o.a)*gw;
    float sd=.5*BR*exp(-max(bq-1.,0.)*1.5)*smoothstep(.98,1.06,bq); o.rgb+=(1.-o.a)*vec3(.16,.1,.28)*sd; o.a+=(1.-o.a)*sd;
    float rk=exp(-pow((bq-1.006)*(34.-14.*FL),2.))*.85;
    o=o*(1.-rk)+vec4(vec3(.55,.05,.12),1.)*rk;
    gl_FragColor=o*ef; return;
  }
  if(hole){haze*=.25;ring=0.;}
  float pr=exp(-pow((bq-1.012)*30.,2.))+.3*exp(-pow((bq-1.04)*8.,2.)); // anillo de fotones
  vec3 col=acc.rgb+vec3(1.,.3,.1)*haze*.14+vec3(1.,.78,.55)*(ring*.3+pr*.6)*(1.+2.2*FL);
  col=1.-exp(-col*1.25);
  float a=hole?1.:clamp(max(acc.a,max(col.r,max(col.g,col.b))),0.,1.);
  gl_FragColor=vec4(min(col,vec3(a)),a)*ef;
}`;

  /* sin WebGL: disco y sombra a mano, quietos */
  function aMano(cv) {
    const c = cv.getContext('2d');
    return ({ x, y, r, claro, W, H, dpr, brillo }) => {
      cv.width = W * dpr; cv.height = H * dpr; cv.style.cssText = `width:${W}px;height:${H}px`; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.translate(x, y);
      const tono = claro ? ['#4D479E', '#B8141C', '#F5735C'] : ['#4D030A', '#EB1F1A', '#FFD494'], aro = (a, b, ini, fin) => { for (let i = 0; i < 40; i++) { const u = i / 39; c.strokeStyle = tono[u > .75 ? 2 : u > .35 ? 1 : 0]; c.globalAlpha = (.15 + .5 * u) * brillo; c.lineWidth = r * .05; c.beginPath(); c.ellipse(0, 0, r * (a - (a - 1.1) * u), r * (b - (b - b * .35) * u), 0, ini, fin); c.stroke(); } };
      aro(4.8, .55, Math.PI, 2 * Math.PI); aro(1.75, 1.75, Math.PI, 2 * Math.PI); c.globalAlpha = 1; c.fillStyle = claro ? '#FFF9F7' : '#000'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = claro ? '#8C0D1F' : '#FFE3BD'; c.lineWidth = 2; c.stroke(); aro(4.8, .55, 0, Math.PI); c.globalAlpha = 1;
    };
  }

  function crear(cv) {
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
    const U = gl && programa(gl, HOYO, ['R', 'C', 'S', 'T', 'EL', 'ROLL', 'WH', 'FL', 'BR']);
    if (!U) { let c2 = cv; if (gl) { c2 = cv.cloneNode(); cv.replaceWith(c2); } return { vivo: false, pinta: aMano(c2) }; }
    let cw = 0, ch = 0, sc = LOW ? .6 : Math.min(devicePixelRatio || 1, 2), ult = 0, lento = 0;
    return { vivo: true, pinta({ x, y, r, t, claro, destello, brillo, quieto, W }) {
      const w = Math.round(r * 11), h = Math.round(r * (claro ? 7.4 : 5.6)), pausa = t - ult; ult = t;
      if (!quieto && pausa > 0 && pausa < 150) { lento = lento * .95 + (pausa > 28 ? .05 : 0); if (lento > .6 && sc > (LOW ? .3 : .5)) { sc *= .85; lento = 0; cw = 0; } } // si el equipo no da, baja la resolución
      const x0 = Math.max(0, Math.round(x - w / 2)), vw = Math.max(1, Math.min(W, Math.round(x + w / 2)) - x0);
      if (vw !== cw || h !== ch) { cw = vw; ch = h; cv.width = Math.round(vw * sc); cv.height = Math.round(h * sc); cv.style.width = vw + 'px'; cv.style.height = h + 'px'; gl.viewport(0, 0, cv.width, cv.height); }
      cv.style.transform = `translate(${x0}px,${y - h / 2}px)`;
      gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2f(U.C, (x - x0) * cv.width / vw, cv.height / 2); gl.uniform1f(U.S, r * sc); gl.uniform1f(U.T, quieto ? 40 : t / 1000); gl.uniform1f(U.EL, .1175); gl.uniform1f(U.ROLL, -.04);
      gl.uniform1f(U.WH, claro ? 1 : 0); gl.uniform1f(U.FL, Math.min(1, destello)); gl.uniform1f(U.BR, brillo); gl.drawArrays(gl.TRIANGLES, 0, 3);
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
