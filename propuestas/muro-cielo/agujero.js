/* El agujero visto desde arriba: la sombra queda limpia para dibujar y el disco la rodea. Misma física que el del sitio
   (Schwarzschild, rs = 1), pero en dos pasos: los rayos se trazan solo cuando la cámara se inclina y quedan guardados en dos
   texturas; cada cuadro solo mueve el gas. En reposo cuesta una fracción del original. */
window.crearAgujero = (cv, ALTO = 3.1) => {
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  const flota = gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const CAB = '#version 300 es\nprecision highp float;\n';
  const RAYOS = CAB + `uniform vec2 R; uniform float S, EL;
layout(location=0) out vec4 A; layout(location=1) out vec4 B;
const float DC=24., RIN=3., ROUT=8.;
void main(){
  vec2 q=(gl_FragCoord.xy-R*.5)/S; float cr=cos(.16), sr=sin(.16); q=mat2(cr,sr,-sr,cr)*q;
  vec3 p=vec3(0.,sin(EL),-cos(EL))*DC, fw=normalize(-p), rt=normalize(cross(vec3(0.,1.,0.),fw)), up=cross(fw,rt);
  vec3 v=normalize(fw+(rt*q.x+up*q.y)*(2.598/DC)), L=cross(p,v); float h2=dot(L,L), haze=0.; int n=0; vec4 hit=vec4(0.); vec2 co=vec2(0.);
  for(int i=0;i<120;i++){
    float r=length(p); if(r<1.||(r>DC*1.2&&dot(p,v)>0.)) break;
    float dt=clamp(.07*r,.025,1.6);
    v+=-.75*h2*p/(r*r*r*r*r)*dt; vec3 np=p+v*dt; float nr=length(np); v+=-.75*h2*np/(nr*nr*nr*nr*nr)*dt;
    if(p.y*np.y<0.){ vec3 x=mix(p,np,p.y/(p.y-np.y)); float d=length(x.xz);
      if(d>RIN&&d<ROUT){ float c=dot(vec3(-x.z,0.,x.x)/d,normalize(v)); if(n==0){hit.xy=x.xz;co.x=c;} else if(n==1){hit.zw=x.xz;co.y=c;} n++; } }
    float w=length(np.xz); haze+=dt*exp(-abs(np.y)*1.1)*(RIN*RIN/(w*w+1.))*smoothstep(RIN-1.5,RIN+.5,w);
    p=np; }
  A=hit; B=vec4(co,haze,1.); }`;
  const LUZ = CAB + `uniform sampler2D A,B; uniform vec2 R,P; uniform float S,T,IG,FL,WH,K,PH; out vec4 o;
const float RIN=3., ROUT=8.;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float pn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,P),b=mod(i.x+1.,P);
  return mix(mix(hs(vec2(a,i.y)),hs(vec2(b,i.y)),f.x),mix(hs(vec2(a,i.y+1.)),hs(vec2(b,i.y+1.)),f.x),f.y);}
float pf(vec2 p,float P){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*pn(p,P);p*=2.;P*=2.;a*=.5;}return s;}
vec3 brasa(float x){vec3 c=mix(vec3(.30,.01,.04),vec3(.92,.12,.10),smoothstep(0.,.3,x));c=mix(c,vec3(1.,.46,.16),smoothstep(.25,.65,x));
  c=mix(c,vec3(1.,.83,.58),smoothstep(.6,1.05,x));return mix(c,vec3(1.,.97,.93),smoothstep(1.,1.6,x));}
vec3 tinta(float x){vec3 c=mix(vec3(.42,.26,.42),vec3(.72,.07,.13),smoothstep(.02,.3,x));c=mix(c,vec3(.93,.33,.28),smoothstep(.35,.8,x));
  c=mix(c,vec3(1.,.80,.75),smoothstep(.8,1.3,x));return mix(c,vec3(1.),smoothstep(1.3,1.9,x));}
vec4 disco(vec2 h,float c){
  float r=length(h); if(r<RIN) return vec4(0.);
  float eb=mix(ROUT+1.5,RIN-1.,IG), form=smoothstep(eb,eb+2.,r)*smoothstep(0.,.15,IG);
  float a=atan(h.y,h.x)/6.2831853-T*pow(r,-1.5)*mix(.55,-.4,WH), fl=WH*T*.35;
  float n=pf(vec2(a*12.,(r-fl)*2.6),12.), m=pf(vec2(a*4.+n*.3,(r-fl)*.8+7.),4.);
  float dens=(.35+.95*n)*(.88+.12*sin(r*7.+n*6.))*(.5+.8*m), x=RIN/r, temp=pow(x,1.15)*pow(max(1.-sqrt(x*.96),0.),.25)*3.1;
  float b=sqrt(.5/r), g=sqrt(1.-b*b)/(1.+b*c)*sqrt(1.-1./r), I=temp*pow(g,2.6)*dens*(1.+1.5*FL*smoothstep(7.,RIN,r));
  float al=clamp(dens*(1.3-r/ROUT),0.,1.)*smoothstep(RIN,RIN+.45,r)*(1.-smoothstep(ROUT-4.4,ROUT,r))*form;
  return vec4(WH>.5?tinta(I*.95):brasa(I*.9)*I*1.35,min(al*mix(1.15,1.3,WH),1.)); }
void main(){
  vec2 uv=gl_FragCoord.xy/R, q=(gl_FragCoord.xy-R*.5)/S; vec4 a=texture(A,uv*K), b=texture(B,uv*K); float bq=length(q), px=1.5/S;
  vec4 d1=disco(a.xy,b.x), d2=disco(a.zw,b.y); vec4 c=vec4(d1.rgb*d1.a,d1.a); c+=(1.-c.a)*vec4(d2.rgb*d2.a,d2.a);
  float ig=smoothstep(0.,1.,IG), so=1.-smoothstep(1.-px,1.+px,bq); // la sombra
  float cerca=PH*exp((dot(q/max(bq,.01),P)-1.)*9.); // el anillo se aviva del lado donde está el lápiz
  vec2 e=min(uv,1.-uv); float ef=smoothstep(0.,.16,e.x)*smoothstep(0.,.16,e.y);
  if(WH>.5){
    float s2=.34*exp(-max(bq-1.,0.)*2.6)*(1.-so); c+=(1.-c.a)*vec4(vec3(.62,.12,.2)*s2,s2)*ig;
    vec3 nu=mix(vec3(1.,.985,.98),vec3(1.,.87,.84),smoothstep(.55,1.,bq)); c+=(1.-c.a)*vec4(nu,1.)*so;
    float bo=exp(-pow((bq-1.006)*(30.-12.*FL),2.))*(.8+.2*cerca); c=mix(c,vec4(mix(vec3(.60,.04,.09),vec3(.92,.16,.13),clamp(cerca+FL,0.,1.)),1.),min(bo,1.)*ig);
    o=c*ef; return; }
  float an=exp(-pow((bq-1.012)*32.,2.))+.3*exp(-pow((bq-1.04)*8.,2.))*(1.-so);
  vec3 col=c.rgb+vec3(1.,.3,.1)*b.z*.10*ig*(1.-so)*(1.+FL)+vec3(1.,.78,.55)*an*.62*(.15+.85*ig)*(1.+2.2*FL+1.9*cerca);
  col=1.-exp(-col*1.25); float al=max(so,clamp(max(c.a,max(col.r,max(col.g,col.b))),0.,1.));
  o=vec4(min(col,vec3(al)),al)*ef; }`;
  const compila = (vs, fs) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null; const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const VS = CAB + 'in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const pr = flota && compila(VS, RAYOS), pl = pr && compila(VS, LUZ);
  let S = 1, w = 0, h = 0, prof = 1, tex = [], fb = null, dada = '', escala = 1, viva = !!pl;

  /* sin WebGL2: el mismo anillo en 2D, quieto */
  function plano(e) {
    let c = cv; if (gl) { c = cv.nextElementSibling; if (!c || !c.dataset.plano) { c = document.createElement('canvas'); c.dataset.plano = 1; c.style.cssText = cv.style.cssText; cv.after(c); cv.style.display = 'none'; } }
    c.width = w; c.height = h; const x = c.getContext('2d'), m = w / 2, n = h / 2, g = x.createRadialGradient(m, n, S, m, n, S * 1.5);
    (e.claro ? ['#B8141C', 'rgba(184,20,28,.35)', 'rgba(184,20,28,0)'] : ['#FFF7ED', 'rgba(255,117,41,.6)', 'rgba(77,3,10,0)']).forEach((k, i) => g.addColorStop([0, .12, 1][i], k));
    x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = e.claro ? '#FFFCFB' : '#000'; x.beginPath(); x.arc(m, n, S, 0, 7); x.fill();
  }
  function prepara() {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex.forEach(t => gl.deleteTexture(t)); fb = fb || gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    tex = [0, 1].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) viva = false;
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); viva = false; });
  return {
    get viva() { return viva; },
    medir(radio, dpr) { // el lienzo mide ALTO veces el radio hacia cada lado
      const lado = Math.round(radio * ALTO * 2); prof = dpr * escala; S = radio * prof; w = h = Math.round(lado * prof);
      cv.style.width = cv.style.height = lado + 'px'; cv.width = w; cv.height = h; dada = ''; if (viva) prepara();
    },
    bajar(radio, dpr) { if (escala > .5) { escala *= .8; this.medir(radio, dpr); } },
    pintar(e) { // e: {t, el, ig, fl, claro, px, py, ph, mueve}
      if (!viva) return plano(e);
      const k = e.mueve ? .5 : 1, clave = e.el.toFixed(4) + k;
      if (clave !== dada) { dada = clave; const a = Math.round(w * k), b = Math.round(h * k); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, a, b); gl.useProgram(pr.p); gl.uniform2f(pr.u.R, a, b); gl.uniform1f(pr.u.S, S * k); gl.uniform1f(pr.u.EL, e.el); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      const u = pl.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(pl.p);
      gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1); gl.uniform2f(u.R, w, h); gl.uniform2f(u.P, e.px, -e.py); gl.uniform1f(u.S, S); gl.uniform1f(u.T, e.t); gl.uniform1f(u.IG, e.ig); gl.uniform1f(u.FL, e.fl); gl.uniform1f(u.WH, e.claro ? 1 : 0); gl.uniform1f(u.K, k); gl.uniform1f(u.PH, e.ph);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};
