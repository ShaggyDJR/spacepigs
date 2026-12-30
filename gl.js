// A small WebGL2 renderer: lit and shadowed meshes, glowing sprites, bloom and tone mapping.
// Everything is in world units with y pointing up. The game's play plane is z = 0.
const M4 = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  move: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  scale: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  chain: (...m) => m.reduce(M4.mul),
  apply: (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]],
};
const rgbOf = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const linear = c => (typeof c === 'string' ? rgbOf(c) : c).map(v => v ** 2.2);

const Renderer = (() => {
'use strict';
const BONES = 16, MAX_LIGHTS = 14, SHADOW = 2048;
const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
const NOISE = `
float hash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 8.))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8) / 16777216.; }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return s; }
`;
const MESH_VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat; layout(location=4) in uvec4 aBone; layout(location=5) in vec4 aBaked;
uniform mat4 uVP, uShadowVP, uBones[${BONES}]; uniform vec4 uPal[8]; uniform float uFront;
out vec3 vPos, vNor, vLocal, vBaked; out vec4 vShadow; out vec4 vCol; out vec2 vSurf; flat out int vKind;
void main() {
  float w = float(aBone.z) / 255.;
  mat4 m = uBones[aBone.x] * (1. - w) + uBones[aBone.y] * w;
  vec4 p = m * vec4(aPos, 1);
  vPos = p.xyz; vLocal = aPos; vNor = mat3(m) * aNor;
  int pal = int(aMat.w * 255. + .5);
  vCol = pal > 0 ? uPal[pal - 1] : vec4(pow(aCol.rgb, vec3(2.2)), aCol.a * 8.); if (int(aMat.z * 255. + .5) == 10) vCol = vec4(aCol.rgb, 0);
  vSurf = aMat.xy; vKind = int(aMat.z * 255. + .5); vBaked = aBaked.rgb * 3.;
  vShadow = uShadowVP * vec4(p.xyz + normalize(vNor) * 1.1, 1);
  gl_Position = uVP * p; vec4 q = uVP * (p + vec4(0, 0, uFront, 0)); gl_Position.z = q.z / q.w * gl_Position.w;   // drawn as if nearer, so ledges never hide it
}`;
const MESH_FS = HEAD + `precision highp sampler2DShadow;
in vec3 vPos, vNor, vLocal, vBaked; in vec4 vShadow; in vec4 vCol; in vec2 vSurf; flat in int vKind;
uniform sampler2DShadow uShadow; uniform sampler2D uNoise, uAtlas; uniform vec3 uEye, uSun, uSunCol, uSky, uGround, uFog; uniform float uTime, uRim, uFlash; uniform vec2 uFogZ;
uniform int uLights; uniform vec4 uLightPos[${MAX_LIGHTS}]; uniform vec3 uLightCol[${MAX_LIGHTS}];
out vec4 o;
float hash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 8.))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8) / 16777216.; }
vec3 lit(vec3 L, vec3 c, vec3 N, vec3 V, vec3 alb, float r, float m, float wrap) {
  float nl = dot(N, L), d = max((nl + wrap) / (1. + wrap), 0.);
  vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.), a = max(r * r, .02), k = nh * nh * (a * a - 1.) + 1.;
  float s = a * a / (12.6 * k * k) * max(nl, 0.);
  vec3 F = mix(vec3(.04), alb, m) + .5 * pow(1. - max(dot(H, V), 0.), 5.);
  return c * (alb * (1. - m) * d + F * min(s, 12.));
}
vec3 env(vec3 R) {
  float box = smoothstep(.80, .93, dot(R, normalize(vec3(-.45, .55, .7)))) + .5 * smoothstep(.9, .97, dot(R, normalize(vec3(.8, .25, .5))));
  return mix(uGround, uSky, smoothstep(-.7, .8, R.y)) * 1.6 + box * uSunCol * .55;
}
void main() {
  vec3 N = normalize(vNor), V = normalize(uEye - vPos), alb = vCol.rgb; float rough = vSurf.x, metal = vSurf.y, wrap = 0.; vec3 emit = alb * vCol.a;
  vec2 p = vLocal.xy, w = fwidth(p) + .0001;
  if (vKind == 1 && abs(N.z) > .8) {                     // wall plates: seams, rivets, brushed grain
    vec2 cell = vec2(64, 48), c = p / cell, id = floor(c), f = (fract(c) - .5) * cell, e = cell * .5 - abs(f);
    float edge = min(e.x, e.y), seam = 1. - smoothstep(.35, .35 + w.x * 1.2 + .25, edge), lip = 1. - smoothstep(.6, 2.2, edge);
    alb *= .86 + .28 * hash(id) + .10 * (texture(uNoise, p * vec2(.006, .11)).r - .5) + .24 * (texture(uNoise, p * .0021).r - .5);
    N = normalize(N + lip * .5 * vec3(e.x < e.y ? sign(f.x) : 0., e.x < e.y ? 0. : sign(f.y), 0));
    vec2 rv = abs(f) - (cell * .5 - 4.5); float rd = length(rv), riv = 1. - smoothstep(1., 1. + w.x, rd);
    N = normalize(N + riv * .7 * vec3(rv * sign(f), 0) ); alb *= 1. + riv * .35 - seam * .75; rough += .12 * (texture(uNoise, p * .006).r - .5);
  } else if (vKind == 2) {                               // hazard stripes
    float s = abs(fract((p.x + p.y * 1.0) / 15.) - .5), a = w.x / 15. + .008;
    float wear = smoothstep(.62, .74, texture(uNoise, p * .021).r) * .45;
    alb = mix(mix(vec3(.93, .47, .02), vec3(.028, .026, .04), smoothstep(.25 - a, .25 + a, s)), vec3(.28, .3, .34), wear); emit = alb * .05;
  } else if (vKind == 3) {                               // control screens
    vec2 g = p / vec2(3.4, 5.), id = floor(g), f = fract(g); float t = floor(uTime * .7 + hash(vec2(id.y, 3.)) * 9.);
    float on = step(hash(vec2(id.x * .7 + t, id.y)), .55) * step(fract(id.x * .037 + id.y * .31), .62);
    float bar = on * smoothstep(.0, .12, f.x) * smoothstep(1., .88, f.x) * smoothstep(.3, .4, f.y) * smoothstep(.72, .62, f.y);
    float wave = sin(p.x * .09 + uTime * 2.) * 7. + sin(p.x * .21 - uTime * 3.1) * 4., y = mod(p.y, 48.) - 24., line = exp(-abs(y - wave) * .55);
    emit = vec3(.01, .05, .08) + vec3(.05, .5, .6) * bar * .55 + vec3(.3, 1., .8) * line * .8; alb = vec3(.01); rough = .12;
  } else if (vKind == 4) {                               // distant towers with lit windows
    vec2 q = vec2(abs(N.x) > .5 ? vLocal.z : p.x, p.y) / vec2(9., 13.), id = floor(q), f = abs(fract(q) - .5);
    float h = hash(id + floor(vCol.r * 90.)), aa = fwidth(q.x) + .02, win = (1. - smoothstep(.28, .28 + aa, f.x)) * (1. - smoothstep(.3, .3 + aa, f.y)) * step(abs(N.y), .5);
    emit = win * step(.62, h) * mix(vec3(1., .62, .25), vec3(.3, .85, 1.), step(.86, h)) * (.12 + h * .3); alb *= 1. - win * .4;
  } else if (vKind == 10) {                              // lettering from the sign picture; blue says how much it lights itself
    vec3 t = pow(texture(uAtlas, vCol.rg, -.7).rgb, vec3(2.2)); alb = t * (1. - vCol.b * .5); emit = t * vCol.b;
  } else if (vKind == 11 && N.y > .8) {                  // open mesh floor
    vec2 q = vLocal.xz / vec2(5.2, 3.4), f = abs(fract(q) - .5), g = fwidth(q); float hole = (1. - smoothstep(.34 - g.x, .34 + g.x, f.x)) * (1. - smoothstep(.27 - g.y, .27 + g.y, f.y)) * (1. - smoothstep(.25, .6, max(g.x, g.y)));
    alb *= 1. - hole * .82; metal *= 1. - hole;
  } else if (vKind == 12) {                              // corrugated crates
    if (abs(N.z) > .8) { float s = p.x * 1.9; N = normalize(N + vec3(cos(s) * .55 * (1. - smoothstep(.5, 1.4, w.x * 1.9)), 0, 0)); } alb *= .82 + .36 * texture(uNoise, p * .013).r;
  } else if (vKind == 13 && N.y > .8) {                  // diner floor
    vec2 q = vLocal.xz / 7.75, g = fwidth(q), s = sign(fract(q * .5) - .5) * smoothstep(vec2(0), g + .01, min(fract(q), 1. - fract(q))); alb = mix(alb, vec3(.09, .075, .12), .5 - .5 * s.x * s.y);
  } else if (vKind >= 15 && N.y > .8) {                 // conveyor belts: arrows on the move
    float d = vKind == 15 ? 1. : -1., s = fract((vLocal.x * d + abs(vLocal.z + 9.) * .55 - uTime * 62.) / 24.); float e = fwidth(vLocal.x) / 24. + .01; alb = mix(alb, vec3(.95, .55, .06), smoothstep(.0, e, s) * smoothstep(.3 + e, .3, s) * step(abs(vLocal.z + 9.), 26.)); emit = alb * .12;
  } else if (vKind == 14) {                              // old paint coming off old steel
    float chip = smoothstep(.60, .70, texture(uNoise, vLocal.xy * .017 + vLocal.zz * .011).r); alb = mix(alb * (.8 + .4 * texture(uNoise, vLocal.xz * .009 + .3).r), vec3(.30, .27, .27), chip * .8); metal = mix(metal, .6, chip);
  } else if (vKind == 5) {                               // visor
    emit = vCol.rgb * (.12 + .5 * smoothstep(.2, .9, N.y) + .25 * smoothstep(.93, .99, sin(vLocal.z * .55 + vLocal.y * .5 + 1.2))); wrap = .2;
  } else if (vKind == 9) {                               // rocket paint: pink snout, orange stripe
    alb = mix(alb, vec3(1., .33, .01), 1. - smoothstep(1.6, 1.6 + w.y, abs(p.y + 3.4))); alb = mix(alb, vec3(.9, .32, .30), smoothstep(34., 34. + w.x, p.x)); emit = vec3(0);
  } else if (vKind == 6) wrap = .45;                     // skin: light bleeds past the edge
  else if (vKind == 8) { wrap = .25; N = normalize(N + .1 * vec3(sin(vLocal.y * 9.), 0, 0) * smoothstep(1.2, .3, w.y * 9.)); }   // knitted wool

  vec3 s = vShadow.xyz * .5 + .5; float sh = 0.;
  if (all(greaterThan(s, vec3(0))) && all(lessThan(s, vec3(1)))) { for (int i = 0; i < 4; i++) sh += texture(uShadow, vec3(s.xy + (vec2(i & 1, i >> 1) - .5) * ${(1.7 / SHADOW).toFixed(6)}, s.z - .0012)); sh *= .25; } else sh = 1.;
  vec3 c = alb * mix(uGround, uSky, N.y * .5 + .5) * (1. - metal * .5);
  c += lit(uSun, uSunCol * sh, N, V, alb, rough, metal, wrap);
  c += alb * vBaked;
  for (int i = 0; i < uLights; i++) {
    vec3 L = uLightPos[i].xyz - vPos; float d = length(L), a = max(1. - d / uLightPos[i].w, 0.);
    if (a > 0.) c += lit(L / d, uLightCol[i] * a * a, N, V, alb, rough, metal, max(wrap, .15));
  }
  float nv = max(dot(N, V), 0.), fr = pow(1. - nv, 5.);
  c += env(reflect(-V, N)) * (mix(vec3(.04), alb, metal) + fr * .35 * (1. - rough)) * (1. - rough * .75);
  c += uRim * pow(1. - nv, 2.6) * (uSky * 1.8 + .12) * smoothstep(-.5, .6, N.y + .2);
  if (vKind == 6) c += alb * vec3(.16, .03, .03) * pow(1. - nv, 2.);
  c += emit; c = mix(c, vec3(2.2), uFlash);
  c = mix(c, uFog, smoothstep(uFogZ.x, uFogZ.y, uEye.z - vPos.z));
  o = vec4(min(c, vec3(30.)), 1);
}`;
const DEPTH_FS = HEAD + `void main() {}`;
const SPRITE_VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aCol; layout(location=3) in float aKind;
uniform mat4 uVP; uniform float uFront; out vec2 vUV; out vec4 vCol; out vec3 vPos; flat out int vKind;
void main() { vUV = aUV; vCol = aCol; vPos = aPos; vKind = int(aKind); gl_Position = uVP * vec4(aPos, 1); vec4 q = uVP * vec4(aPos.xy, aPos.z + uFront, 1); gl_Position.z = q.z / q.w * gl_Position.w; }`;
const SPRITE_FS = HEAD + `in vec2 vUV; in vec4 vCol; in vec3 vPos; flat in int vKind; uniform float uTime; uniform sampler2D uTex; out vec4 o;` + NOISE + `
void main() {                                            // premultiplied: alpha 0 adds light, alpha 1 covers
  vec2 q = vUV * 2. - 1.; float r = length(q), a = 0.;
  if (vKind == 0) a = pow(max(1. - r, 0.), 2.2);                                  // glow
  else if (vKind == 1) a = pow(max(1. - abs(q.y), 0.), 1.6);                      // beam
  else if (vKind == 2) {                                                          // window glass
    float s = fract((vPos.x - vPos.y) / 105.); a = 1.; o = vec4(vCol.rgb * (.35 + smoothstep(.0, .02, s) * smoothstep(.22, .2, s) + .8 * smoothstep(.28, .29, s) * smoothstep(.34, .33, s)), vCol.a); return; }
  else if (vKind == 3) {                                                          // exit portal
    float t = atan(q.y, q.x), n = noise(vec2(t * 1.9 + r * 5. - uTime * 1.6, r * 5. + uTime * 1.3)) + .5 * noise(vec2(t * 3. - r * 9. + uTime * 2., r * 9.));
    a = smoothstep(1., .86, r); o = vec4(mix(vec3(.25, .12, 1.1), vec3(.3, 1.5, 1.9), n * .8) * (.12 + .8 * n * n + .5 * pow(max(1. - r, 0.), 3.)) * a, a * .85); return; }
  else if (vKind == 4) a = smoothstep(1., .1, r);                                 // smoke
  else { vec4 t = texture(uTex, vUV); o = vec4(pow(t.rgb, vec3(2.2)) * vCol.rgb * t.a, t.a * vCol.a) ; return; }
  o = vCol * a;
}`;
// A tape that has been recorded over at least twice, in a pillarboxed 4:3 picture.
const TAPE_FS = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform float uT, uFade, uCalm, uAspect;` + NOISE + `
const mat3 YIQ = mat3(.299, .596, .211, .587, -.274, -.523, .114, -.322, .312), RGB = mat3(1., 1., 1., .956, -.272, -1.106, .621, -.647, 1.703);
vec3 tape(vec2 p) { return p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. ? vec3(0) : YIQ * texture(uTex, p).rgb; }
void main() {
  vec2 uv = vec2((vUV.x - .5) * uAspect / 1.3333 + .5, vUV.y); if (uv.x < 0. || uv.x > 1.) { o = vec4(0, 0, 0, 1); return; }
  float rough = 1. - uCalm * .8, f = floor(uT * 30.), line = floor(uv.y * 240.), start = exp(-uT * 2.1), bad = clamp(start + .22 + .5 * smoothstep(.55, .9, noise(vec2(uT * 1.7, 4.))), 0., 1.2) * rough;
  float roll = start * 1.6 * rough, y = fract(uv.y + roll), bar = smoothstep(.05, .0, abs(fract(uv.y + roll + .5) - .5)) * step(.02, roll);   // picture rolls until the tracking settles
  float x = uv.x + (noise(vec2(line * .9, f)) - .5) * .012 * bad + sin(line * .045 + uT * 5.) * .0022 * rough;
  float band = fract(uT * .21 + .35), near = abs(uv.y - band), tear = smoothstep(.075, 0., near) * rough; x += tear * (noise(vec2(line * .5, f * 1.3)) - .35) * .16;   // tracking error creeping up the screen
  float foot = smoothstep(.055, .0, uv.y) * rough; x += foot * (.10 + .08 * noise(vec2(line * .3, f)));   // head switching at the bottom edge
  vec2 p = vec2(x, y); float lum = 0.; for (int i = -2; i <= 2; i++) lum += tape(p + vec2(float(i) * .0011, 0)).x * .2;
  lum += (tape(p).x - lum) * .5 + .20 * tape(p - vec2(.024, 0)).x - .10 * tape(p - vec2(.011, 0)).x;     // ghosting and ringing
  vec2 col = vec2(0); float cy = (floor(y * 120.) + .5) / 120.; for (int i = 0; i < 9; i++) col += tape(vec2(x - .012 - (float(i) - 2.) * .0055, cy)).yz / 9.;   // colour smears and drifts right
  col *= 2.1 + .6 * noise(vec2(uT * 3., line * .02)); float hue = (noise(vec2(uT * 2., 9.)) - .5) * .9 * bad + tear * 1.5; col = mat2(cos(hue), sin(hue), -sin(hue), cos(hue)) * col;
  float grain = hash(vec2(floor(uv.x * 460.), line) + f * vec2(17., 31.)), coarse = noise(vec2(uv.x * 90. + f * 13., line * .8 + f * 7.));
  lum = lum * (1.5 - .25 * bad) + .085 + (grain - .5) * (.17 + .27 * bad) + (coarse - .5) * .16; col += (vec2(noise(vec2(uv.x * 22. + f * 5., line * .22 + f)), noise(vec2(uv.x * 22. - f * 3., line * .22 + f * 2.))) - .5) * (.16 + .30 * bad);
  float d = hash(vec2(line, f + 7.)), from = hash(vec2(line, f + 3.)), len = .03 + .22 * hash(vec2(line, f + 5.)), s = uv.x - from; if (d > .988 - .05 * bad * rough && s > 0. && s < len) lum += (1. - s / len) * 1.1 * rough;   // dropouts with comet tails
  lum += (tear * .55 + foot * .6) * step(.45, hash(vec2(floor(uv.x * 130. + from * 40.), line) + f)) * rough; lum *= 1. - bar * .9;
  vec3 c = RGB * vec3(lum, col); c *= .84 + .16 * sin(uv.y * 240. * 6.2832); vec2 q = uv - .5; c *= 1. - dot(q, q) * .9;
  float edge = smoothstep(0., .006, uv.x) * smoothstep(1., .994, uv.x); o = vec4(clamp(c, 0., 1.) * uFade * edge, 1);
}`;
// The opening crawl: one tall picture of text on a floor tilted 34 degrees, measured in hundredths of the screen's height.
const CRAWL_VS = HEAD + `uniform float uScroll, uAspect; uniform vec2 uSize; out vec2 vUV;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUV = vec2(c.x, 1. - c.y); float y = c.y * uSize.y - uScroll;
  gl_Position = vec4((c.x - .5) * uSize.x / (50. * uAspect), -(50. + y * .829) / 50., 0., (62. - y * .559) / 62.); }`;
const CRAWL_FS = HEAD + `in vec2 vUV; uniform sampler2D uTex; uniform float uH, uFade; out vec4 o;
void main() { float y = 1. - gl_FragCoord.y / uH; o = vec4(1., .827, .29, 1.) * texture(uTex, vUV).a * smoothstep(.2, .46, y) * smoothstep(.9, .82, y) * uFade; }`;
const FULL_VS = HEAD + `out vec2 vUV; void main() { vUV = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(vUV * 2. - 1., 1, 1); }`;
const SKY_FS = HEAD + `in vec2 vUV; out vec4 o; uniform vec3 uC[5], uP[3]; uniform vec3 uPlanet; uniform float uSeed, uPig;` + NOISE + `
void main() {
  vec2 p = vUV * vec2(1.7778, 1); vec2 q = p * 2.1 + uSeed;
  float n = fbm(q + 1.6 * vec2(fbm(q + 3.), fbm(q * 1.1 + 9.))), d = fbm(q * 1.7 + 20.), l = clamp(n * 1.5 - .38 + (vUV.x - .5) * .25 - (vUV.y - .5) * .3, 0., 1.);
  vec3 c = mix(uC[0], uC[1], smoothstep(0., .35, l)); c = mix(c, uC[2], smoothstep(.3, .6, l)); c = mix(c, uC[3], smoothstep(.55, .85, l) * .8); c = mix(c, uC[4], smoothstep(.8, 1.1, l) * .7);
  c *= .55 + .9 * d;
  for (int i = 0; i < 3; i++) { float z = 60. + float(i) * 70.; vec2 g = p * z, id = floor(g), f = fract(g) - .5; float h = hash(id + float(i) * 17.);
    if (h > .988) { vec2 j = (vec2(hash(id + 5.), hash(id + 8.)) - .5) * .6; float s = length(f - j) / z * 1152.; c += exp(-s * s * (.6 + 1.2 * hash(id + 6.))) * (.12 + 1.5 * pow(hash(id + 2.), 3.)) * mix(vec3(1., .85, .7), vec3(.75, .88, 1.), hash(id + 4.)); } }
  vec2 v = (p - uPlanet.xy) / uPlanet.z; float r = length(v), aa = fwidth(r) * 1.2; vec3 L = normalize(vec3(-.62, .5, .55));
  float ca = cos(.38), sa = sin(.38); vec2 k = vec2(ca * v.x + sa * v.y, (-sa * v.x + ca * v.y) / .27); float rr = length(k);
  float ring = smoothstep(1.35, 1.38, rr) * smoothstep(2.15, 2.1, rr) * (.35 + .65 * noise(vec2(rr * 26., 1.))) * (1. - .85 * smoothstep(.03, 0., abs(rr - 1.78)));
  bool front = (-sa * v.x + ca * v.y) < 0.;
  vec3 rc = mix(uP[1], uP[0], .6) * ring * .8; float shade = 1.; ring *= 1. - uPig;
  if (uPig > .5) for (float s = -1.; s < 2.; s += 2.) {      // ears: that's no moon
    vec2 e = v - vec2(s * .62, .9); e = mat2(.88, s * .47, -s * .47, .88) * e; float d = length(e / vec2(.2 * (1. - e.y * .9), .36)); vec3 ec = mix(vec3(.20, .16, .19), vec3(.34, .15, .19), smoothstep(.75, .6, d)) * (s < 0. ? 1.5 : .7);
    c = mix(ec, c, smoothstep(.98, 1.02, d)); }
  if (!front) c = mix(c, rc * shade, ring * .85);
  if (r < 1. + aa) { vec3 N = vec3(v, sqrt(max(1. - r * r, 0.))); float y = -sa * v.x + ca * v.y;
    float b = fbm(vec2(v.x * 1.2 + uSeed, y * 7. + .7 * fbm(v * 4. + uSeed))); vec3 a = mix(uP[2], uP[1], smoothstep(.2, .5, b)); a = mix(a, uP[0], smoothstep(.45, .75, b));
    if (uPig > .5) {
      vec2 g = vec2(atan(N.x, N.z) * 13., asin(N.y) * 15.), id = floor(g), f = abs(fract(g) - .5), g2 = g * 3.7; a = mix(vec3(.20, .17, .20), vec3(.36, .30, .33), hash(id)) * (.75 + .5 * hash(floor(g2) + 40.)); a *= 1. - .35 * smoothstep(.44, .48, max(f.x, f.y));
      a *= 1. - .85 * smoothstep(.05, .035, abs(N.y + .28)); vec3 q = normalize(vec3(-.12, .16, 1.)); float sd = distance(N, q); vec2 o2 = N.xy - q.xy;
      a = mix(a, vec3(.62, .30, .35) * (.85 + .3 * smoothstep(.4, .0, length(o2 - vec2(-.1, .12)))), smoothstep(.40, .385, sd)); a *= 1. - .8 * smoothstep(.025, .01, abs(sd - .40));
      for (float s = -1.; s < 2.; s += 2.) { a = mix(a, vec3(.05, .9, .35) * 1.2, smoothstep(1., .75, length((o2 - vec2(s * .13, 0.)) / vec2(.06, .11)))); a = mix(a, vec3(.03), smoothstep(1., .85, length((N.xy - q.xy - vec2(s * .3, .46)) / vec2(.085, .085)))); }
      a += vec3(1., .8, .5) * step(.93, hash(floor(g2 * 2.) + 9.)) * smoothstep(.3, .0, dot(N, L)) * 1.5;
    }
    float li = smoothstep(-.12, 1., dot(N, L)) * (1. + uPig * .9) + uPig * .1; vec3 pc = a * li * 1.25 + uP[0] * pow(1. - N.z, 3.) * smoothstep(-.1, .6, dot(N, L)) * .8;
    pc *= 1. - (1. - uPig) * .55 * smoothstep(.05, .0, abs(k.y * .27 - .16 - .02)) * step(0., N.z); c = mix(pc, c, smoothstep(1. - aa, 1. + aa, r)); }
  c += uP[1] * .35 * exp(-max(r - 1., 0.) * 7.) * step(1., r) * smoothstep(-.5, .8, dot(v / max(r, .01), L.xy));
  if (front) c = mix(c, rc * shade, ring * .92);
  o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1);
}`;
const COPY_FS = HEAD + `in vec2 vUV; uniform sampler2D uTex; uniform vec4 uRect; uniform float uGain; uniform vec3 uFog; out vec4 o;
void main() { o = vec4(pow(texture(uTex, uRect.xy + vUV * uRect.zw).rgb, vec3(2.2)) * uGain, 1); }`;
const DOWN_FS = HEAD + `in vec2 vUV; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst; out vec4 o;
vec3 g(float x, float y) { vec3 c = texture(uTex, vUV + vec2(x, y) * uPx).rgb; return uFirst > 0. ? c / (1. + max(c.r, max(c.g, c.b)) * .15) : c; }
void main() { vec3 c; if (uFirst > 0.) c = (g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) * .25; else c = (g(0., 0.) * 4. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) / 8.; if (uFirst > 0.) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.2, m); } o = vec4(c, 1); }`;
const UP_FS = HEAD + `in vec2 vUV; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
vec3 g(float x, float y) { return texture(uTex, vUV + vec2(x, y) * uPx).rgb; }
void main() { o = vec4((g(-2., 0.) + g(2., 0.) + g(0., 2.) + g(0., -2.) + 2. * (g(-1., 1.) + g(1., 1.) + g(1., -1.) + g(-1., -1.))) / 12., 1); }`;
const FINAL_FS = HEAD + `in vec2 vUV; uniform sampler2D uTex, uBloom; uniform float uFade, uDim, uSmooth, uFilm, uClock; uniform vec2 uPx; out vec4 o;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 at(vec2 d) { vec3 c = textureLod(uTex, vUV + d * uPx, 0.).rgb; return c / (1. + max(c.r, max(c.g, c.b))); }   // squeezed, so bright edges smooth too
float luma(vec3 c) { return sqrt(dot(c, vec3(.299, .587, .114))); }
void main() {
  vec3 c = at(vec2(0));
  if (uSmooth > 0.) {                                    // find the edge direction, then blur along it
    float a = luma(at(vec2(-1, -1))), b = luma(at(vec2(1, -1))), d = luma(at(vec2(-1, 1))), e = luma(at(vec2(1, 1))), m = luma(c), lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
    if (hi - lo > max(.03, hi * .09)) {
      vec2 v = vec2(-((a + b) - (d + e)), (a + d) - (b + e)); v = clamp(v / (min(abs(v.x), abs(v.y)) + max((a + b + d + e) * .03, .008)), -3., 3.);
      vec3 p = .5 * (at(v * -.16667) + at(v * .16667)), q = p * .5 + .25 * (at(v * -.5) + at(v * .5)); float l = luma(q); c = l < lo || l > hi ? p : q;
    }
  }
  c /= max(1. - max(c.r, max(c.g, c.b)), .02); c += texture(uBloom, vUV).rgb * .42; vec2 q = vUV - .5;
  c *= 1. - dot(q, q) * .55; c = pow(aces(c * .92), vec3(1. / 2.2));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  if (uFilm > 0.) {                                      // black and white, shown on a projector that has seen some things
    float l = pow(dot(c, vec3(.34, .52, .14)), 1.12) * 1.1, f = floor(uClock * 14.), worn = step(.75, uFilm);
    l += (rnd(floor(gl_FragCoord.xy * .7) + f * 1.7) - .5) * .085; l *= 1. - dot(q, q) * .9; l *= 1. - worn * .035 * rnd(vec2(f, 3.));
    for (int i = 0; i < 2; i++) { float g = floor(uClock * 1.6 + float(i) * .5), x = rnd(vec2(g, float(i) + 7.)) + sin(vUV.y * 5. + g) * .0012; l += worn * step(.45, rnd(vec2(g, 9.))) * smoothstep(.0011, .0, abs(vUV.x - x)) * .22; }
    c = vec3(1., .985, .95) * l;
  }
  o = vec4(c * uFade * uDim, 1);
}`;


return class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('this browser has no WebGL 2');
    this.canvas = canvas;
    this.hdr = gl.getExtension('EXT_color_buffer_float') ? gl.R11F_G11F_B10F : gl.getExtension('EXT_color_buffer_half_float') ? gl.RGBA16F : gl.RGB8;   // some phones only have the second
    this.programs = { mesh: this.program(MESH_VS, MESH_FS), depth: this.program(MESH_VS, DEPTH_FS), sprite: this.program(SPRITE_VS, SPRITE_FS), sky: this.program(FULL_VS, SKY_FS), copy: this.program(FULL_VS, COPY_FS), tape: this.program(FULL_VS, TAPE_FS), crawl: this.program(CRAWL_VS, CRAWL_FS), down: this.program(FULL_VS, DOWN_FS), up: this.program(FULL_VS, UP_FS), final: this.program(FULL_VS, FINAL_FS) };
    this.empty = gl.createVertexArray();
    this.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW); this.params(gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.shadowFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    this.noise = this.noiseTexture();
    this.dynamic = this.spriteBuffer(null);
    this.targets = null;
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  params(filter, wrap = this.gl.CLAMP_TO_EDGE) {
    const gl = this.gl;
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  // A MeshBuilder's vertices, uploaded.
  mesh(b) {
    const gl = this.gl, n = b.pos.length / 3, SIZE = 40, data = new ArrayBuffer(n * SIZE), f = new Float32Array(data), u = new Uint8Array(data);
    for (let i = 0; i < n; i++) {
      const o = i * SIZE, q = o / 4;
      for (let k = 0; k < 3; k++) { f[q + k] = b.pos[i * 3 + k]; f[q + 3 + k] = b.nor[i * 3 + k]; }
      for (let k = 0; k < 4; k++) { u[o + 24 + k] = b.col[i * 4 + k]; u[o + 28 + k] = b.mat[i * 4 + k]; u[o + 32 + k] = b.bone[i * 4 + k]; u[o + 36 + k] = b.baked ? b.baked[i * 4 + k] : 0; }
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 6; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, SIZE, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, SIZE, 12);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, SIZE, 24); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, SIZE, 28);
    gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, SIZE, 32); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, SIZE, 36);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(b.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: b.idx.length };
  }
  // Sprites are flat quads: ten numbers a corner (position, uv, colour, kind).
  spriteBuffer(data) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    [[3, 0], [2, 12], [4, 20], [1, 36]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
    gl.bindVertexArray(null);
    return { vao, buf, n: data ? data.length / 10 : 0 };
  }
  texture(source) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); this.params(gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }
  // Tiling cloud noise, worked out once: grain and wear on metal.
  noiseTexture() {
    const gl = this.gl, N = 256, v = new Float32Array(N * N), out = new Uint8Array(N * N), t = gl.createTexture();
    for (let oct = 0, cells = 8, amp = 0.5; oct < 5; oct++, cells *= 2, amp *= 0.5) {
      const r = (x, y) => Art.hash(x % cells, y % cells, 90 + oct), k = cells / N, s = f => f * f * (3 - 2 * f);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = Math.floor(x * k), j = Math.floor(y * k), u = s(x * k - i), w = s(y * k - j); v[y * N + x] += amp * ((r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - w) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * w); }
    }
    for (let i = 0; i < v.length; i++) out[i] = Math.max(0, Math.min(255, v[i] * 255));
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, out); gl.generateMipmap(gl.TEXTURE_2D);
    this.params(gl.LINEAR, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }
  colorTarget(w, h, format) {
    const gl = this.gl, t = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); this.params(gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb, w, h };
  }
  // The sky is expensive, so it is painted once into a picture.
  sky({ sky, planet, at, seed, pig = 0 }) {
    const gl = this.gl, o = this.colorTarget(2048, 1152, gl.RGBA8), { p, u } = this.programs.sky;
    gl.viewport(0, 0, o.w, o.h); gl.useProgram(p); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.empty);
    gl.uniform3fv(u.uC, sky.flatMap(linear)); gl.uniform3fv(u.uP, planet.flatMap(linear)); gl.uniform3fv(u.uPlanet, at); gl.uniform1f(u.uSeed, seed); gl.uniform1f(u.uPig, pig);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return o.t;
  }
  tape(picture, t, fade, calm) {
    const gl = this.gl, { p, u } = this.programs.tape; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uT, t); gl.uniform1f(u.uFade, fade); gl.uniform1f(u.uCalm, calm ? 1 : 0); gl.uniform1f(u.uAspect, this.canvas.width / this.canvas.height);
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Lays the crawl over the finished picture. text: { t: texture, w, h } in hundredths of the screen's height.
  crawl(text, scroll, fade) {
    const gl = this.gl, { p, u } = this.programs.crawl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, text.t); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uScroll, scroll); gl.uniform2f(u.uSize, text.w, text.h); gl.uniform1f(u.uAspect, this.canvas.width / this.canvas.height); gl.uniform1f(u.uH, this.canvas.height); gl.uniform1f(u.uFade, fade);
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
  }
  resize(w, h, msaa) {
    if (this.targets?.w === w && this.targets.h === h && this.targets.msaa === msaa) return;
    const gl = this.gl, fmt = this.hdr;
    if (this.targets) { for (const t of [this.targets.color, ...this.targets.bloom]) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.fb); } if (this.targets.msaa) gl.deleteFramebuffer(this.targets.fb); this.targets.rb.forEach(r => gl.deleteRenderbuffer(r)); }
    this.canvas.width = w; this.canvas.height = h;
    const T = this.targets = { w, h, msaa, color: this.colorTarget(w, h, fmt), bloom: [], rb: [] };
    for (let i = 2; i <= 6; i++) T.bloom.push(this.colorTarget(Math.max(2, w >> i), Math.max(2, h >> i), fmt));
    T.fb = msaa ? gl.createFramebuffer() : T.color.fb; gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
    for (const [a, f] of [[gl.COLOR_ATTACHMENT0, fmt], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) {
      if (!msaa && f === fmt) continue;
      const r = gl.createRenderbuffer(); T.rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      if (msaa) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r);
    }
  }
  /* scene: { cx, cy, viewH, ox, oy: camera; env: light colours; still: [meshes], far: [meshes], items: [{ mesh, bones, pal, rim, flash }],
     lights: { moving, fixed }, sprites: number[], glass: [spriteBuffer], atlas, sky, skyAt, time, fade, dim } */
  draw(s) {
    const gl = this.gl, T = this.targets, D = s.viewH * 1.55, W = s.viewH * T.w / T.h, H = s.viewH, near = Math.min(D * 0.35, Math.max(2, D - 90)), far = D + 3200, k = near / D;
    // Off-centre view: the play plane fills the screen exactly, and we still see the tops of ledges.
    const l = (-W / 2 - s.ox) * k, r = (W / 2 - s.ox) * k, b = (-H / 2 - s.oy) * k, t = (H / 2 - s.oy) * k, eye = [s.cx + s.ox, s.cy + s.oy, D];
    const vp = M4.mul([2 * near / (r - l), 0, 0, 0, 0, 2 * near / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0], M4.move(-eye[0], -eye[1], -eye[2]));
    const L = [-0.34, 0.56, 0.755], len = Math.hypot(...L), z = L.map(v => v / len), xl = Math.hypot(z[2], z[0]), x = [z[2] / xl, 0, -z[0] / xl], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const ex = W * 0.62 + 30, ey = H * 0.72 + 40, c = [s.cx, s.cy, -10], dot = v => v[0] * c[0] + v[1] * c[1] + v[2] * c[2];
    const tx = 2 * ex / SHADOW, ty = 2 * ey / SHADOW, sx = Math.round(dot(x) / tx) * tx, sy = Math.round(dot(y) / ty) * ty, R = 420;   // whole texels, so shadows don't crawl
    const svp = [x[0] / ex, y[0] / ey, -z[0] / R, 0, x[1] / ex, y[1] / ey, -z[1] / R, 0, x[2] / ex, y[2] / ey, -z[2] / R, 0, -sx / ex, -sy / ey, dot(z) / R, 1];
    const ID = M4.id(), items = s.items;
    const run = ({ u }, mesh, bones) => { gl.uniformMatrix4fv(u.uBones, false, bones); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0); };

    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
    const dp = this.programs.depth; gl.useProgram(dp.p); gl.uniformMatrix4fv(dp.u.uVP, false, svp); gl.uniform1f(dp.u.uFront, 0);
    for (const m of s.still) run(dp, m, ID);
    for (const i of items) run(dp, i.mesh, i.flat ??= i.bones.flat());

    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); gl.clear(gl.DEPTH_BUFFER_BIT);
    const mp = this.programs.mesh, u = mp.u, e = s.env; gl.useProgram(mp.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(u.uShadow, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.uNoise, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.atlas || this.noise); gl.uniform1i(u.uAtlas, 2); gl.activeTexture(gl.TEXTURE0);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uShadowVP, false, svp); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uSun, z);
    gl.uniform3fv(u.uSunCol, e.sun); gl.uniform3fv(u.uSky, e.sky); gl.uniform3fv(u.uGround, e.ground); gl.uniform3fv(u.uFog, e.fog); gl.uniform2f(u.uFogZ, D + e.fogZ[0], D + e.fogZ[1]); gl.uniform1f(u.uTime, s.time);
    const pick = (a, n) => a.map(o => [Math.hypot(o.x - s.cx, o.y - s.cy) - o.r, o]).sort((p, q) => p[0] - q[0]).slice(0, n).map(o => o[1]);
    const moving = pick(s.lights.moving, 8), lights = [...moving, ...pick(s.lights.fixed, MAX_LIGHTS - moving.length)];
    if (lights.length) { gl.uniform4fv(u.uLightPos, lights.flatMap(o => [o.x, o.y, o.z, o.r])); gl.uniform3fv(u.uLightCol, lights.flatMap(o => o.c)); }
    gl.uniform1i(u.uLights, lights.length);
    for (const i of items) { gl.uniform4fv(u.uPal, i.pal); gl.uniform1f(u.uRim, i.rim || 0); gl.uniform1f(u.uFlash, i.flash || 0); gl.uniform1f(u.uFront, i.front ?? 27); run(mp, i.mesh, i.flat); }
    gl.uniform1i(u.uLights, moving.length); gl.uniform1f(u.uRim, 0); gl.uniform1f(u.uFlash, 0); gl.uniform1f(u.uFront, 0);
    for (const m of s.still) run(mp, m, ID);
    gl.uniform1i(u.uLights, 0);
    for (const m of s.far) run(mp, m, ID);

    gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
    const cp = this.programs.copy; gl.useProgram(cp.p); gl.bindTexture(gl.TEXTURE_2D, s.sky); gl.uniform1i(cp.u.uTex, 0);
    gl.uniform4f(cp.u.uRect, s.skyAt[0], s.skyAt[1], 0.8, 0.8); gl.uniform1f(cp.u.uGain, 1); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const sp = this.programs.sprite; gl.useProgram(sp.p); gl.uniformMatrix4fv(sp.u.uVP, false, vp); gl.uniform1f(sp.u.uTime, s.time); gl.uniform1i(sp.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, s.atlas || s.sky);
    gl.uniform1f(sp.u.uFront, 0);
    for (const q of s.glass) { gl.bindVertexArray(q.vao); gl.drawArrays(gl.TRIANGLES, 0, q.n); }
    if (s.sprites.length) { gl.uniform1f(sp.u.uFront, 27); gl.bindVertexArray(this.dynamic.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamic.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.sprites), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, s.sprites.length / 10); }
    gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); gl.disable(gl.DEPTH_TEST);

    if (T.msaa) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.color.fb);
      gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    } else gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);

    gl.bindVertexArray(this.empty);
    const pass = (prog, from, to) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : T.w, to ? to.h : T.h); gl.bindTexture(gl.TEXTURE_2D, from.t); if (prog.u.uPx) gl.uniform2f(prog.u.uPx, 1 / from.w, 1 / from.h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const down = this.programs.down, up = this.programs.up, B = T.bloom; gl.useProgram(down.p); gl.uniform1i(down.u.uTex, 0);
    B.forEach((o, i) => { gl.uniform1f(down.u.uFirst, i ? 0 : 1); pass(down, i ? B[i - 1] : T.color, o); });
    gl.useProgram(up.p); gl.uniform1i(up.u.uTex, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = B.length - 1; i > 0; i--) pass(up, B[i], B[i - 1]);
    gl.disable(gl.BLEND);
    const fp = this.programs.final; gl.useProgram(fp.p); gl.uniform1i(fp.u.uTex, 0); gl.uniform1i(fp.u.uBloom, 1); gl.uniform1f(fp.u.uFade, 1 - s.fade); gl.uniform1f(fp.u.uDim, s.dim ?? 1); gl.uniform1f(fp.u.uSmooth, T.msaa ? 0 : 1); gl.uniform1f(fp.u.uFilm, s.film || 0); gl.uniform1f(fp.u.uClock, s.time % 600);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0].t); gl.activeTexture(gl.TEXTURE0); pass(fp, T.color, null);
  }
};
})();
