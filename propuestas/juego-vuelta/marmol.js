/* El mármol del modo claro de la portada, pintado una sola vez como fondo del tablero. */
window.Marmol = (() => {
  const PRE = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  function programa(gl, frag, nombres) {
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, PRE + frag)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return Object.assign(Object.fromEntries(nombres.map(k => [k, gl.getUniformLocation(pr, k)])), { pr });
  }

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
  return marmol;
})();
