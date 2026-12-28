/* Los shaders del visor, como texto. La escena se calcula en lineal y el tono se aplica al final. */
const CABEZA = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler3D;\n';

export const VERTICE = CABEZA + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUV; layout(location=3) in vec2 aLuz;
layout(location=4) in vec4 aM0; layout(location=5) in vec4 aM1; layout(location=6) in vec4 aM2;
layout(location=7) in vec4 aG0; layout(location=8) in vec4 aG1; layout(location=9) in vec4 aG2; layout(location=10) in vec4 aG3; layout(location=11) in vec4 aG4;
uniform mat4 uVP; uniform int uModo;
out vec3 vP, vN, vGI; out vec2 vUV, vLuz; flat out float vSemilla;
void main() {
  vec3 p = aPos, n = aNor; vGI = vec3(0.0); vSemilla = 0.5;
  if (uModo == 1) { // una butaca: va a su lugar y toma la luz de las seis direcciones de ese punto
    p = aM0.xyz * aPos.x + aM1.xyz * aPos.y + aM2.xyz * aPos.z + vec3(aM0.w, aM1.w, aM2.w);
    n = aM0.xyz * aNor.x + aM1.xyz * aNor.y + aM2.xyz * aNor.z;
    vec3 q = normalize(n), w = q * q;
    vGI = w.x * (q.x > 0.0 ? aG0.xyz : vec3(aG0.w, aG1.xy)) + w.y * (q.y > 0.0 ? vec3(aG1.zw, aG2.x) : aG2.yzw) + w.z * (q.z > 0.0 ? aG3.xyz : vec3(aG3.w, aG4.xy));
    vSemilla = aG4.z;
  }
  vP = p; vN = n; vUV = aUV / 1024.0; vLuz = aLuz;
  gl_Position = uVP * vec4(p, 1.0);
}`;

export const FRAGMENTO = CABEZA + `
in vec3 vP, vN, vGI; in vec2 vUV, vLuz; flat in float vSemilla;
uniform sampler2D uCol, uNR, uLuz; uniform vec3 uOjo, uBase, uBorde, uVelo;
uniform vec4 uUV, uBrillo, uExtra; // uUV: escala, girado, relieve · uBrillo: rugosidad, f0, brillo, luz · uExtra: variación, libre, entorno, fuerza de emisión
uniform int uModo, uTipo, uNLuces; uniform float uMax, uGamma;
uniform vec3 uRelleno, uCentro, uRadio;
uniform vec4 uLPos[24], uLCol[24], uLDir[24];
out vec4 sale;

float azar(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruido(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y), f.z);
}

void main() {
  vec2 uv = uUV.z > 0.5 ? vec2(vUV.y * uUV.y, -vUV.x * uUV.x) : vUV * uUV.xy;
  vec4 nr = texture(uNR, uv); vec3 tex = texture(uCol, uv).rgb;
  vec3 aOjo = uOjo - vP; vec3 v = normalize(aOjo);
  vec3 n = normalize(vN); if (!gl_FrontFacing && dot(n, v) < 0.0) n = -n;

  /* relieve: el marco tangente sale de las derivadas, sin guardar tangentes */
  vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 p2 = cross(dp2, n), p1 = cross(n, dp1), T = p2 * du1.x + p1 * du2.x, B = p2 * du1.y + p1 * du2.y;
  float esc = max(dot(T, T), dot(B, B));
  vec2 nx = (nr.xy * 2.0 - 1.0) * uUV.w;
  if (esc > 1e-20) { float k = inversesqrt(esc); n = normalize(T * k * nx.x - B * k * nx.y + n * sqrt(max(0.1, 1.0 - dot(nx, nx)))); }

  if (uTipo == 3) { sale = vec4(uBase * uExtra.w, 1.0); return; }

  float manchas = ruido(vP * 1.3) * 0.6 + ruido(vP * 6.0) * 0.4 - 0.5;
  float propia = uModo == 1 ? vSemilla - 0.5 : 0.0;
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float rugosidad = clamp((uBrillo.x > 0.0 ? uBrillo.x : nr.z) + manchas * 0.16 + fract(vSemilla * 7.31) * 0.14 * float(uModo == 1) - 0.05 * float(uModo == 1), 0.12, 1.0);

  vec3 irr;
  if (uModo == 0) { // cinco muestras, sin contar las que caen en lo negro de entre piezas: quita el grano de color y las líneas oscuras en los cantos
    vec2 t = 1.1 / vec2(textureSize(uLuz, 0));
    vec3 m = vec3(0.0); float peso = 0.0;
    for (int i = 0; i < 5; i++) {
      vec3 q = texture(uLuz, vLuz + t * (i == 0 ? vec2(0.0) : i == 1 ? vec2(1.0) : i == 2 ? vec2(-1.0) : i == 3 ? vec2(1.0, -1.0) : vec2(-1.0, 1.0))).rgb;
      float p = (i == 0 ? 2.5 : 1.0) * smoothstep(0.004, 0.05, q.r + q.g + q.b) + 0.001; m += q * p; peso += p;
    }
    irr = pow(m / peso, vec3(uGamma)) * uMax;
    irr = mix(dot(irr, vec3(0.33)) * vec3(1.25, 0.95, 0.72), irr, 0.45);
  }
  else if (uModo == 1) irr = vGI * uMax * mix(0.12, 1.0, texture(uLuz, vLuz).r);
  else irr = vec3(0.04, 0.025, 0.018);
  vec3 lejos = (vP - uCentro) / uRadio;
  irr = irr * uBrillo.w + uRelleno / (1.0 + dot(lejos, lejos) * dot(lejos, lejos)); // lo que el horneado dejó sin luz
  if (uTipo == 1 && uModo == 0) irr *= 1.0 - 0.6 * abs(n.x) * abs(n.x); // los pliegues: el costado de cada uno recibe menos

  vec3 base = uBase * tex;
  if (uTipo == 1) base = mix(uBase, uBorde, clamp((1.0 - pow(ndv, 0.84) - 0.12) / 0.73, 0.0, 1.0)) * (0.55 + 0.45 * clamp(nr.z * 1.2, 0.0, 1.0));
  base *= max(0.0, 1.0 + manchas * uExtra.x * 2.0 + propia * uExtra.x * 2.0);
  vec3 f0 = uTipo == 2 ? base : vec3(uBrillo.y);

  /* brillo: se mueve con la cabeza, sale de las luces del manifiesto */
  vec3 brillo = vec3(0.0);
  float a2 = rugosidad * rugosidad; a2 *= a2; a2 = max(a2, 0.0004);
  if (uBrillo.z > 0.0) for (int i = 0; i < uNLuces; i++) {
    vec3 L = uLPos[i].xyz - vP; float d2 = dot(L, L); L *= inversesqrt(d2);
    float cono = uLDir[i].w < -1.0 ? 1.0 : smoothstep(uLDir[i].w, uLPos[i].w, dot(-L, uLDir[i].xyz));
    float ndl = dot(n, L); if (cono <= 0.0 || ndl <= 0.0) continue;
    vec3 h = normalize(L + v); float ndh = max(dot(n, h), 0.0), vdh = max(dot(v, h), 0.0);
    float d = ndh * ndh * (a2 - 1.0) + 1.0, D = a2 / (3.14159 * d * d);
    float k = sqrt(a2) * 0.5, V = 0.25 / ((ndl * (1.0 - k) + k) * (ndv * (1.0 - k) + k));
    vec3 F = f0 + (1.0 - f0) * pow(1.0 - vdh, 5.0);
    brillo += uLCol[i].rgb / max(d2, 0.6) * cono * ndl * min(D * V, 12.0) * F;
  }
  brillo *= uBrillo.z * clamp(dot(irr, vec3(0.333)) * 5.0, 0.0, 1.0); // sin luz alrededor no hay de dónde brillar

  vec3 c = base * irr;
  c += uVelo * irr * (0.05 + 0.75 * pow(1.0 - ndv, 2.0)); // el velo de la tela a contraluz
  if (uExtra.z > 0.0) { // lo que refleja: claro arriba, oscuro abajo, con vetas anchas
    vec3 r = reflect(-v, n); float arriba = smoothstep(-0.5, 0.9, r.z), franja = 0.5 + 0.5 * sin(r.x * 7.0 + r.z * 5.0 + ruido(vP * 3.0) * 3.0);
    vec3 fr = f0 + (max(vec3(1.0 - rugosidad), f0) - f0) * pow(1.0 - ndv, 5.0);
    c = c * (uTipo == 2 ? 0.62 : 1.0) + fr * irr * uExtra.z * (0.2 + 1.4 * arriba * arriba + 0.25 * franja * franja * franja);
  }
  sale = vec4(c + brillo, 1.0);
}`;

export const NIEBLA_V = CABEZA + `
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec4 uPunta, uEje; uniform vec3 uX, uY;
out vec3 vP, vN; out float vT;
void main() {
  float t = aPos.z, r = 0.11 + t * uEje.w * uPunta.w; vec3 lado = uX * aPos.x + uY * aPos.y;
  vP = uPunta.xyz + uEje.xyz * t * uEje.w + lado * r; vN = lado - uEje.xyz * uPunta.w; vT = t;
  gl_Position = uVP * vec4(vP, 1.0);
}`;
export const NIEBLA_F = CABEZA + `
in vec3 vP, vN; in float vT; uniform vec3 uOjo, uColor; out vec4 sale;
void main() {
  vec3 v = uOjo - vP; float d = length(v), borde = abs(dot(normalize(vN), v / d));
  float f = borde * borde * borde * exp(-2.6 * vT) * smoothstep(0.0, 0.05, vT) * (1.0 - smoothstep(0.65, 1.0, vT)) * smoothstep(0.5, 2.5, d);
  sale = vec4(uColor * f, 0.0);
}`;

export const PANTALLA = CABEZA + `
out vec2 vUV;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
export const BRILLO = CABEZA + `
in vec2 vUV; uniform sampler2D uTex; uniform vec3 uPaso; out vec4 sale;
void main() {
  vec3 c = texture(uTex, vUV).rgb * 0.227 + (texture(uTex, vUV + uPaso.xy * 1.385).rgb + texture(uTex, vUV - uPaso.xy * 1.385).rgb) * 0.316 + (texture(uTex, vUV + uPaso.xy * 3.231).rgb + texture(uTex, vUV - uPaso.xy * 3.231).rgb) * 0.070;
  if (uPaso.z > 0.0) c = min(max(c - uPaso.z, 0.0), vec3(8.0));
  sale = vec4(c, 1.0);
}`;
export const FINAL = CABEZA + `
in vec2 vUV; uniform sampler2D uTex, uH0, uH1, uH2; uniform sampler3D uTono;
uniform vec4 uTabla; uniform vec3 uAcabado; out vec4 sale;
float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture(uTex, vUV).rgb + (texture(uH0, vUV).rgb * 0.6 + texture(uH1, vUV).rgb * 0.45 + texture(uH2, vUV).rgb * 0.35) * uAcabado.x;
  vec3 e = clamp((log2(max(c * exp2(uTabla.w), 1e-6)) - uTabla.x) / (uTabla.y - uTabla.x), 0.0, 1.0);
  c = texture(uTono, e * (uTabla.z - 1.0) / uTabla.z + 0.5 / uTabla.z).rgb;
  vec2 d = vUV * 2.0 - 1.0; c *= 1.0 - uAcabado.y * pow(clamp(dot(d, d) * 0.75, 0.0, 1.6), 1.35);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float g = azar(gl_FragCoord.xy) - azar(gl_FragCoord.xy + 71.7); // ruido triangular: grano y, a la vez, nada de bandas en lo oscuro
  c += g * (1.0 + uAcabado.z * 4.0 * lum * (1.0 - lum)) / 255.0;
  sale = vec4(c, 1.0);
}`;
