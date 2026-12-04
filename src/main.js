// GRID FIVE — an original club-racing demo.
// Fictional circuit, fictional cars and drivers. three.js r170.
import * as THREE from 'three';
import { Sky } from '../vendor/Sky.js';

/* ---------------------------------------------------------------- setup */
const $ = (id) => document.getElementById(id);
const IS_TOUCH = matchMedia('(hover:none) and (pointer:coarse)').matches;
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_TOUCH ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.58;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const FOG = new THREE.Color(0xc3c6c4);
scene.fog = new THREE.FogExp2(FOG, 0.00056);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 7000);
const mirrorCam = new THREE.PerspectiveCamera(42, 4.2, 0.3, 1500);

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(20261204);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------------------------------------------------------- sky + light */
const sky = new Sky();
sky.scale.setScalar(5000);
const su = sky.material.uniforms;
su.turbidity.value = 6.5; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.005; su.mieDirectionalG.value = 0.86;
const SUN = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 19), THREE.MathUtils.degToRad(222));
su.sunPosition.value.copy(SUN);
{
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); envScene.add(sky);
  // ground for the lower half of reflections: grass, with a band of asphalt grey near the horizon
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(4000, 48), new THREE.MeshBasicMaterial({ color: 0x3f5a2a }));
  gnd.rotation.x = -Math.PI / 2; gnd.position.y = -2; envScene.add(gnd);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2, 60, 48), new THREE.MeshBasicMaterial({ color: 0x3a3b3e }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -1.9; envScene.add(ring);
  scene.environment = pm.fromScene(envScene).texture;
  scene.add(sky);
}
const hemi = new THREE.HemisphereLight(0xc8d8ee, 0x4d4a2c, 0.5); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd29a, 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 600 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

/* ---------------------------------------------------------------- textures */
function canvasTex(w, h, draw, { rep = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAX_ANISO;
  return t;
}
function speckle(g, w, h, n, colors, rmin, rmax) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(R() * colors.length) | 0]; const r = rmin + R() * (rmax - rmin); g.fillRect(R() * w, R() * h, r, r); }
}
const asphaltTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#47484b'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 26000, ['#3b3c3f', '#535458', '#2f3033', '#5c5d60', '#44454a'], 1, 2.4);
  // faint rubbered line in the middle third and tyre streaks
  g.globalAlpha = 0.18; g.fillStyle = '#1d1e20'; g.fillRect(w * 0.36, 0, w * 0.28, h);
  g.globalAlpha = 0.08; for (let i = 0; i < 40; i++) { g.fillRect(w * (0.2 + R() * 0.6), 0, 2 + R() * 3, h); }
  g.globalAlpha = 1;
  g.fillStyle = '#e9e9e4'; g.fillRect(w * 0.018, 0, w * 0.022, h); g.fillRect(w * 0.96, 0, w * 0.022, h);
});
const asphaltBump = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#9a9a9a', '#606060', '#b0b0b0', '#505050'], 1, 2); }, { srgb: false });
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#587c36'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k++) { g.fillStyle = ['rgba(120,130,60,.12)', 'rgba(40,70,25,.14)', 'rgba(140,120,70,.08)'][k % 3]; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 60, 14 + R() * 40, R() * 3, 0, 7); g.fill(); }
  for (let k = 0; k < 26000; k++) { g.strokeStyle = ['#4f7330', '#678c3e', '#567a33', '#719444', '#4a6b2c', '#80975a'][(R() * 6) | 0]; g.lineWidth = 1; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - 2 - R() * 4); g.stroke(); }
}, { rep: [320, 320] });
const kerbTex = canvasTex(64, 256, (g, w, h) => {
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f1f1ee' : '#c4152b'; g.fillRect(0, i * h / 4, w, h / 4); }
  g.globalAlpha = .15; speckle(g, w, h, 900, ['#000', '#fff'], 1, 2); g.globalAlpha = 1;
});
const runoffTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8b8f92'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#7d8184', '#999da0', '#868a8c'], 1, 2.4); });
const wallTex = canvasTex(64, 512, (g, w, h) => {
  // x runs bottom→top of the wall, y runs along it
  g.fillStyle = '#e7e6e1'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f4fa8'; g.fillRect(w * 0.6, 0, w * 0.15, h);
  g.fillStyle = '#b9b8b3'; for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 2);
  g.globalAlpha = .12; speckle(g, w, h, 2500, ['#000', '#666'], 1, 2); g.globalAlpha = 1;
});
const crowdTex = canvasTex(1024, 64, (g, w, h) => {
  g.fillStyle = '#5c5f66'; g.fillRect(0, 0, w, h);
  const cs = ['#d33', '#36c', '#fd3', '#fff', '#2a2', '#f80', '#222', '#c3c', '#8cf', '#e9c39a', '#6b4a2f'];
  for (let i = 0; i < 2600; i++) { g.fillStyle = cs[(R() * cs.length) | 0]; const x = R() * w, y = 10 + R() * (h - 16); g.fillRect(x, y, 3, 5); g.fillStyle = '#e8c09a'; g.fillRect(x, y - 3, 3, 3); }
});
const checkerTex = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2'; g.fillRect(x * 8, y * 8, 8, 8); } });
const shadowTex = canvasTex(128, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.62);
  g.save(); g.scale(1, 2); const gg = g.createRadialGradient(w / 2, h / 4, 4, w / 2, h / 4, w / 2);
  gg.addColorStop(0, 'rgba(0,0,0,.72)'); gg.addColorStop(.6, 'rgba(0,0,0,.45)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gg; g.fillRect(0, 0, w, h); g.restore(); void gr;
});

/* ---------------------------------------------------------------- terrain height */
function H(x, z) {
  let h = 3.0 * Math.sin(x / 175 + 0.5) * Math.cos(z / 215) + 1.7 * Math.sin((x + z) / 265 + 1.3);
  const r = Math.hypot(x, z);
  if (r > 700) {
    const a = Math.atan2(z, x);
    const ridge = 1 + 0.35 * Math.sin(a * 5 + 1) + 0.2 * Math.sin(a * 13);
    h += Math.min((r - 700) ** 2 * 0.00065, 150) * ridge;
  }
  return h;
}

/* ---------------------------------------------------------------- track */
const SCALE = 1.35;
const CP = [[-150, 0], [0, 0], [150, 0], [255, 4], [325, -25], [352, -90], [330, -160], [280, -205], [205, -222], [148, -190], [100, -150], [40, -160], [0, -215], [-60, -262], [-140, -268], [-195, -228], [-185, -170], [-220, -125], [-290, -135], [-355, -125], [-395, -70], [-370, -25], [-290, -3]];
const curve = new THREE.CatmullRomCurve3(CP.map(([x, z]) => new THREE.Vector3(x * SCALE, 0, z * SCALE)), true, 'centripetal');
const N = 1400;
const LEN = curve.getLength(), DS = LEN / N;
const HW = 7;                 // half width of the road
const KERB = 1.4, RUN = 9, WALL = HW + 16;
const PX = new Float32Array(N), PZ = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N);
const NX = new Float32Array(N), NZ = new Float32Array(N), KAP = new Float32Array(N);
{
  const pts = curve.getSpacedPoints(N);
  for (let i = 0; i < N; i++) { PX[i] = pts[i].x; PZ[i] = pts[i].z; }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 1) % N, b = (i + 1) % N; let tx = PX[b] - PX[a], tz = PZ[b] - PZ[a]; const l = Math.hypot(tx, tz);
    TX[i] = tx / l; TZ[i] = tz / l; NX[i] = TZ[i]; NZ[i] = -TX[i]; // left normal
  }
  const raw = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = (i + N - 2) % N, b = (i + 2) % N;
    raw[i] = Math.atan2(TX[a] * TZ[b] - TZ[a] * TX[b], TX[a] * TX[b] + TZ[a] * TZ[b]) / (4 * DS);
  }
  for (let i = 0; i < N; i++) { let s = 0; for (let o = -6; o <= 6; o++) s += raw[(i + o + N) % N]; KAP[i] = -s / 13; }
}
// KAP > 0 means a left-hand bend (towards +normal)
const KERB_ON = new Uint8Array(N), RUN_L = new Uint8Array(N), RUN_R = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  let m = 0, sgn = 0; for (let o = -14; o <= 14; o++) { const k = KAP[(i + o + N) % N]; if (Math.abs(k) > m) { m = Math.abs(k); sgn = Math.sign(k); } }
  if (m > 1 / 150) { KERB_ON[i] = 1; if (sgn > 0) RUN_R[i] = 1; else RUN_L[i] = 1; }
}
// AI speed profile
const VPROF = new Float32Array(N);
{
  const a = 1.38 * 9.81; // lateral grip incl. downforce: v²κ = a(1 + v²/7500)
  for (let i = 0; i < N; i++) { const den = Math.abs(KAP[i]) - a / 7500 * 0.9; VPROF[i] = den > 0 ? Math.min(Math.sqrt(a / den), 95) : 95; }
  for (let pass = 0; pass < 3; pass++) for (let j = N - 1; j >= 0; j--) { const i = j, n = (j + 1) % N; VPROF[i] = Math.min(VPROF[i], Math.sqrt(VPROF[n] ** 2 + 2 * 10.5 * DS)); }
}

/* ---------------------------------------------------------------- wet track */
// Just after a shower. Standing water mirrors the world through a planar reflection,
// re-rendered every frame about the local plane of the road under the player; the rest
// of the tarmac is a damp sheen whose reflections smear into vertical streaks.
const WET = {
  rt: new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }),
  cam: new THREE.PerspectiveCamera(),
  scale: IS_TOUCH ? 0.35 : 0.5,
  ground: new Set(),
  u: { tRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, tPuddle: { value: null }, uTexel: { value: new THREE.Vector2() } },
};
WET.u.tRefl.value = WET.rt.texture;
WET.u.tPuddle.value = (() => {
  // tiling noise: R = standing water, G/B = fine ripples that distort the reflection
  const S = 256, hp = (a, b, p) => { a = ((a % p) + p) % p; b = ((b % p) + p) % p; const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const pn = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hp(xi, yi, p), hp(xi + 1, yi, p), u), lerp(hp(xi, yi + 1, p), hp(xi + 1, yi + 1, p), u), v); };
  return canvasTex(S, S, (g) => {
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let f = 0, a = 0.5, fr = 4; for (let o = 0; o < 4; o++) { f += a * pn(x / S * fr, y / S * fr, fr); a *= 0.5; fr *= 2; }
      const i = (y * S + x) * 4, w = clamp((f / 0.9375 - 0.665) / 0.05, 0, 1);
      img.data[i] = 255 * w * w * (3 - 2 * w); img.data[i + 1] = 255 * pn(x / S * 32, y / S * 32, 32); img.data[i + 2] = 255 * pn(x / S * 32 + 9.5, y / S * 32 + 3.5, 32); img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
})();
function wetify(mat, { road = false, damp = 0.6 } = {}) {
  if (road) mat.defines = { ...(mat.defines || {}), WET_ROAD: '' };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WET.u, { uDamp: { value: damp } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uReflMat; varying vec4 vReflUv; varying vec3 vWPos;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 wp = modelMatrix * vec4( transformed, 1.0 ); vWPos = wp.xyz; vReflUv = uReflMat * wp; }');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>
uniform sampler2D tRefl, tPuddle; uniform float uReflOn, uDamp; uniform vec2 uTexel; varying vec4 vReflUv; varying vec3 vWPos;
float wetPuddle() {
  float p = texture2D( tPuddle, vWPos.xz / 46.0 ).r;
  #if defined( WET_ROAD ) && defined( USE_MAP )
  float e = abs( vMapUv.x - 0.5 ) * 2.0;   // water gathers at the edges of the cambered road
  p = max( p, smoothstep( 0.82, 0.95, e ) * smoothstep( 0.3, 0.55, texture2D( tPuddle, vWPos.xz / 11.0 ).r + 0.3 * texture2D( tPuddle, vWPos.xz / 5.0 ).g ) );
  #endif
  return p;
}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat wP = wetPuddle();\ndiffuseColor.rgb *= mix( 1.0 - 0.5 * uDamp, 0.3, wP );')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor * mix( 1.0, 0.45, uDamp ), 0.03, wP );')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( mix( normal, nonPerturbedNormal, wP ) );')
      .replace('#include <opaque_fragment>', `if ( uReflOn > 0.5 ) {
  vec2 dn = texture2D( tPuddle, vWPos.xz / 2.7 ).gb - 0.5;
  vec2 ruv = vReflUv.xy / vReflUv.w + dn * mix( 0.02, 0.004, wP );
  float spread = mix( 13.0, 1.2, wP );
  vec3 rc = vec3( 0.0 );
  for ( int k = -3; k <= 3; k ++ ) rc += texture2D( tRefl, clamp( ruv + vec2( 0.12, 1.0 ) * float( k ) * spread * uTexel, 0.002, 0.998 ) ).rgb;
  rc /= 7.0;
  float nv = clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
  float fr = 0.02 + 0.98 * pow( 1.0 - nv, 5.0 );
  outgoingLight = mix( outgoingLight, rc, clamp( fr * mix( uDamp * 0.42, 1.15, wP ), 0.0, 1.0 ) );
}
#include <opaque_fragment>`);
  };
  WET.ground.add(mat);
  return mat;
}
function sizeWet() {
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  const w = Math.max(16, Math.round(v.x * WET.scale)), h = Math.max(16, Math.round(v.y * WET.scale));
  WET.rt.setSize(w, h); WET.u.uTexel.value.set(1 / w, 1 / h);
}
sizeWet();
const _wn = new THREE.Vector3(), _wp = new THREE.Vector3(), _wc = new THREE.Vector3(), _wv = new THREE.Vector3(), _wl = new THREE.Vector3(), _wt = new THREE.Vector3();
const _wr = new THREE.Matrix4(), _wpl = new THREE.Plane(), _wcp = new THREE.Vector4(), _wq = new THREE.Vector4();
// mirror camera about the road plane under (x, z); oblique near plane clips everything below it
function renderWet(x, z) {
  const d = 14, hx = H(x + d, z) - H(x - d, z), hz = H(x, z + d) - H(x, z - d);
  _wn.set(-hx / (2 * d), 1, -hz / (2 * d)).normalize();
  _wp.set(x, H(x, z) + 0.06, z);
  _wc.setFromMatrixPosition(camera.matrixWorld);
  _wv.subVectors(_wp, _wc);
  if (_wv.dot(_wn) > 0) { WET.u.uReflOn.value = 0; return; }
  _wv.reflect(_wn).negate().add(_wp);
  _wr.extractRotation(camera.matrixWorld);
  _wl.set(0, 0, -1).applyMatrix4(_wr).add(_wc);
  _wt.subVectors(_wp, _wl).reflect(_wn).negate().add(_wp);
  const vc = WET.cam;
  vc.position.copy(_wv); vc.up.set(0, 1, 0).applyMatrix4(_wr).reflect(_wn); vc.lookAt(_wt);
  vc.far = camera.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
  WET.u.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  _wpl.setFromNormalAndCoplanarPoint(_wn, _wp.addScaledVector(_wn, 0.04)).applyMatrix4(vc.matrixWorldInverse);
  _wcp.set(_wpl.normal.x, _wpl.normal.y, _wpl.normal.z, _wpl.constant);
  const e = vc.projectionMatrix.elements;
  _wq.set((Math.sign(_wcp.x) + e[8]) / e[0], (Math.sign(_wcp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  _wcp.multiplyScalar(2 / _wcp.dot(_wq));
  e[2] = _wcp.x; e[6] = _wcp.y; e[10] = _wcp.z + 1 - 0.003; e[14] = _wcp.w;
  WET.u.uReflOn.value = 0;
  renderer.setRenderTarget(WET.rt); renderer.clear(); renderer.render(scene, vc); renderer.setRenderTarget(null);
  WET.u.uReflOn.value = 1;
}
camera.layers.enable(1); camera.layers.enable(2);
mirrorCam.layers.enable(1); mirrorCam.layers.enable(2);

/* ---------------------------------------------------------------- world geometry */
const STD = (o) => new THREE.MeshStandardMaterial(o);
function ribbon(offA, offB, lift, mat, filter, vScale, { across = 4, vertical = false, h0 = 0, h1 = 0 } = {}) {
  const pos = [], uv = [], idx = [];
  const cols = across + 1;
  for (let i = 0; i <= N; i++) {
    const s = i % N;
    for (let j = 0; j < cols; j++) {
      const t = j / across, off = lerp(offA, offB, t);
      const x = PX[s] + NX[s] * off, z = PZ[s] + NZ[s] * off;
      const y = vertical ? H(x, z) + lerp(h0, h1, t) : H(x, z) + (typeof lift === 'function' ? lift(t) : lift);
      pos.push(x, y, z); uv.push(t, i * DS / vScale);
    }
  }
  for (let i = 0; i < N; i++) {
    if (filter && !(filter(i) && filter((i + 1) % N))) continue;
    for (let j = 0; j < across; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
// road
ribbon(-HW, HW, 0.06, wetify(STD({ map: asphaltTex, bumpMap: asphaltBump, bumpScale: 0.6, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { road: true, damp: 0.75 }), null, 14, { across: 6 });
asphaltBump.repeat.set(3, 1);
// kerbs (both sides in bends)
const kerbMat = wetify(STD({ map: kerbTex, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { damp: 0.8 });
ribbon(HW, HW + KERB, (t) => 0.1 - t * 0.05, kerbMat, (i) => KERB_ON[i], 4, { across: 2 });
ribbon(-HW - KERB, -HW, (t) => 0.05 + t * 0.05, kerbMat, (i) => KERB_ON[i], 4, { across: 2 });
// tarmac run-off on the outside of bends
const runMat = wetify(STD({ map: runoffTex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { damp: 0.65 });
ribbon(HW + KERB, HW + RUN, 0.04, runMat, (i) => RUN_L[i], 10, { across: 3 });
ribbon(-HW - RUN, -HW - KERB, 0.04, runMat, (i) => RUN_R[i], 10, { across: 3 });
// barriers
const wallMat = STD({ map: wallTex, roughness: 0.8, side: THREE.DoubleSide });
const innerOK = (sign) => (i) => !(Math.sign(KAP[i]) === sign && 1 / Math.abs(KAP[i]) < WALL + 6);
ribbon(WALL, WALL, 0, wallMat, innerOK(1), 16, { across: 1, vertical: true, h0: -0.6, h1: 1.15 }).castShadow = true;
ribbon(-WALL, -WALL, 0, wallMat, innerOK(-1), 16, { across: 1, vertical: true, h0: -0.6, h1: 1.15 }).castShadow = true;

// terrain
{
  const S = 3200, SEG = 260;
  const g = new THREE.PlaneGeometry(S, S, SEG, SEG); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [];
  const cA = new THREE.Color(0x5f8a3a), cB = new THREE.Color(0x7a8f47), cC = new THREE.Color(0x6e7a52), cForest = new THREE.Color(0x2c4424), cRock = new THREE.Color(0x857d70), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = H(x, z) - 0.05; p.setY(i, y);
    const n = 0.5 + 0.5 * Math.sin(x / 37 + Math.sin(z / 53) * 2) * Math.cos(z / 41);
    tmp.copy(cA).lerp(cB, n * 0.6);
    const r = Math.hypot(x, z); if (r > 760) tmp.lerp(cC, clamp((r - 760) / 300, 0, 0.8));
    if (r > 640) {
      const pn = Math.sin(x / 61 + Math.cos(z / 47) * 2) * Math.cos(z / 53 + x / 97) + 0.3 * Math.sin((x + z) / 19);
      if (pn > 0.15) tmp.lerp(cForest, clamp((pn - 0.15) * 3, 0, 0.85));
      if (y > 90) tmp.lerp(cRock, clamp((y - 90) / 60, 0, 0.6));
    }
    const stripe = (Math.floor((x + z * 0.3) / 9) % 2) ? 1.05 : 0.95; if (r < 650) tmp.multiplyScalar(stripe);
    col.push(tmp.r, tmp.g, tmp.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, STD({ map: grassTex, vertexColors: true, roughness: 0.97 }));
  m.receiveShadow = true; scene.add(m);
}
// distance to track (coarse) for placing scenery
function trackDist(x, z) { let m = 1e9; for (let i = 0; i < N; i += 6) { const d = (x - PX[i]) ** 2 + (z - PZ[i]) ** 2; if (d < m) m = d; } return Math.sqrt(m); }

// start / finish line + grid slots
function decal(i, lat, w, d, mat, y = 0.075) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2;
  const x = PX[i] + NX[i] * lat, z = PZ[i] + NZ[i] * lat; m.position.set(x, H(x, z) + y, z);
  m.rotation.z = Math.atan2(TX[i], TZ[i]); m.receiveShadow = true; scene.add(m); return m;
}
decal(0, 0, 2 * HW, 1.6, wetify(STD({ map: checkerTex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4 }), { damp: 0.7 }));
const lineMat = wetify(STD({ color: 0xeeeeea, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4 }), { damp: 0.7 });
const gridSlot = (k) => { const row = k >> 1, side = k & 1; return { back: 10 + row * 9 + side * 4.5, lat: side ? -3.2 : 3.2 }; };
for (let k = 0; k < 12; k++) { const s = gridSlot(k); const i = (N - Math.round((s.back - 2.6) / DS)) % N; decal(i, s.lat, 2.6, 0.25, lineMat); }

// start gantry with lights
const startLamps = [];
{
  const i = 3, x = PX[i], z = PZ[i], y = H(x, z), hd = Math.atan2(TX[i], TZ[i]);
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = hd;
  const metal = STD({ color: 0x2b2f36, roughness: 0.45, metalness: 0.7 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8, 0.5), metal); p.position.set(s * (HW + 2.2), 4, 0); p.castShadow = true; g.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * HW + 5, 1.1, 0.6), metal); beam.position.y = 7.6; beam.castShadow = true; g.add(beam);
  const box = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 0.5), STD({ color: 0x0c0d10, roughness: 0.5 })); box.position.set(0, 6.4, -0.1); g.add(box);
  for (let k = 0; k < 5; k++) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), new THREE.MeshStandardMaterial({ color: 0x220303, emissive: 0x000000, emissiveIntensity: 4 }));
    l.position.set(-2 + k, 6.4, -0.36); l.rotation.y = Math.PI; g.add(l); startLamps.push(l);
  }
  scene.add(g);
}

// grandstand (outside of the main straight) + pit building (inside)
{
  const gs = new THREE.Group();
  const conc = STD({ color: 0xbfbcb4, roughness: 0.9 });
  const crowd = STD({ map: crowdTex, roughness: 0.95 }); crowdTex.repeat.set(6, 1);
  const x0 = -330, x1 = 30, L = x1 - x0, zb = WALL + 7;
  const base = H((x0 + x1) / 2, zb) - 1.5;
  for (let s = 0; s < 9; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(L, 1.0, 2.1), [conc, conc, s ? crowd : conc, conc, conc, s ? crowd : conc]);
    step.position.set((x0 + x1) / 2, base + 1.2 + s * 1.0, zb + s * 2.1); step.castShadow = step.receiveShadow = true; gs.add(step);
    const fill = new THREE.Mesh(new THREE.BoxGeometry(L, s * 1.0 + 1.2, 2.1), conc); fill.position.set((x0 + x1) / 2, base + (s * 1.0 + 1.2) / 2 - 0.2, zb + s * 2.1); gs.add(fill);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(L + 6, 0.5, 24), STD({ color: 0xdedede, roughness: 0.5, metalness: 0.4 }));
  roof.position.set((x0 + x1) / 2, base + 19, zb + 9); roof.rotation.x = -0.06; roof.castShadow = true; gs.add(roof);
  for (let x = x0; x <= x1; x += 30) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 19, 0.6), conc); c.position.set(x, base + 9.5, zb + 19.5); gs.add(c); }
  scene.add(gs);

  const pit = new THREE.Group();
  const facade = canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#e9ecef'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b3c4d'; g.fillRect(0, h * 0.16, w, h * 0.3);
    for (let x = 0; x < w; x += 64) { g.fillStyle = '#bfc5cb'; g.fillRect(x, h * 0.16, 3, h * 0.3); g.fillStyle = '#d8dde2'; g.fillRect(x + 6, h * 0.58, 52, h * 0.42); g.fillStyle = '#9aa3ad'; for (let y = h * 0.6; y < h; y += 6) g.fillRect(x + 6, y, 52, 1); }
  });
  facade.repeat.set(5, 1);
  const pm = STD({ map: facade, roughness: 0.6, metalness: 0.1 }), white = STD({ color: 0xe6e8ea, roughness: 0.7 });
  const pb = new THREE.Mesh(new THREE.BoxGeometry(320, 9, 14), [white, white, white, white, pm, white]);
  pb.position.set(-140, H(-140, -40) + 4, -40); pb.castShadow = pb.receiveShadow = true; pit.add(pb);
  scene.add(pit);

  // tower
  const tw = new THREE.Group(); const red = STD({ color: 0xc8202a, roughness: 0.6 }), wh = STD({ color: 0xeeeeee, roughness: 0.6 });
  for (let s = 0; s < 10; s++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.9 - s * 0.05, 0.95 - s * 0.05, 6, 6, 1, true), s % 2 ? wh : red); seg.position.y = 3 + s * 6; tw.add(seg); }
  tw.position.set(-100, H(-100, -95), -95); scene.add(tw);

  // billboards (fictional brands)
  const brands = [['VOLTA OIL', '#0e3a8a', '#ffd400'], ['NORTHPEAK', '#111', '#fff'], ['RIVERBEND', '#0b6b3a', '#fff'], ['KAIRO TYRES', '#c8102e', '#fff'], ['LUMEN', '#ff6a1a', '#111'], ['ASTERA BANK', '#20242c', '#7fd3ff']];
  brands.forEach(([t, bg, fg], k) => {
    const tex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = '800 78px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 4); });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), STD({ map: tex, roughness: 0.5 }));
    const x = 70 + k * 42; b.position.set(x, H(x, WALL + 1) + 2.6, WALL + 1.2); b.rotation.y = Math.PI; scene.add(b);
  });
}

// ---- vegetation: trees built from instanced leaf cards, grass tufts by the track
function leafTex(pine) {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const greens = pine ? ['#1f3a24', '#29482b', '#33552f', '#1a3020', '#3d6235'] : ['#3c6a2a', '#4d7d33', '#5d8f3b', '#2f5622', '#6c9a44', '#456f2c'];
    for (let k = 0; k < (pine ? 900 : 1400); k++) {
      const a = R() * Math.PI * 2, rr = Math.pow(R(), 0.7) * 0.47 * w, x = w / 2 + Math.cos(a) * rr, y = h / 2 + Math.sin(a) * rr;
      g.fillStyle = greens[(R() * greens.length) | 0];
      g.save(); g.translate(x, y); g.rotate(R() * Math.PI);
      if (pine) { g.fillRect(-1, -13, 2, 26); for (let t = -10; t <= 10; t += 4) g.fillRect(-6, t, 12, 1.4); }
      else { g.beginPath(); g.ellipse(0, 0, 6 + R() * 5, 3 + R() * 2.5, 0, 0, 7); g.fill(); }
      g.restore();
    }
    // light from above on each card
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,200,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
function canopyGeo(n, shape, seed, card) {
  const r = rng(seed), pos = [], nor = [], uv = [], idx = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), ax = new THREE.Vector3(), ay = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    let cx, cy, cz;
    for (;;) {
      cx = r() * 2 - 1; cy = r() * 2 - 1; cz = r() * 2 - 1;
      if (shape === 'cone') { if (Math.hypot(cx, cz) < (1 - (cy + 1) / 2) * 0.95) break; }
      else if (cx * cx + cy * cy + cz * cz < 1) break;
    }
    if (shape !== 'cone') { const l = Math.hypot(cx, cy, cz) || 1, f = 0.45 + 0.55 * Math.sqrt(r()); cx = cx / l * f; cy = cy / l * f; cz = cz / l * f; }
    e.set(r() * 6.28, r() * 6.28, r() * 6.28); q.setFromEuler(e);
    ax.set(1, 0, 0).applyQuaternion(q).multiplyScalar(card); ay.set(0, 1, 0).applyQuaternion(q).multiplyScalar(card);
    const nv = shape === 'cone' ? new THREE.Vector3(cx, 0.55, cz).normalize() : new THREE.Vector3(cx, cy + 0.35, cz).normalize();
    const b = pos.length / 3;
    for (const [sx, sy, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      pos.push(cx + ax.x * sx + ay.x * sy, cy + ax.y * sx + ay.y * sy, cz + ax.z * sx + ay.z * sy);
      nor.push(nv.x, nv.y, nv.z); uv.push(u, v);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
{
  const leafMat = (pine) => new THREE.MeshStandardMaterial({ map: leafTex(pine), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, alphaToCoverage: true });
  const SPECIES = [
    { geo: canopyGeo(95, 'round', 11, 0.6), mat: leafMat(false), rad: [3, 5], half: [2.6, 3.8], trunk: [2.2, 3.4], w: 0.5 },
    { geo: canopyGeo(80, 'round', 12, 0.5), mat: leafMat(false), rad: [1.4, 2.1], half: [4.5, 6.5], trunk: [1.2, 2], w: 0.2 },
    { geo: canopyGeo(110, 'cone', 13, 0.5), mat: leafMat(true), rad: [2.2, 3.2], half: [6, 8.5], trunk: [1.5, 2.5], w: 0.3 },
  ];
  const NEAR = IS_TOUCH ? 900 : 2000, FAR = IS_TOUCH ? 500 : 1400;
  const trunkG = new THREE.CylinderGeometry(0.11, 0.2, 1, 7); trunkG.translate(0, 0.5, 0);
  const bark = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#4b3d31'; g.fillRect(0, 0, w, h); for (let k = 0; k < 160; k++) { g.fillStyle = R() < 0.5 ? '#3a2f26' : '#5d5043'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 6 + R() * 20); } });
  const trk = new THREE.InstancedMesh(trunkG, STD({ map: bark, roughness: 1 }), NEAR + FAR);
  const cans = SPECIES.map((sp) => { const m = new THREE.InstancedMesh(sp.geo, sp.mat, NEAR + FAR); m.count = 0; return m; });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let nt = 0, tries = 0;
  const plant = (x, z, big) => {
    const y = H(x, z), roll = R(), k = roll < SPECIES[0].w ? 0 : roll < SPECIES[0].w + SPECIES[1].w ? 1 : 2, sp = SPECIES[k];
    const sc = big ? 1.15 : 1, rad = lerp(...sp.rad, R()) * sc, half = lerp(...sp.half, R()) * sc, th = lerp(...sp.trunk, R());
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28);
    s.set(rad, half, rad); p.set(x, y + th + half * 0.9, z); m.compose(p, q, s);
    const cm = cans[k]; cm.setMatrixAt(cm.count, m);
    c.setRGB(0.78 + R() * 0.35, 0.82 + R() * 0.3, 0.7 + R() * 0.3); cm.setColorAt(cm.count, c); cm.count++;
    s.set(1 + rad * 0.08, th + half * 0.8, 1 + rad * 0.08); p.set(x, y - 0.2, z); m.compose(p, q, s); trk.setMatrixAt(nt++, m);
  };
  let placed = 0;
  while (placed < NEAR && tries++ < 60000) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 700, x = Math.cos(a) * r + 10, z = Math.sin(a) * r - 120;
    if (Math.abs(z) < 70 && x > -360 && x < 60) continue;
    if (trackDist(x, z) < WALL + 12) continue;
    // woods and copses rather than an even scatter
    if (Math.sin(x / 41) * Math.cos(z / 37) + 0.4 * Math.sin((x - z) / 23) + R() * 0.8 < 0.15) continue;
    plant(x, z, false); placed++;
  }
  placed = 0; tries = 0;
  while (placed < FAR && tries++ < 20000) {   // forest on the surrounding hills
    const a = R() * Math.PI * 2, r = 700 + R() * 650, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.sin(a * 7) + R() * 0.9 < -0.2) continue;
    plant(x, z, true); placed++;
  }
  trk.count = nt;
  for (const cm of cans) { cm.castShadow = true; cm.receiveShadow = true; cm.instanceColor.needsUpdate = true; scene.add(cm); }
  trk.castShadow = true; scene.add(trk);

  // grass tufts on the verges
  const tuftTex = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let k = 0; k < 70; k++) {
      const x = 10 + R() * (w - 20), top = h * (0.15 + R() * 0.55), lean = (R() - 0.5) * 30;
      g.strokeStyle = ['#567d33', '#6a8f3c', '#4a6e2b', '#7d9d4a', '#8a9a55'][(R() * 5) | 0]; g.lineWidth = 1.5 + R() * 1.5;
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + lean * 0.3, (h + top) / 2, x + lean, top); g.stroke();
    }
  });
  const tg = new THREE.BufferGeometry();
  { const pos = [], uv = [], nor = [], idx = [];
    for (const a of [0, Math.PI / 2, Math.PI / 4 * 3]) {
      const cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5, b = pos.length / 3;
      pos.push(-cx, 0, -cz, cx, 0, cz, cx, 0.5, cz, -cx, 0.5, -cz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tg.setIndex(idx); }
  const TUFTS = IS_TOUCH ? 5000 : 16000;
  const tufts = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ map: tuftTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, alphaToCoverage: true }), TUFTS);
  for (let k = 0; k < TUFTS; k++) {
    const i = (R() * N) | 0, sd = R() < 0.5 ? 1 : -1;
    const inner = HW + (KERB_ON[i] ? KERB : 0) + ((sd > 0 ? RUN_L[i] : RUN_R[i]) ? RUN : 0) + 0.6;
    const lat = sd * (inner + (R() ** 1.6) * 38), x = PX[i] + NX[i] * lat + (R() - 0.5) * DS, z = PZ[i] + NZ[i] * lat + (R() - 0.5) * DS;
    const sc = 0.45 + R() * 0.65;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); s.set(sc * 1.4, sc, sc * 1.4); p.set(x, H(x, z) - 0.04, z); m.compose(p, q, s); tufts.setMatrixAt(k, m);
    c.setRGB(0.75 + R() * 0.3, 0.8 + R() * 0.25, 0.65 + R() * 0.25); tufts.setColorAt(k, c);
  }
  tufts.receiveShadow = true; scene.add(tufts);
}

// ---- rubbered-in racing line with darker braking zones
{
  const off = new Float32Array(N), sm = new Float32Array(N);
  for (let i = 0; i < N; i++) { let k = 0; for (let o = 10; o < 60; o += 5) k += KAP[(i + o) % N]; off[i] = clamp(k / 10 * 420, -4.3, 4.3); }
  for (let i = 0; i < N; i++) { let a = 0; for (let o = -25; o <= 25; o++) a += off[(i + o + N) % N]; sm[i] = a / 51; }
  const pos = [], col = [], idx = [], prof = [0, 0.75, 1, 0.75, 0];
  for (let i = 0; i <= N; i++) {
    const s = i % N, brake = clamp((VPROF[s] - VPROF[(s + 25) % N]) / 10, 0, 1), a = 0.42 + 0.25 * brake;
    for (let j = 0; j < 5; j++) {
      const lat = sm[s] + (j - 2) * 0.75, x = PX[s] + NX[s] * lat, z = PZ[s] + NZ[s] * lat;
      pos.push(x, H(x, z) + 0.065, z); col.push(1, 1, 1, prof[j] * a * (0.8 + 0.4 * Math.sin(i * 0.37) * Math.sin(i * 0.11)));
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, ground(new THREE.MeshStandardMaterial({ color: 0x3f4043, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })));
  mesh.receiveShadow = true; scene.add(mesh);
}

// ---- catch fencing on the barriers, posts, and tyre walls in the run-off zones
{
  const fenceTex = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#b8bcc2'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  }, { rep: [12, 1] });
  const fenceMat = new THREE.MeshStandardMaterial({ map: fenceTex, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.45, alphaToCoverage: true });
  ribbon(WALL, WALL, 0, fenceMat, innerOK(1), 0.25, { across: 1, vertical: true, h0: 1.15, h1: 4.1 });
  ribbon(-WALL, -WALL, 0, fenceMat, innerOK(-1), 0.25, { across: 1, vertical: true, h0: 1.15, h1: 4.1 });
  const postG = new THREE.BoxGeometry(0.08, 3.4, 0.08), posts = new THREE.InstancedMesh(postG, STD({ color: 0x8d939a, metalness: 0.8, roughness: 0.4 }), Math.ceil(N / 3) * 2);
  const m = new THREE.Matrix4(); let n = 0;
  for (const sd of [1, -1]) for (let i = 0; i < N; i += 3) {
    if (!innerOK(sd)(i)) continue;
    const x = PX[i] + NX[i] * sd * (WALL + 0.08), z = PZ[i] + NZ[i] * sd * (WALL + 0.08);
    m.makeTranslation(x, H(x, z) + 2.4, z); posts.setMatrixAt(n++, m);
  }
  posts.count = n; posts.castShadow = true; scene.add(posts);

  const tyreTex = canvasTex(64, 128, (g, w, h) => {
    for (let k = 0; k < 3; k++) { g.fillStyle = '#7a7a7a'; g.fillRect(0, k * h / 3, w, h / 3); g.fillStyle = '#2a2a2a'; g.fillRect(0, k * h / 3, w, 6); g.fillRect(0, (k + 1) * h / 3 - 6, w, 6); g.fillStyle = '#5c5c5c'; for (let x = 0; x < w; x += 8) g.fillRect(x, k * h / 3 + 12, 3, h / 3 - 24); }
  }, { rep: [6, 1] });
  const stackG = new THREE.CylinderGeometry(0.33, 0.33, 0.78, 14);
  const stacks = new THREE.InstancedMesh(stackG, STD({ map: tyreTex, roughness: 0.92 }), N * 6);
  const c = new THREE.Color(); n = 0;
  for (const sd of [1, -1]) for (let i = 0; i < N; i++) {
    if (!(sd > 0 ? RUN_L[i] : RUN_R[i]) || !innerOK(sd)(i)) continue;
    for (let f = 0; f < 3; f++) {
      const j = (i + 1) % N, t = f / 3, lat = sd * (WALL - 0.36);
      const x = lerp(PX[i] + NX[i] * lat, PX[j] + NX[j] * lat, t), z = lerp(PZ[i] + NZ[i] * lat, PZ[j] + NZ[j] * lat, t);
      m.makeTranslation(x, H(x, z) + 0.39, z); stacks.setMatrixAt(n, m);
      const band = (Math.floor((i * 3 + f) / 6) % 4 === 0);
      c.setRGB(band ? 1 : 0.28, band ? 1 : 0.28, band ? 1 : 0.29); stacks.setColorAt(n, c); n++;
    }
  }
  stacks.count = n; stacks.castShadow = true; stacks.receiveShadow = true; scene.add(stacks);
}

// ---- smooth value noise for scenery placement and wear
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
const fbm = (x, y, o = 4) => { let f = 0, a = 0.5; for (let k = 0; k < o; k++) { f += a * vn(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return f / (1 - 0.5 ** o); };
// ribbon with per-vertex RGBA: fn(s, j) → [lat, lift, r, g, b, a]
function vcRibbon(cols, fn, mat) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) { const s = i % N; for (let j = 0; j < cols; j++) { const [lat, lift, r, g, b, a] = fn(s, j); const x = PX[s] + NX[s] * lat, z = PZ[s] + NZ[s] * lat; pos.push(x, H(x, z) + lift, z); col.push(r, g, b, a); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j; idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
const overlayMat = (f, rough = 0.9) => ground(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f }));
function ground(m) { WET.ground.add(m); return m; }

// ---- asphalt ageing: blotchy weathering, resurfaced patches and crack sealing
vcRibbon(9, (s, j) => {
  const lat = -HW + j * (2 * HW / 8), u = s * DS;
  const n = fbm(u / 38, lat / 9 + 7.3), d = fbm(u / 17 + 40, lat / 5);
  const light = n > 0.56, a = light ? clamp((n - 0.56) * 2.2, 0, 0.32) : clamp((0.44 - d) * 1.6, 0, 0.22);
  return light ? [lat, 0.062, 0.52, 0.52, 0.5, a] : [lat, 0.062, 0.1, 0.1, 0.11, a];
}, overlayMat(-4));
{
  const fresh = wetify(STD({ color: 0x3a3b3e, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), { damp: 0.75 });
  const old = wetify(STD({ color: 0x555658, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), { damp: 0.75 });
  const seal = wetify(STD({ color: 0x141517, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }), { damp: 0.75 });
  for (let k = 0; k < 46; k++) {
    const i = 30 + ((R() * (N - 60)) | 0), w = 1.2 + R() * 3.2, d = 1.8 + R() * 6, lat = (R() * 2 - 1) * (HW - w / 2 - 0.3);
    decal(i, lat, w, d, R() < 0.7 ? fresh : old, 0.066);
  }
  for (let k = 0; k < 70; k++) {
    const i = 30 + ((R() * (N - 60)) | 0), lat = (R() * 2 - 1) * (HW - 0.8);
    decal(i, lat, 0.07 + R() * 0.05, 3 + R() * 11, seal, 0.068).rotation.z += (R() - 0.5) * 0.2;
  }
}
// worn dirt and dry grass where cars run wide past the edge of the tarmac
for (const sd of [1, -1]) {
  const prof = [0.85, 0.75, 0.45, 0.18, 0];
  vcRibbon(5, (s, j) => {
    const inner = HW + (KERB_ON[s] ? KERB : 0) + ((sd > 0 ? RUN_L[s] : RUN_R[s]) ? RUN : 0) - 0.15;
    const reach = 1.4 + 2.6 * fbm(s * DS / 30 + (sd > 0 ? 0 : 50), 3.1);
    const n = 0.35 + 0.65 * fbm(s * DS / 9, j * 0.7 + (sd > 0 ? 9 : 21));
    const dry = fbm(s * DS / 60 + 11, 1.7) > 0.5;
    return [sd * (inner + j / 4 * reach), 0.012, dry ? 0.42 : 0.33, dry ? 0.36 : 0.27, dry ? 0.24 : 0.18, prof[j] * n * (1 + 0.6 * Math.abs(KAP[s]) * 150)];
  }, overlayMat(-1, 1));
}

// ---- trackside furniture: braking boards, marshal posts, a footbridge
const nearStands = (x, z) => Math.abs(z) < 70 && x > -360 && x < 60;
{
  // 150 / 100 / 50 boards before every heavy braking zone, on the outside of the approach
  const boardTex = [150, 100, 50].map((v) => canvasTex(128, 96, (g, w, h) => {
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#111'; g.font = '800 62px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, w / 2, h / 2 + 3);
  }));
  const pole = STD({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < N; i++) {
    const v = VPROF[i]; let isMin = v < 62;
    for (let o = -45; o <= 45 && isMin; o++) if (VPROF[(i + o + N) % N] < v) isMin = false;
    if (!isMin) continue;
    let b = i; for (let k = 0; k < 200; k++) { const p = (b - 1 + N) % N; if (VPROF[p] < VPROF[b] + 0.05) break; b = p; }
    let t = i; for (let k = 0; k < 120; k++) { const p = (t - 1 + N) % N; if (VPROF[p] > v + 6) break; t = p; }
    const sd = KAP[i] > 0 ? -1 : 1;
    [150, 100, 50].forEach((dist, k) => {
      const j = (t - Math.round(dist / DS) + N) % N;
      if (!innerOK(sd)(j)) return;
      const lat = sd * (WALL + 1.3), x = PX[j] + NX[j] * lat, z = PZ[j] + NZ[j] * lat, y = H(x, z);
      if (nearStands(x, z)) return;
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(TX[j], TZ[j]) + Math.PI;
      const bd = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), STD({ map: boardTex[k], roughness: 0.6 })); bd.position.y = 2.6; g.add(bd);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), STD({ color: 0x55595e, roughness: 0.7 })); back.position.set(0, 2.6, -0.02); back.rotation.y = Math.PI; g.add(back);
      for (const px of [-0.9, 0.9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.5, 0.1), pole); p.position.set(px, 1.75, -0.06); p.castShadow = true; g.add(p); }
      bd.castShadow = true; scene.add(g); void b;
    });
  }

  // marshal posts: small white cabins with an orange band, every ~260 m, alternating sides
  const white = STD({ color: 0xeef0f0, roughness: 0.7 }), orange = STD({ color: 0xe8661c, roughness: 0.6 }), dark = STD({ color: 0x1b2026, roughness: 0.15, metalness: 0.3 }), roofM = STD({ color: 0x5e646b, roughness: 0.6, metalness: 0.4 });
  const hut = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 2.2), white); body.position.y = 1.15; hut.add(body);
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.35, 2.24), orange); band.position.y = 2.05; hut.add(band);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 2.8), roofM); roof.position.y = 2.42; hut.add(roof);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.75), dark); win.position.set(0, 1.45, 1.111); hut.add(win);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.12), STD({ color: 0x111111, emissive: 0x2a2a10, roughness: 0.4 })); light.position.set(0.7, 2.95, 0.9); hut.add(light);
  const lp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), roofM); lp.position.set(0.7, 2.6, 0.9); hut.add(lp);
  hut.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  let side = 1;
  for (let i = 40; i < N - 20; i += Math.round(260 / DS)) {
    side = -side; let sd = side; if (!innerOK(sd)(i)) sd = -sd; if (!innerOK(sd)(i)) continue;
    const lat = sd * (WALL + 3.2), x = PX[i] + NX[i] * lat, z = PZ[i] + NZ[i] * lat;
    if (nearStands(x, z)) continue;
    const h = hut.clone(); h.position.set(x, H(x, z) - 0.05, z); h.rotation.y = Math.atan2(sd * NX[i], sd * NZ[i]) + Math.PI; scene.add(h);
  }

  // footbridge with sponsor banners over the straightest stretch away from the start
  let best = 0, bi = 0;
  for (let i = 160; i < N - 160; i++) { let k = 0; for (let o = -30; o <= 30; o += 3) k += Math.abs(KAP[(i + o) % N]); if (!best || k < best) { best = k; bi = i; } }
  const x = PX[bi], z = PZ[bi], y = H(x, z), span = 2 * (WALL + 3.5);
  const fb = new THREE.Group(); fb.position.set(x, y, z); fb.rotation.y = Math.atan2(TX[bi], TZ[bi]);
  const steel = STD({ color: 0xdfe2e5, roughness: 0.45, metalness: 0.55 }), conc = STD({ color: 0xb9b6ae, roughness: 0.9 });
  const banner = canvasTex(1024, 96, (g, w, h) => { g.fillStyle = '#0e3a8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd400'; g.font = '800 70px "Barlow Condensed",sans-serif'; g.textBaseline = 'middle'; for (let k = 0; k < 3; k++) { g.textAlign = 'center'; g.fillText('VOLTA OIL', w * (k + 0.5) / 3, h / 2 + 3); } });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(span, 0.5, 3), conc); deck.position.y = 6.6; fb.add(deck);
  for (const sz of [-1, 1]) {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(span, 1.7, 0.18), steel); tr.position.set(0, 7.7, sz * 1.45); fb.add(tr);
    const bn = new THREE.Mesh(new THREE.PlaneGeometry(span - 1, 1.5), STD({ map: banner, roughness: 0.6 })); bn.position.set(0, 7.65, sz * 1.55); if (sz < 0) bn.rotation.y = Math.PI; fb.add(bn);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.1, 0.1), steel); rail.position.set(0, 8.7, sz * 1.45); fb.add(rail);
  }
  const rf = new THREE.Mesh(new THREE.BoxGeometry(span, 0.15, 3.4), steel); rf.position.y = 9.4; fb.add(rf);
  for (const sx of [-1, 1]) {
    const tw = new THREE.Mesh(new THREE.BoxGeometry(3.6, 9.6, 4.2), conc); tw.position.set(sx * (span / 2 + 1.2), 4.8, 0); fb.add(tw);
    for (const sz of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), steel); c.position.set(sx * (span / 2 - 0.3), 8.8, sz * 1.45); fb.add(c); }
  }
  fb.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(fb);
}

// ---- distant mountain ranges beyond the hills (fog gives them aerial perspective)
{
  const SEG = 240, ROWS = 7, R0 = 1450, R1 = 4300, pos = [], col = [], idx = [];
  const cLow = new THREE.Color(0x34462e), cHigh = new THREE.Color(0x6d6a62), cSnow = new THREE.Color(0xe9ecef), tmp = new THREE.Color();
  for (let r = 0; r < ROWS; r++) for (let a = 0; a <= SEG; a++) {
    const t = r / (ROWS - 1), ang = a / SEG * Math.PI * 2, rad = lerp(R0, R1, t);
    const ridge = 160 + 520 * fbm(Math.cos(ang) * 3 + 10, Math.sin(ang) * 3 + 10, 5) ** 1.6;
    const env = t < 0.35 ? lerp(0.12, 1, t / 0.35) : lerp(1, 0.55, (t - 0.35) / 0.65);
    const h = ridge * env * (0.85 + 0.3 * vn(a * 0.7, r * 1.3));
    pos.push(Math.cos(ang) * rad, h - 10, Math.sin(ang) * rad);
    tmp.copy(cLow).lerp(cHigh, clamp((h - 180) / 260, 0, 1)); if (h > 470) tmp.lerp(cSnow, clamp((h - 470) / 90, 0, 0.85));
    col.push(tmp.r, tmp.g, tmp.b);
  }
  for (let r = 0; r < ROWS - 1; r++) for (let a = 0; a < SEG; a++) { const p = r * (SEG + 1) + a, q = p + SEG + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, STD({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
}

// ---- clouds: one high layer of soft fbm cumulus fading to the horizon
{
  const S = 512, hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, y, per) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const hp = (a, b) => hash(((a % per) + per) % per, ((b % per) + per) % per);
    return lerp(lerp(hp(xi, yi), hp(xi + 1, yi), u), lerp(hp(xi, yi + 1), hp(xi + 1, yi + 1), u), v);
  };
  const tex = canvasTex(S, S, (g) => {
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let f = 0, amp = 0.5, fr = 6;
      for (let o = 0; o < 5; o++) { f += amp * vnoise(x / S * fr, y / S * fr, fr); amp *= 0.5; fr *= 2; }
      const dx = x / S - 0.5, dy = y / S - 0.5, fade = clamp(1 - Math.hypot(dx, dy) * 2.1, 0, 1);
      const a = clamp((f - 0.35) / 0.22, 0, 1) * fade, sh = 0.72 + 0.28 * clamp((f - 0.44) / 0.3, 0, 1), i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = 255 * sh; img.data[i + 2] = 255 * Math.min(1, sh + 0.03); img.data[i + 3] = 255 * a;
    }
    g.putImageData(img, 0, 0);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  mat.color.setRGB(2.15, 2.0, 1.85);
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), mat);
  clouds.rotation.x = Math.PI / 2; clouds.position.y = 900; clouds.renderOrder = -1; scene.add(clouds);
}

// everything lying on the road surface lives on layer 1: drawn normally, skipped by the reflection pass
scene.traverse((o) => { if (o.isMesh && WET.ground.has(o.material)) o.layers.set(1); });

/* ---------------------------------------------------------------- cars */
// Bodies are lofted from cross-sections (rounded, with tumblehome, fender
// humps and wheel arches); glass, pillars and livery are painted per car.
function hermite(keys) {
  const n = keys.length;
  const m = keys.map((k, i) => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (u) => {
    if (u <= keys[0][0]) return keys[0][1];
    if (u >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 1; while (keys[i][0] < u) i++;
    const [u0, v0] = keys[i - 1], [u1, v1] = keys[i], d = u1 - u0, t = (u - u0) / d, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * d * m[i - 1] + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * d * m[i];
  };
}
const sgp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const CAR_L = 4.5, WHEEL_Z = [1.4, -1.33], WHEEL_X = 0.8;
const zOf = (u) => -CAR_L / 2 + u * CAR_L;
const BODY_TYPES = {
  coupe: {
    w: [[0, .9], [.04, .94], [.15, .95], [.5, .92], [.8, .94], [.95, .92], [1, .86]],
    bot: [[0, .3], [.04, .22], [.15, .17], [.9, .17], [.98, .2], [1, .24]],
    top: [[0, .8], [.04, .87], [.18, .88], [.42, .85], [.64, .82], [.72, .78], [.95, .55], [1, .49]],
    gh: [.23, .70], roof: [[.23, 0], [.29, 1.0], [.4, 1.19], [.54, 1.21], [.6, 1.12], [.70, 0]],
    glass: { rear: .27, sideR: .3, sideF: .8, front: .76 }, wing: 1.2,
  },
  sedan: {
    w: [[0, .9], [.04, .94], [.15, .95], [.5, .93], [.8, .94], [.95, .92], [1, .86]],
    bot: [[0, .3], [.04, .22], [.15, .18], [.9, .18], [.98, .21], [1, .25]],
    top: [[0, .86], [.04, .91], [.15, .92], [.6, .87], [.72, .82], [.95, .58], [1, .51]],
    gh: [.19, .70], roof: [[.19, 0], [.26, 1.13], [.34, 1.31], [.55, 1.33], [.61, 1.22], [.70, 0]],
    glass: { rear: .2, sideR: .22, sideF: .8, front: .74 }, wing: 1.3,
  },
};
function buildType(T) {
  const W = hermite(T.w), B = hermite(T.bot), TP = hermite(T.top);
  const fender = (z) => WHEEL_Z.reduce((s, wz) => s + Math.exp(-(((z - wz) / 0.6) ** 6)), 0);
  const sect = (u) => {
    const z = zOf(u); let w = W(u) + 0.055 * fender(z), k = 1;
    if (u > 0.982) k = Math.max(0, 1 - ((u - 0.982) / 0.018) ** 6) ** (1 / 6);
    if (u < 0.012) k = Math.max(0, 1 - ((0.012 - u) / 0.012) ** 4) ** (1 / 4);
    const y0 = B(u), y1 = TP(u);
    return { w: w * k, yc: (y0 + y1) / 2, hh: (y1 - y0) / 2 * k, z, fb: (0.12 + 0.12 * Math.exp(-(((z - WHEEL_Z[0]) / 0.6) ** 6))) * fender(z) * k };
  };
  const sp = (s, a) => {
    const c = Math.cos(a), si = Math.sin(a), up = Math.max(0, si), cx = sgp(c, 0.16), sy = sgp(si, 0.28);
    let x = s.w * cx;
    if (sy > 0.2) x *= 1 - 0.1 * (sy - 0.2);          // tumblehome above the beltline crease
    if (sy < -0.55) x *= 1 - 0.14 * (-sy - 0.55);     // tucked sill
    return [x, s.yc + s.hh * sy + s.fb * up * cx ** 6];
  };
  const P = (u, a) => { const s = sect(u), [x, y] = sp(s, a); return new THREE.Vector3(x, y, s.z); };
  const resample = (pts, n) => {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const tot = L[L.length - 1], out = []; let k = 0;
    for (let j = 0; j <= n; j++) {
      const t = j / n * tot; while (k < L.length - 2 && L[k + 1] < t) k++;
      const f = (t - L[k]) / ((L[k + 1] - L[k]) || 1); out.push([lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f)]);
    }
    return { out, tot };
  };
  const M = 80;
  const ring = (s) => { const d = []; for (let q = 0; q <= 720; q++) d.push(sp(s, -Math.PI / 2 + 2 * Math.PI * q / 720)); return resample(d, M); };
  // body loft
  const NS = 124, pos = [], uv = [], col = [], idx = [], cut = [];
  for (let i = 0; i < NS; i++) {
    const u = 0.5 - 0.5 * Math.cos(Math.PI * i / (NS - 1)), s = sect(u), rg = ring(s).out;
    for (let j = 0; j <= M; j++) {
      let [x, y] = rg[j], c = 0.62 + 0.38 * clamp((y - 0.17) / 0.33, 0, 1);
      let z = s.z, moved = 0;
      for (const wz of WHEEL_Z) {
        const dz = z - wz, dy = y - 0.34, AR = 0.42;
        if (Math.abs(x) > 0.85 * s.w && s.w > 0.5 && y < 0.735) {
          if (dy >= 0 && dz * dz + dy * dy < AR * AR) { const l = Math.hypot(dz, dy) || 1; z = wz + dz / l * AR; y = 0.34 + dy / l * AR; c = 0.2; moved = 1; }
          else if (dy < 0 && Math.abs(dz) < AR) { z = wz + Math.sign(dz || 1) * AR; c = 0.2; moved = 1; }
        }
      }
      pos.push(x, y, z); uv.push(u, j / M); col.push(c, c, c); cut.push(moved);
    }
  }
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1;
    // drop faces that lie entirely in an arch opening
    if (!(cut[a] && cut[b] && cut[c])) idx.push(a, b, c);
    if (!(cut[b] && cut[d] && cut[c])) idx.push(b, d, c);
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx); body.computeVertexNormals();
  const mid = sect(0.5), mr = ring(mid), band = mr.out.map(([x], j) => j <= M / 2 && x > 0.9 * mid.w ? j / M : null).filter((v) => v !== null);
  const vm = { lo: band[0], hi: band[band.length - 1], per: mr.tot };
  // greenhouse loft, sitting just inside the body's shoulder
  const XF = 0.86, aBelt = Math.acos(XF ** (1 / 0.16));
  const belt = (u) => { const s = sect(u), [x, y] = sp(s, aBelt); return [x - 0.02, y - 0.015]; };
  const rk = T.roof.map((k) => [...k]); rk[0][1] = belt(rk[0][0])[1]; rk[rk.length - 1][1] = belt(rk[rk.length - 1][0])[1];
  const RF = hermite(rk), [g0, g1] = T.gh, NG = 90, MG = 56, gp = [], gu = [], gi = []; let ghV = 0.2;
  for (let i = 0; i < NG; i++) {
    const u = g0 + (g1 - g0) * i / (NG - 1), [wb, yb] = belt(u), h = Math.max(0, RF(u) - yb), wr = wb * 0.76;
    const d = []; for (let q = 0; q <= 300; q++) { const b = Math.PI * q / 300, px = sgp(Math.cos(b), 0.2), py = Math.abs(Math.sin(b)) ** 0.22; d.push([px * lerp(wb, wr, py), yb + h * py]); }
    const rr = resample(d, MG).out;
    if (i === (NG >> 1)) { ghV = rr.findIndex(([x]) => x < wr * 1.0) / MG; }
    for (let k = 0; k <= MG; k++) { gp.push(rr[k][0], rr[k][1], zOf(u)); gu.push(i / (NG - 1), k / MG); }
  }
  for (let i = 0; i < NG - 1; i++) for (let k = 0; k < MG; k++) { const a = i * (MG + 1) + k, b = a + 1, c = a + MG + 1, d = c + 1; gi.push(a, b, c, b, d, c); }
  const glass = new THREE.BufferGeometry();
  glass.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  glass.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2));
  glass.setIndex(gi); glass.computeVertexNormals();
  // light and mirror placements on the surface
  const place = (u, a, sx, sy, sz) => {
    const p = P(u, a), e = 0.003;
    const n = new THREE.Vector3().crossVectors(P(u + e, a).sub(P(u - e, a)), P(u, a + e).sub(P(u, a - e))).normalize();
    if (n.dot(new THREE.Vector3(p.x, p.y - sect(u).yc, 0.0).add(new THREE.Vector3(0, 0, u > 0.5 ? 1 : -1))) < 0) n.negate();
    n.add(new THREE.Vector3(0, 0, u > 0.5 ? 0.9 : -0.9)).normalize();
    p.addScaledVector(n, -0.012);
    const o = new THREE.Object3D(); o.position.copy(p); o.lookAt(p.clone().add(n)); o.updateMatrix();
    return { m: o.matrix.clone(), s: [sx, sy, sz] };
  };
  const heads = [place(0.975, 0.62, 0.2, 0.032, 0.03), place(0.975, Math.PI - 0.62, 0.2, 0.032, 0.03)];
  const tails = [place(0.006, 0.5, 0.26, 0.028, 0.02), place(0.006, Math.PI - 0.5, 0.26, 0.028, 0.02), place(0.004, Math.PI / 2 - 0.2, 0.5, 0.012, 0.015)];
  const [mbx, mby] = belt(T.gh[1] - 0.05);
  return { body, glass, heads, tails, vm, ghV, mirror: [mbx + 0.1, mby + 0.1, zOf(T.gh[1] - 0.05)], deckY: TP(0.06), T };
}
const TYPES = { coupe: buildType(BODY_TYPES.coupe), sedan: buildType(BODY_TYPES.sedan) };
const MODELS = { 'Kestrel GT4': 'coupe', 'Brava R': 'sedan', 'Halden S': 'coupe', 'Mistral RS': 'sedan', 'Okami 4R': 'coupe' };

const hex = (c) => '#' + c.toString(16).padStart(6, '0');
// Paint finishes. Each texture below is drawn twice from the same layout: once for
// colour, once as a packed mask (R = clearcoat, G = roughness, B = metalness) so
// paint, vinyl decals, matte trim and glass each get their own surface response.
const FINISHES = {
  metallic: { rough: 0.38, metal: 0.62, flakes: 0.28, iri: 0 },
  solid: { rough: 0.3, metal: 0.04, flakes: 0, iri: 0 },
  pearl: { rough: 0.32, metal: 0.3, flakes: 0.12, iri: 0.45 },
};
const orm = (cc, r, m) => `rgb(${Math.round(cc * 255)},${Math.round(r * 255)},${Math.round(m * 255)})`;
function palette(mode, color, accent, fin) {
  if (mode === 'color') return { paint: hex(color), accent: hex(accent), matte: '#121316', intake: '#08090b', vent: 'rgba(0,0,0,.72)', seam: 'rgba(0,0,0,.5)', vinyl: '#f4f4f0', ink: '#111', white: 'rgba(255,255,255,.95)', outline: 'rgba(0,0,0,.5)', small: 'rgba(0,0,0,.8)', glass: '#0a0e13', frame: '#030405' };
  const p = orm(1, fin.rough, fin.metal), vinyl = orm(0.35, 0.42, 0), matte = orm(0, 0.78, 0);
  return { paint: p, accent: p, matte, intake: orm(0, 0.9, 0), vent: matte, seam: orm(0.6, 0.6, 0), vinyl, ink: vinyl, white: vinyl, outline: vinyl, small: vinyl, glass: orm(1, 0.04, 0), frame: orm(0, 0.7, 0) };
}
function dualTex(w, h, draw) {
  return { map: canvasTex(w, h, (g) => draw(g, 'color')), orm: canvasTex(w, h, (g) => draw(g, 'orm'), { srgb: false }) };
}
// livery: x = along the car (rear→front), y = arc length around the section
// (canvas bottom = underside → car's left side → roof → right side → top)
function liveryTex(TY, color, accent, num, pattern, fin) {
  const { lo, hi, per } = TY.vm;
  return dualTex(1024, 1024, (g, mode) => {
    const w = 1024, h = 1024, C = palette(mode, color, accent, fin);
    const Y = (v) => (1 - v) * h, X = (u) => u * w, M = (m) => m / per;
    const mid = (lo + hi) / 2, crease = lo + (hi - lo) * 0.7;
    const both = (fn) => { fn(false); fn(true); };
    const V = (v, r) => r ? 1 - v : v;
    g.fillStyle = C.paint; g.fillRect(0, 0, w, h);
    g.fillStyle = C.accent;
    if (pattern === 0) {
      for (const [a, b] of [[0.09, 0.2], [-0.2, -0.09]]) g.fillRect(0, Y(0.5 + M(b)), w, Y(0.5 + M(a)) - Y(0.5 + M(b)));
    } else if (pattern === 1) {
      both((r) => { g.beginPath(); g.moveTo(X(0.22), Y(V(lo, r))); g.lineTo(X(0.42), Y(V(lo, r))); g.lineTo(X(0.66), Y(V(hi, r))); g.lineTo(X(0.46), Y(V(hi, r))); g.closePath(); g.fill(); });
    } else {
      both((r) => { const a = Y(V(lo - M(0.05), r)), b = Y(V(lo + (hi - lo) * 0.42, r)); g.fillRect(0, Math.min(a, b), w, Math.abs(b - a)); });
    }
    both((r) => { g.fillRect(0, Y(V(crease, r)) - 2, w, 4); });
    g.fillStyle = C.matte;
    both((r) => { const a = Y(V(0, r)), b = Y(V(lo + M(0.05), r)); g.fillRect(0, Math.min(a, b), w, Math.abs(b - a)); });
    g.fillStyle = C.intake; g.fillRect(X(0.983), 0, w, h * (lo + M(0.12))); g.fillRect(X(0.983), Y(lo + M(0.12)), w, h);
    g.fillRect(0, 0, X(0.012), h * (lo + M(0.1))); g.fillRect(0, Y(lo + M(0.1)), X(0.012), h);
    g.fillStyle = C.vent;
    both((r) => {
      const v0 = V(hi + M(0.04), r), v1 = V(hi + M(0.2), r);
      for (let k = 0; k < 8; k++) g.fillRect(X(0.77 + k * 0.011), Math.min(Y(v0), Y(v1)), 3, Math.abs(Y(v1) - Y(v0)));
      const s0 = V(lo + (hi - lo) * 0.25, r), s1 = V(lo + (hi - lo) * 0.62, r);
      for (let k = 0; k < 4; k++) g.fillRect(X(0.672 + k * 0.008), Math.min(Y(s0), Y(s1)), 5, Math.abs(Y(s1) - Y(s0)));
    });
    g.fillRect(X(0.84), Y(0.5 + M(0.3)), X(0.07), Y(0.5 - M(0.3)) - Y(0.5 + M(0.3)));
    g.fillStyle = C.paint; for (let k = 0; k < 6; k++) g.fillRect(X(0.845 + k * 0.011), Y(0.5 + M(0.3)), 4, Y(0.5 - M(0.3)) - Y(0.5 + M(0.3)));
    g.strokeStyle = C.seam; g.lineWidth = 2;
    both((r) => {
      for (const u of [0.33, 0.63]) { g.beginPath(); g.moveTo(X(u), Y(V(lo + M(0.04), r))); g.lineTo(X(u + 0.008), Y(V(hi + M(0.02), r))); g.stroke(); }
      g.beginPath(); g.moveTo(X(0.72), Y(V(hi + M(0.22), r))); g.lineTo(X(0.97), Y(V(hi + M(0.22), r))); g.stroke();
    });
    const side = (cx, cy, r, draw) => { g.save(); g.translate(cx, cy); if (!r) g.scale(-1, 1); else g.scale(1, -1); draw(); g.restore(); };
    const roundel = () => {
      g.fillStyle = C.vinyl; g.beginPath(); g.roundRect(-46, -40, 92, 80, 10); g.fill();
      g.fillStyle = C.ink; g.font = '800 72px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 0, 5);
    };
    both((r) => side(X(0.49), Y(V(mid, r)), r, roundel));
    g.save(); g.translate(X(0.73), Y(0.5)); g.transform(0, -1, -1, 0, 0, 0); g.scale(0.8, 0.8); roundel(); g.restore();
    const sponsor = ['VOLTA', 'KAIRO', 'LUMEN', 'NORTHPEAK'][num % 4];
    both((r) => side(X(0.585), Y(V(lo + (hi - lo) * 0.32, r)), r, () => { g.fillStyle = C.white; g.strokeStyle = C.outline; g.lineWidth = 3; g.font = 'italic 800 30px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(sponsor, 0, 0); g.fillText(sponsor, 0, 0); }));
    both((r) => side(X(0.585), Y(V(lo + (hi - lo) * 0.52, r)), r, () => { g.fillStyle = C.small; g.font = '700 19px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RIVERBEND CUP', 0, 0); }));
    if (mode === 'color') {
      // road grime and occlusion: darken towards the sills and around the arches
      g.globalCompositeOperation = 'multiply';
      both((r) => {
        const a = Y(V(lo, r)), b = Y(V(lo + (hi - lo) * 0.45, r)), gr = g.createLinearGradient(0, a, 0, b);
        gr.addColorStop(0, 'rgba(150,140,125,1)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
        g.fillStyle = gr; g.fillRect(0, Math.min(a, b), w, Math.abs(b - a));
      });
      for (const wu of [0.204, 0.811]) {
        const rg = g.createRadialGradient(X(wu), 0, 10, X(wu), 0, 150); rg.addColorStop(0, 'rgba(170,160,150,1)'); rg.addColorStop(1, 'rgba(255,255,255,1)');
        for (const yy of [Y(lo + (hi - lo) * 0.2), Y(1 - lo - (hi - lo) * 0.2)]) { g.save(); g.translate(0, yy); g.fillStyle = rg; g.fillRect(X(wu) - 150, -150, 300, 300); g.restore(); }
      }
      g.globalCompositeOperation = 'source-over';
    }
  });
}
// greenhouse: x = along the cabin, y = arc length: left belt → roof → right belt
function glassTex(TY, color, accent, fin) {
  const T = TY.T, G = T.glass, [g0, g1] = T.gh, gv = TY.ghV;
  return dualTex(512, 512, (g, mode) => {
    const w = 512, h = 512, C = palette(mode, color, accent, fin);
    const X = (u) => (u - g0) / (g1 - g0) * w, Y = (v) => (1 - v) * h;
    g.fillStyle = C.paint; g.fillRect(0, 0, w, h);
    const poly = (pts) => { g.beginPath(); pts.forEach(([u, v], i) => i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))); g.closePath(); g.fillStyle = C.glass; g.fill(); g.strokeStyle = C.frame; g.lineWidth = 5; g.stroke(); };
    const sf = G.sideF, sr = G.sideR, top = gv * 0.86, bot = gv * 0.12;
    poly([[sr + 0.04, top], [sf - 0.08, top], [sf + 0.03, bot], [sr, bot]]);
    poly([[sr + 0.04, 1 - top], [sf - 0.08, 1 - top], [sf + 0.03, 1 - bot], [sr, 1 - bot]]);
    poly([[G.front, gv + 0.02], [1.0, gv + 0.0], [1.0, 1 - gv], [G.front, 1 - gv - 0.02]]);
    poly([[g0, gv + 0.03], [G.rear, gv + 0.03], [G.rear, 1 - gv - 0.03], [g0, 1 - gv - 0.03]]);
    g.fillStyle = C.accent; g.fillRect(X(G.rear) + 6, Y(0.56), X(G.front) - X(G.rear) - 12, Y(0.44) - Y(0.56));
    g.fillStyle = C.matte; g.fillRect(X(G.front) - 40, Y(0.53), 26, Y(0.47) - Y(0.53));
  });
}
// metallic flake: fine random normals under a smooth clearcoat
const flakeTex = canvasTex(256, 256, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { img.data[i * 4] = 128 + (R() - 0.5) * 150; img.data[i * 4 + 1] = 128 + (R() - 0.5) * 150; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
}, { rep: [36, 36], srgb: false });

// live reflections: a cube map of the real surroundings, captured around the player's car
const cubeRT = new THREE.WebGLCubeRenderTarget(IS_TOUCH ? 128 : 256, { type: THREE.HalfFloatType });
const cubeCam = new THREE.CubeCamera(0.5, 1800, cubeRT);
for (const cc of cubeCam.children) cc.layers.enable(1);
const REFL = cubeRT.texture;

const carbonMat = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.42, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.2 });
const tyreMat = STD({ color: 0x161617, roughness: 0.9 });
const satinMat = STD({ color: 0x101114, roughness: 0.7, metalness: 0.1 });
const wellWallG = new THREE.BoxGeometry(0.01, 0.36, 0.86);
const linerMat = new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide });
const linerG = new THREE.CylinderGeometry(0.41, 0.41, 0.22, 28, 1, true, 0, Math.PI); linerG.rotateZ(Math.PI / 2);
const discMat = STD({ color: 0x6d6f73, roughness: 0.35, metalness: 0.9 });
const headLensMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 2.2, roughness: 0.08, clearcoat: 1 });
const tailLensMat = new THREE.MeshPhysicalMaterial({ color: 0x3a0000, emissive: 0xff1608, emissiveIntensity: 2.4, roughness: 0.1, clearcoat: 1 });
const bezelMat = STD({ color: 0x0b0c0e, roughness: 0.3, metalness: 0.6 });
const sphereG = new THREE.SphereGeometry(1, 24, 12);
const cubeG = new THREE.BoxGeometry(2, 2, 2);
// tyre with a rounded sidewall, rim with 10 spokes, disc and calliper
const tyreG = new THREE.LatheGeometry([[0.235, -0.145], [0.3, -0.15], [0.33, -0.13], [0.342, -0.07], [0.342, 0.07], [0.33, 0.13], [0.3, 0.15], [0.235, 0.145]].map(([r, y]) => new THREE.Vector2(r, y)), 40);
tyreG.rotateZ(Math.PI / 2);
const barrelG = new THREE.CylinderGeometry(0.236, 0.236, 0.27, 32, 1, true); barrelG.rotateZ(Math.PI / 2);
const lipG = new THREE.TorusGeometry(0.232, 0.012, 8, 40); lipG.rotateY(Math.PI / 2);
const spokeG = new THREE.BoxGeometry(0.03, 0.2, 0.05); spokeG.translate(0, 0.125, 0);
const hubG = new THREE.CylinderGeometry(0.055, 0.06, 0.06, 16); hubG.rotateZ(Math.PI / 2);
const discG = new THREE.CylinderGeometry(0.19, 0.19, 0.03, 32); discG.rotateZ(Math.PI / 2);
const calG = new THREE.BoxGeometry(0.06, 0.16, 0.08);
function makeWheel(rimMat, calMat) {
  const spin = new THREE.Group(), fixed = new THREE.Group();
  const t = new THREE.Mesh(tyreG, tyreMat); t.castShadow = true; spin.add(t);
  spin.add(new THREE.Mesh(barrelG, rimMat));
  const lip = new THREE.Mesh(lipG, rimMat); lip.position.x = 0.11; spin.add(lip);
  for (let k = 0; k < 10; k++) { const s = new THREE.Mesh(spokeG, rimMat); s.rotation.x = k * Math.PI / 5; s.position.x = 0.095 - (k % 2) * 0.012; spin.add(s); }
  const hub = new THREE.Mesh(hubG, rimMat); hub.position.x = 0.1; spin.add(hub);
  const disc = new THREE.Mesh(discG, discMat); disc.position.x = 0.0; spin.add(disc);
  const cal = new THREE.Mesh(calG, calMat); cal.position.set(0.04, 0.1, -0.12); cal.rotation.x = 0.6; fixed.add(cal);
  return { spin, fixed };
}
// aerofoil wing
const wingG = (() => {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.01, 0.045, -0.12, 0.06, -0.4, 0.012); s.bezierCurveTo(-0.2, 0.0, -0.06, -0.012, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.84, bevelEnabled: false, curveSegments: 16 }); g.translate(0, 0, -0.92); g.rotateY(-Math.PI / 2); return g;
})();

function makeCar(model, color, accent, num) {
  const type = MODELS[model], TY = TYPES[type], T = TY.T, pattern = num % 3;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fin = FINISHES[['metallic', 'solid', 'metallic', 'pearl'][num % 4]];
  const lv = liveryTex(TY, color, accent, num, pattern, fin);
  const paint = new THREE.MeshPhysicalMaterial({
    map: lv.map, vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.03,
    roughnessMap: lv.orm, metalnessMap: lv.orm, clearcoatMap: lv.orm, envMap: REFL, envMapIntensity: 1.0,
    normalMap: fin.flakes ? flakeTex : null, normalScale: new THREE.Vector2(fin.flakes, fin.flakes),
    iridescence: fin.iri, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420],
  });
  const b = new THREE.Mesh(TY.body, paint); b.castShadow = true; b.receiveShadow = true; body.add(b);
  const gt = glassTex(TY, color, accent, fin);
  const gl = new THREE.Mesh(TY.glass, new THREE.MeshPhysicalMaterial({ map: gt.map, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.02, roughnessMap: gt.orm, metalnessMap: gt.orm, clearcoatMap: gt.orm, envMap: REFL, normalMap: fin.flakes ? flakeTex : null, normalScale: new THREE.Vector2(fin.flakes * 0.5, fin.flakes * 0.5) }));
  gl.castShadow = true; body.add(gl);
  // lights: lens + dark bezel, placed on the surface
  const lamp = (pl, lens) => {
    const bz = new THREE.Mesh(cubeG, bezelMat); bz.matrix.copy(pl.m).multiply(new THREE.Matrix4().makeScale(pl.s[0] * 1.18, pl.s[1] * 1.35, pl.s[2])); bz.matrixAutoUpdate = false; body.add(bz);
    const l = new THREE.Mesh(cubeG, lens); l.matrix.copy(pl.m).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.006)).multiply(new THREE.Matrix4().makeScale(...pl.s)); l.matrixAutoUpdate = false; body.add(l);
  };
  TY.heads.forEach((p) => lamp(p, headLensMat)); TY.tails.forEach((p) => lamp(p, tailLensMat));
  // mirrors
  const plain = new THREE.MeshPhysicalMaterial({ color, metalness: fin.metal, roughness: fin.rough, clearcoat: 1, clearcoatRoughness: 0.03, envMap: REFL });
  for (const s of [-1, 1]) {
    const [mx, my, mz] = TY.mirror;
    const hsg = new THREE.Mesh(cubeG, plain); hsg.scale.set(0.085, 0.042, 0.06); hsg.rotation.y = 0.15; hsg.position.set(s * mx, my - 0.03, mz); body.add(hsg);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.05), carbonMat); st.position.set(s * (mx - 0.07), my - 0.03, mz); body.add(st);
  }
  // aero: splitter, diffuser with fins, wing on swan-neck stays, tow hook, exhausts
  const split = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.025, 0.26), satinMat); split.position.set(0, 0.15, 2.1); body.add(split);
  for (const s of [-1, 1]) {
    const se = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.1, 0.3), satinMat); se.position.set(s * 0.93, 0.2, 2.12); body.add(se);
    for (const [y, z] of [[0.32, 2.12], [0.42, 2.05]]) { const cn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.13), carbonMat); cn.position.set(s * 0.95, y, z); cn.rotation.z = s * 0.28; cn.rotation.x = -0.15; body.add(cn); }
  }
  const diff = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.42), satinMat); diff.position.set(0, 0.2, -2.1); diff.rotation.x = -0.18; body.add(diff);
  for (let k = -2; k <= 2; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12, 0.4), satinMat); f.position.set(k * 0.32, 0.24, -2.12); f.rotation.x = -0.18; body.add(f); }
  const wing = new THREE.Mesh(wingG, carbonMat); wing.position.set(0, T.wing, -2.0); wing.rotation.x = -0.1; wing.castShadow = true; body.add(wing);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.012, 0.09), new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.4, clearcoat: 1 })); flap.position.set(0, T.wing + 0.055, -2.36); flap.rotation.x = -0.5; body.add(flap);
  for (const s of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.42), carbonMat); ep.position.set(s * 0.925, T.wing + 0.0, -2.12); body.add(ep);
    const stay = new THREE.Mesh(new THREE.BoxGeometry(0.018, T.wing - TY.deckY + 0.08, 0.16), carbonMat); stay.position.set(s * 0.42, (T.wing + TY.deckY) / 2 + 0.02, -2.0); stay.rotation.x = 0.25; body.add(stay);
  }
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.12), STD({ color: 0xd11a1a, roughness: 0.5 })); hook.position.set(0.45, 0.22, 2.22); body.add(hook);
  for (const s of [-1, 1]) { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 16, 1, true), discMat); ex.rotation.x = Math.PI / 2; ex.position.set(s * 0.12, 0.27, -2.26); body.add(ex); }
  for (const wz of WHEEL_Z) for (const side of [1, -1]) {
    const l = new THREE.Mesh(linerG, linerMat); l.position.set(side * 0.84, 0.34, wz); root.add(l);
    const wall = new THREE.Mesh(wellWallG, linerMat); wall.position.set(side * 0.73, 0.41, wz); root.add(wall);
  }
  // wheels
  const rimMat = STD({ color: [0x2b2d31, 0xaab0b8, 0x4a4036][num % 3], roughness: 0.28, metalness: 0.95, envMap: REFL });
  const calMat = STD({ color: [0xd2232a, 0xf2c21b, 0x1d5fd1][num % 3], roughness: 0.45 });
  const wheels = [];
  for (const wz of WHEEL_Z) for (const side of [1, -1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * WHEEL_X, 0.34, wz);
    const orient = new THREE.Group(); orient.rotation.y = side > 0 ? 0 : Math.PI;
    const { spin, fixed } = makeWheel(rimMat, calMat);
    orient.add(spin, fixed); pivot.add(orient); root.add(pivot);
    wheels.push({ pivot, w: spin, front: wz > 0, dir: side });
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5.0), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; sh.layers.set(1); root.add(sh);
  scene.add(root);
  return { root, body, wheels };
}

// position tags over rivals
const tagTex = {};
function getTag(n) {
  return tagTex[n] ??= canvasTex(128, 64, (g, w, h) => { g.fillStyle = 'rgba(10,12,16,.78)'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff6a1a'; g.fillRect(0, 0, 8, h); g.fillStyle = '#fff'; g.font = '800 48px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2 + 4, h / 2 + 3); });
}

/* ---------------------------------------------------------------- race state */
const LAPS = 2;
const GRID = [
  ['A. Moreau', 'Halden S', 0x1d5fd1, 0xf2f2f2, .962],
  ['K. Lind', 'Brava R', 0xe9e9e6, 0xd2232a, .955],
  ['T. Okafor', 'Okami 4R', 0xc0171f, 0x161616, .951],
  ['S. Varga', 'Mistral RS', 0x1a8f5a, 0xf2d21b, .946],
  ['YOU', 'Kestrel GT4', 0xf2c21b, 0x16171a, 1],
  ['D. Brandt', 'Brava R', 0x2a2c33, 0xff6a1a, .94],
  ['M. Sato', 'Kestrel GT4', 0xf07a1a, 0x1b1b1b, .936],
  ['L. Ferreira', 'Mistral RS', 0x5d2d91, 0xf5f5f5, .93],
  ['J. Holm', 'Halden S', 0x9fa6ad, 0x1d5fd1, .925],
  ['R. Castell', 'Okami 4R', 0x0f9aa5, 0xf2f2f2, .918],
  ['E. Novak', 'Brava R', 0x96c11f, 0x151515, .912],
  ['H. Ueda', 'Mistral RS', 0x8a1426, 0xe8c26a, .905],
];
const GEARS = [-3.1, 3.3, 2.25, 1.72, 1.38, 1.15, 0.97], FD = 3.9, WR = 0.34;
const cars = GRID.map(([name, model, color, accent, skill], k) => {
  const v = makeCar(model, color, accent, k + 1);
  return { name, model, color, skill, num: k + 1, ai: name !== 'YOU', ...v,
    tag: null, x: 0, z: 0, h: 0, vx: 0, vz: 0, r: 0, steer: 0, gear: 1, rpm: 900, shift: 0,
    idx: 0, frac: 0, lat: 0, cross: 0, prog: 0, gt: [], gLast: 0, fin: 0, finT: 0, lapStart: 0, best: Infinity,
    laneOff: 0, laneBase: 0, react: 0, stuck: 0, power: name === 'YOU' ? 1 : 0.985 + R() * 0.03, thr: 0, brk: 0, slip: 0, surf: 0, ay: 0, ax: 0, vf: 0 };
});
const me = cars[4];
for (const c of cars) if (c.ai) {
  c.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: getTag(c.num), depthWrite: false, fog: false })); c.tag.scale.set(1.6, 0.8, 1); c.tag.layers.set(1); scene.add(c.tag);
}

const S = { phase: 'title', t: 0, raceT: 0, lightT: 0, goAt: 0, finOrder: 0, cam: 0, manual: false, paused: false, endT: 0, msgT: 0 };

function placeGrid() {
  cars.forEach((c, k) => {
    const s = gridSlot(k), i = (N - Math.round(s.back / DS)) % N;
    c.x = PX[i] + NX[i] * s.lat; c.z = PZ[i] + NZ[i] * s.lat; c.h = Math.atan2(TX[i], TZ[i]);
    Object.assign(c, { vx: 0, vz: 0, r: 0, steer: 0, gear: 1, rpm: 900, idx: i, cross: 0, fin: 0, finT: 0, lapStart: 0, best: Infinity, gt: [], stuck: 0, laneOff: s.lat * 0.6, laneBase: (R() - 0.5) * 2.4, react: 0.15 + R() * 0.5 });
    locate(c); c.gLast = Math.floor((c.prog + N) / 20);
  });
  S.finOrder = 0; S.raceT = 0;
}

/* ---------------------------------------------------------------- physics */
function locate(c) {
  let best = c.idx, bd = 1e18;
  for (let o = -30; o <= 30; o++) { const i = (c.idx + o + N) % N; const d = (c.x - PX[i]) ** 2 + (c.z - PZ[i]) ** 2; if (d < bd) { bd = d; best = i; } }
  if (bd > 60 * 60) { for (let i = 0; i < N; i++) { const d = (c.x - PX[i]) ** 2 + (c.z - PZ[i]) ** 2; if (d < bd) { bd = d; best = i; } } }
  const prev = c.idx; c.idx = best;
  c.lat = (c.x - PX[best]) * NX[best] + (c.z - PZ[best]) * NZ[best];
  c.frac = clamp(((c.x - PX[best]) * TX[best] + (c.z - PZ[best]) * TZ[best]) / DS, -0.5, 0.5);
  if (prev > N * 0.9 && best < N * 0.1) onCross(c, 1);
  else if (prev < N * 0.1 && best > N * 0.9) c.cross--;
  c.prog = c.cross * N + c.idx + c.frac - N;
}
function onCross(c, d) {
  c.cross += d;
  if (S.phase !== 'race' && S.phase !== 'done') return;
  if (c.cross >= 2 && !c.fin) { const lt = S.raceT - c.lapStart; if (lt < c.best) c.best = lt; if (c === me) flashLap(lt); }
  c.lapStart = S.raceT;
  if (c.cross === LAPS && c === me) showMsg('FINAL LAP', 2);
  if (c.cross > LAPS && !c.fin) { c.fin = ++S.finOrder; c.finT = S.raceT; if (c === me) { showMsg('FINISH', 3); S.phase = 'done'; S.endT = S.t; } }
}
function torque(rpm) { return 330 * (0.6 + 0.4 * Math.sin(clamp((rpm - 1000) / 6600, 0, 1) * Math.PI)); }

function step(c, dt, thr, brk, steerIn, frozen) {
  const sh = Math.sin(c.h), ch = Math.cos(c.h);
  let vf = c.vx * sh + c.vz * ch, vl = -c.vx * ch + c.vz * sh;
  // surface
  const a = Math.abs(c.lat), i = c.idx;
  let mu = 1.55, drag = 0, surf = 0;
  if (a > HW) {
    const outside = c.lat > 0 ? RUN_L[i] : RUN_R[i];
    if (KERB_ON[i] && a <= HW + KERB) { mu = 1.45; surf = 1; }
    else if (outside && a <= HW + RUN) { mu = 1.3; surf = 2; }
    else { mu = 0.62; drag = 0.55; surf = 3; }
  }
  mu *= 1 + vf * vf / 7500; // downforce
  c.surf = surf;
  // engine / gearbox
  const ratio = GEARS[c.gear < 0 ? 0 : c.gear];
  const wheelRpm = Math.abs(vf) / WR * 60 / (2 * Math.PI);
  let rpm = wheelRpm * Math.abs(ratio) * FD;
  const clutch = rpm < 2400 && thr > 0.05;
  rpm = Math.max(rpm, clutch ? 2400 + thr * 1800 : 900);
  if (frozen) rpm = 900 + thr * 6800;
  c.rpm = lerp(c.rpm, Math.min(rpm, 8300), Math.min(1, dt * 18));
  c.shift = Math.max(0, c.shift - dt);
  if (!c.manual && c.gear > 0 && !frozen) {
    if (c.rpm > 7700 && c.gear < 6 && c.shift <= 0) { c.gear++; c.shift = 0.18; }
    else if (c.rpm < 3600 && c.gear > 1 && c.shift <= 0) { c.gear--; c.shift = 0.12; }
  }
  if (c.manual && c.gear > 0 && c.gear > 1 && c.rpm < 1300) { c.gear--; }
  // reverse handling
  if (c.gear > 0 && brk > 0.5 && thr < 0.1 && vf < 0.3 && !frozen && c === me) { c.gear = -1; }
  if (c.gear < 0 && thr > 0.1) { c.gear = 1; }
  let F = 0;
  if (!frozen && c.shift <= 0) {
    if (c.gear > 0) { if (c.rpm < 8200) F = thr * torque(c.rpm) * ratio * FD / WR * 0.9 * c.power; }
    else if (brk > 0.1 && vf > -9) F = -brk * 3200;
  }
  const M = 1300;
  let ax = F / M - 0.40 * vf * Math.abs(vf) / M * 1.0 - 0.012 * 9.81 * Math.sign(vf) - drag * vf;
  if (c.gear > 0 || vf > 0.2) { const bd = brk * Math.min(mu, 1.6) * 9.81 * 0.95; if (Math.abs(vf) < bd * dt) { if (brk > 0) vf = 0; } else ax -= bd * Math.sign(vf); }
  ax = clamp(ax, -mu * 9.81 * 1.1, 99);
  if (frozen) { vf = 0; vl = 0; ax = 0; }
  vf += ax * dt;
  // steering & yaw
  const maxSt = 0.6 / (1 + vf * vf / 650);
  c.steer += clamp(steerIn * maxSt - c.steer, -2.6 * dt, 2.6 * dt);
  let rT = vf * Math.tan(c.steer) / 2.65;
  const rMax = mu * 9.81 / Math.max(Math.abs(vf), 1) * 1.04;
  rT = clamp(rT, -rMax, rMax);
  if (surf === 3) rT += (R() - 0.5) * 0.08 * Math.min(1, Math.abs(vf) / 20);
  c.r += (rT - c.r) * Math.min(1, dt * 9);
  if (!frozen) c.h += c.r * dt;
  // lateral grip (velocity stays in world; re-express in new heading)
  const vx = sh * vf - ch * vl, vz = ch * vf + sh * vl;
  const sh2 = Math.sin(c.h), ch2 = Math.cos(c.h);
  vf = vx * sh2 + vz * ch2; vl = -vx * ch2 + vz * sh2;
  const dv = vl * (1 - Math.exp(-15 * dt)), lim = mu * 9.81 * dt;
  vl -= Math.sign(dv) * Math.min(Math.abs(dv), lim);
  c.slip = Math.abs(vl);
  c.ay = lerp(c.ay, vf * c.r, Math.min(1, dt * 6)); c.ax = lerp(c.ax, ax, Math.min(1, dt * 6));
  c.vx = sh2 * vf - ch2 * vl; c.vz = ch2 * vf + sh2 * vl; c.vf = vf;
  c.x += c.vx * dt; c.z += c.vz * dt;
  locate(c);
  // barriers
  const wl = WALL - 1.05 - ((c.lat > 0 ? RUN_L[c.idx] : RUN_R[c.idx]) ? 0.7 : 0);
  if (Math.abs(c.lat) > wl) {
    const s = Math.sign(c.lat), over = Math.abs(c.lat) - wl;
    c.x -= NX[c.idx] * s * over; c.z -= NZ[c.idx] * s * over;
    const vn = c.vx * NX[c.idx] + c.vz * NZ[c.idx];
    if (vn * s > 0) { c.vx -= NX[c.idx] * vn * 1.35; c.vz -= NZ[c.idx] * vn * 1.35; c.vx *= 0.96; c.vz *= 0.96; if (c === me) bump(Math.abs(vn)); }
    c.lat = s * wl;
  }
}

function collide() {
  for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
    const A = cars[a], B = cars[b];
    const dx = B.x - A.x, dz = B.z - A.z; if (dx * dx + dz * dz > 36) continue;
    for (const oa of [-1.25, 1.25]) for (const ob of [-1.25, 1.25]) {
      const ax = A.x + Math.sin(A.h) * oa, az = A.z + Math.cos(A.h) * oa, bx = B.x + Math.sin(B.h) * ob, bz = B.z + Math.cos(B.h) * ob;
      const ex = bx - ax, ez = bz - az, d = Math.hypot(ex, ez), rr = 2.05;
      if (d < rr && d > 1e-4) {
        const nx = ex / d, nz = ez / d, push = (rr - d) / 2;
        A.x -= nx * push; A.z -= nz * push; B.x += nx * push; B.z += nz * push;
        const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
        if (rv < 0) {
          const j = -rv * 0.65; A.vx -= nx * j; A.vz -= nz * j; B.vx += nx * j; B.vz += nz * j;
          A.r += (R() - 0.5) * rv * 0.04; B.r -= (R() - 0.5) * rv * 0.04;
          if (A === me || B === me) bump(-rv);
        }
      }
    }
  }
}

/* ---------------------------------------------------------------- AI */
function drive(c, dt) {
  if (S.phase === 'grid' || S.raceT < c.react) return [0, 0, 0];
  const v = Math.max(c.vf, 0);
  const lookM = 9 + v * 0.55, li = (c.idx + Math.round(lookM / DS)) % N;
  // racing line: drift to the inside of the next bend
  let kAhead = 0; for (let o = 10; o < 60; o += 5) kAhead += KAP[(c.idx + o) % N]; kAhead /= 10;
  const line = clamp(kAhead * 420, -4.3, 4.3);
  // traffic: find cars just ahead in the same lane
  let target = VPROF[(c.idx + Math.round((4 + v * 0.25) / DS)) % N] * c.skill;
  let wantLane = c.laneBase;
  for (const o of cars) {
    if (o === c) continue;
    let dp = (o.prog - c.prog) * DS; if (dp < -LEN / 2) dp += LEN; else if (dp > LEN / 2) dp -= LEN;
    if (dp > -4 && dp < 18) {
      const dl = o.lat - c.lat;
      if (Math.abs(dl) < 2.6) {
        // pull out to the side with more room (or away from a car alongside)
        const side = Math.abs(dl) > 0.3 ? -Math.sign(dl) : (o.lat > 0 ? -1 : 1);
        if (dp < 4.5 || v > o.vf + 0.5) wantLane = clamp(o.lat + side * 3.4 - line, -HW + 1.4 - line, HW - 1.4 - line);
        if (dp > 4.5 && dp < 9 && Math.abs(dl) < 2.0) target = Math.min(target, o.vf * 0.98);
      }
    }
  }
  c.laneOff = lerp(c.laneOff, wantLane, Math.min(1, dt * 1.2));
  const lat = clamp(line + c.laneOff, -HW + 1.3, HW - 1.3);
  const tx = PX[li] + NX[li] * lat, tz = PZ[li] + NZ[li] * lat;
  const dx = tx - c.x, dz = tz - c.z, sh = Math.sin(c.h), ch = Math.cos(c.h);
  const f = dx * sh + dz * ch, l = dx * ch - dz * sh;
  const maxSt = 0.6 / (1 + c.vf * c.vf / 650);
  const steer = clamp(Math.atan2(l, f) * 2.0 / maxSt, -1, 1);
  const err = target - c.vf;
  let thr = clamp(err * 0.45 + 0.4, 0, 1), brk = clamp(-err * 0.35, 0, 1);
  if (err < -0.5) thr = 0;
  // stuck recovery
  if (c.vf < 2 && S.phase !== 'grid') { c.stuck += dt; if (c.stuck > 3) { resetCar(c); c.stuck = 0; } } else c.stuck = 0;
  return [thr, brk, steer];
}
function resetCar(c) {
  const i = c.idx; c.x = PX[i]; c.z = PZ[i]; c.h = Math.atan2(TX[i], TZ[i]); c.vx = c.vz = c.r = 0; c.gear = 1; c.steer = 0; c.lat = 0;
}

/* ---------------------------------------------------------------- input */
const K = {};
const keymap = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', (e) => {
  if (keymap[e.code]) { K[keymap[e.code]] = 1; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyC') S.cam = (S.cam + 1) % 2;
  if (e.code === 'KeyM') { me.manual = !me.manual; showMsg(me.manual ? 'MANUAL' : 'AUTO', 1); }
  if (e.code === 'KeyZ' && me.manual && me.gear > 1) { me.gear--; me.shift = 0.12; }
  if (e.code === 'KeyX' && me.manual && me.gear < 6) { me.gear = Math.max(1, me.gear + 1); me.shift = 0.15; }
  if (e.code === 'KeyR' && (S.phase === 'race')) { resetCar(me); showMsg('RESET', 1); }
  if ((e.code === 'KeyP' || e.code === 'Escape') && (S.phase === 'race' || S.phase === 'grid' || S.phase === 'done')) togglePause();
});
addEventListener('keyup', (e) => { if (keymap[e.code]) K[keymap[e.code]] = 0; });
for (const b of document.querySelectorAll('#touch button')) {
  const k = b.dataset.k;
  const on = (e) => { e.preventDefault(); K[k] = 1; b.classList.add('on'); }, off = (e) => { e.preventDefault(); K[k] = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
}
let steerSmooth = 0;

/* ---------------------------------------------------------------- audio */
let AC = null, eng = null;
function initAudio() {
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const master = AC.createGain(); master.gain.value = 0.5; master.connect(AC.destination);
    const o1 = AC.createOscillator(), o2 = AC.createOscillator(), o3 = AC.createOscillator(); o1.type = 'sawtooth'; o2.type = 'sawtooth'; o3.type = 'square';
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
    const g = AC.createGain(); g.gain.value = 0;
    const g3 = AC.createGain(); g3.gain.value = 0.25;
    o1.connect(lp); o2.connect(lp); o3.connect(g3).connect(lp); lp.connect(g).connect(master);
    const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const mk = (type, f, q) => { const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const bp = AC.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q; const gg = AC.createGain(); gg.gain.value = 0; s.connect(bp).connect(gg).connect(master); s.start(); return gg; };
    const squeal = mk('bandpass', 1650, 9), rumble = mk('lowpass', 180, 1), wind = mk('bandpass', 700, 0.5);
    o1.start(); o2.start(); o3.start();
    eng = { o1, o2, o3, lp, g, squeal, rumble, wind };
  } catch { AC = null; }
}
function audio() {
  if (!eng) return;
  const t = AC.currentTime, f = me.rpm / 60 * 2;
  eng.o1.frequency.setTargetAtTime(f, t, 0.02); eng.o2.frequency.setTargetAtTime(f * 0.5 * 1.006, t, 0.02); eng.o3.frequency.setTargetAtTime(f * 0.25, t, 0.02);
  eng.lp.frequency.setTargetAtTime(300 + me.rpm * 0.32 * (0.5 + me.thr * 0.7), t, 0.03);
  eng.g.gain.setTargetAtTime(S.paused ? 0 : 0.09 + me.thr * 0.1, t, 0.05);
  const live = S.paused ? 0 : 1;
  eng.squeal.gain.setTargetAtTime(live * clamp((me.slip - 2.2) / 6, 0, 1) * 0.12 * (me.surf < 3 ? 1 : 0), t, 0.05);
  eng.rumble.gain.setTargetAtTime(live * (me.surf === 1 || me.surf === 3 ? clamp(Math.abs(me.vf) / 25, 0, 1) * 0.5 : 0), t, 0.05);
  eng.wind.gain.setTargetAtTime(live * clamp(Math.abs(me.vf) / 70, 0, 1) * 0.07, t, 0.1);
}

/* ---------------------------------------------------------------- HUD */
const fmt = (t) => { if (!isFinite(t)) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}`; };
const msgEl = $('msg');
function showMsg(t, d) { msgEl.textContent = t; S.msgT = S.t + d; }
let lapFlash = 0;
function flashLap(t) { lapFlash = S.t + 3; $('lap').textContent = fmt(t); }
let shakeAmt = 0; function bump(v) { shakeAmt = Math.min(1, shakeAmt + v / 15); }

function standings() {
  return [...cars].sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog);
}
function gap(ahead, behind) {
  const g = behind.gLast;
  if (ahead.gt[g] !== undefined && behind.gt[g] !== undefined) return behind.gt[g] - ahead.gt[g];
  return Math.max(0, (ahead.prog - behind.prog) * DS) / Math.max(behind.vf, 15);
}
const board = $('board');
let boardT = 0;
function hudBoard(order) {
  const myPos = order.indexOf(me);
  board.innerHTML = order.map((c, p) => {
    let g = '';
    if (S.phase !== 'grid' && S.phase !== 'title') {
      if (c === me) g = p ? '+' + gap(order[0], me).toFixed(3) : 'LEADER';
      else if (p < myPos) g = '−' + gap(c, me).toFixed(3);
      else g = '+' + gap(me, c).toFixed(3);
      if (c.fin) g = c === me ? fmt(c.finT) : 'FIN';
    }
    return `<div class="row${c === me ? ' me' : ''}" style="--c:#${c.color.toString(16).padStart(6, '0')}"><b>${p + 1}</b><span>${c.name}</span><i>${g}</i></div>`;
  }).join('');
}
// minimap
const mapC = $('map'), mapG = mapC.getContext('2d');
let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
for (let i = 0; i < N; i++) { minX = Math.min(minX, PX[i]); maxX = Math.max(maxX, PX[i]); minZ = Math.min(minZ, PZ[i]); maxZ = Math.max(maxZ, PZ[i]); }
function drawMap() {
  const dpr = Math.min(devicePixelRatio, 2), W = mapC.clientWidth * dpr, Hh = mapC.clientHeight * dpr;
  if (mapC.width !== W || mapC.height !== Hh) { mapC.width = W; mapC.height = Hh; }
  const g = mapG, pad = 10 * dpr, sc = Math.min((W - 2 * pad) / (maxX - minX), (Hh - 2 * pad) / (maxZ - minZ));
  const ox = (W - (maxX - minX) * sc) / 2, oz = (Hh - (maxZ - minZ) * sc) / 2;
  // view from above with the main straight along the bottom: flip z
  const mx = (x) => ox + (x - minX) * sc, mz = (z) => Hh - (oz + (z - minZ) * sc);
  g.clearRect(0, 0, W, Hh);
  g.lineJoin = 'round';
  g.beginPath(); for (let i = 0; i <= N; i += 4) { const s = i % N; i ? g.lineTo(mx(PX[s]), mz(PZ[s])) : g.moveTo(mx(PX[s]), mz(PZ[s])); } g.closePath();
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 9 * dpr; g.stroke();
  g.strokeStyle = '#f4f5f7'; g.lineWidth = 4.5 * dpr; g.stroke();
  // start line
  g.fillStyle = '#ff6a1a'; g.fillRect(mx(PX[0]) - 1.5 * dpr, mz(PZ[0]) - 6 * dpr, 3 * dpr, 12 * dpr);
  for (const c of cars) {
    if (c === me) continue;
    g.fillStyle = '#' + c.color.toString(16).padStart(6, '0'); g.strokeStyle = '#000'; g.lineWidth = 1.5 * dpr;
    g.beginPath(); g.arc(mx(c.x), mz(c.z), 3.6 * dpr, 0, 7); g.fill(); g.stroke();
  }
  // player arrow
  const hx = Math.sin(me.h), hz = -Math.cos(me.h); // screen space (z flipped)
  const px = mx(me.x), pz = mz(me.z), L = 8 * dpr, Wd = 5 * dpr;
  g.beginPath(); g.moveTo(px + hx * L, pz + hz * L); g.lineTo(px - hx * L * 0.6 - hz * Wd, pz - hz * L * 0.6 + hx * Wd); g.lineTo(px - hx * L * 0.6 + hz * Wd, pz - hz * L * 0.6 - hx * Wd); g.closePath();
  g.fillStyle = '#ff6a1a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * dpr; g.fill(); g.stroke();
}
// dash
const dashC = $('dash'), dg = dashC.getContext('2d');
function drawDash() {
  const dpr = Math.min(devicePixelRatio, 2), W = dashC.clientWidth * dpr, Hh = dashC.clientHeight * dpr;
  if (dashC.width !== W || dashC.height !== Hh) { dashC.width = W; dashC.height = Hh; }
  const g = dg, u = W / 470; g.clearRect(0, 0, W, Hh);
  // housing
  g.fillStyle = 'rgba(10,12,16,.64)'; g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1 * dpr;
  g.beginPath(); g.roundRect(1, 1, W - 2, Hh - 2, 14 * u); g.fill(); g.stroke();
  const cx = W / 2, cy = Hh * 0.9, rad = Hh * 0.74, a0 = Math.PI * 1.0, a1 = Math.PI * 2.0;
  const ang = (r) => a0 + (a1 - a0) * clamp(r / 9000, 0, 1);
  // scale
  g.lineWidth = 10 * u; g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, rad, a0, a1); g.stroke();
  g.strokeStyle = 'rgba(255,40,30,.55)'; g.beginPath(); g.arc(cx, cy, rad, ang(7600), a1); g.stroke();
  const rpm = me.rpm;
  const grd = g.createLinearGradient(cx - rad, 0, cx + rad, 0); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.7, '#ffd9b8'); grd.addColorStop(1, '#ff6a1a');
  g.strokeStyle = rpm > 7600 ? '#ff3b1f' : grd; g.beginPath(); g.arc(cx, cy, rad, a0, ang(rpm)); g.stroke();
  g.fillStyle = '#cfd3da'; g.font = `600 ${13 * u}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k <= 9; k++) {
    const a = ang(k * 1000), ca = Math.cos(a), sa = Math.sin(a);
    g.strokeStyle = k >= 8 ? '#ff4b3a' : 'rgba(255,255,255,.7)'; g.lineWidth = 2 * u;
    g.beginPath(); g.moveTo(cx + ca * (rad - 9 * u), cy + sa * (rad - 9 * u)); g.lineTo(cx + ca * (rad - 17 * u), cy + sa * (rad - 17 * u)); g.stroke();
    g.fillText(k, cx + ca * (rad - 28 * u), cy + sa * (rad - 28 * u));
  }
  // shift lights
  for (let k = 0; k < 10; k++) {
    const on = rpm > 5200 + k * 260, blink = rpm > 7750 && (S.t * 10 | 0) % 2;
    g.fillStyle = !on || blink ? 'rgba(255,255,255,.08)' : k < 4 ? '#35d14f' : k < 7 ? '#ffd21f' : '#ff3b1f';
    g.beginPath(); g.roundRect(cx - 115 * u + k * 23 * u, 12 * u, 18 * u, 7 * u, 3 * u); g.fill();
  }
  // speed + gear
  const kmh = Math.round(Math.abs(me.vf) * 3.6);
  g.fillStyle = '#fff'; g.font = `800 ${64 * u}px "Barlow Condensed",sans-serif`; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  g.fillText(kmh, cx + 22 * u, cy - 26 * u);
  g.fillStyle = '#a9b0bb'; g.font = `600 ${14 * u}px "Barlow Condensed",sans-serif`; g.fillText('km/h', cx + 22 * u, cy - 8 * u);
  g.fillStyle = '#ff6a1a'; g.font = `800 ${54 * u}px "Barlow Condensed",sans-serif`; g.textAlign = 'left';
  g.fillText(me.gear < 0 ? 'R' : me.shift > 0 ? '–' : me.gear, cx + 38 * u, cy - 26 * u);
  g.fillStyle = '#a9b0bb'; g.font = `600 ${14 * u}px "Barlow Condensed",sans-serif`; g.fillText(me.manual ? 'MT' : 'AT', cx + 40 * u, cy - 8 * u);
  // pedals
  const bar = (x, v, col) => { g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, Hh * 0.3, 7 * u, Hh * 0.55); g.fillStyle = col; g.fillRect(x, Hh * 0.3 + Hh * 0.55 * (1 - v), 7 * u, Hh * 0.55 * v); };
  bar(16 * u, me.brk, '#ff3b1f'); bar(W - 23 * u, me.thr, '#35d14f');
}
const lapEl = $('lap'), totalEl = $('total'), posEl = $('pos'), lapnEl = $('lapn'), bestEl = $('best');
$('lapt').textContent = LAPS;

/* ---------------------------------------------------------------- camera */
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let camInit = false;
function updateCamera(dt) {
  if (window.__camOverride) { window.__camOverride(camera, me, H); return; }
  const y = H(me.x, me.z) + 0.06, fx = Math.sin(me.h), fz = Math.cos(me.h);
  const sp = Math.abs(me.vf);
  if (S.cam === 0) {
    // velocity-aware chase: trail behind the direction of travel a little
    const vd = Math.hypot(me.vx, me.vz) > 3 ? Math.atan2(me.vx, me.vz) : me.h;
    let dh = vd - me.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const ch = me.h + dh * 0.35;
    const back = 7.4 + sp * 0.02;
    const want = new THREE.Vector3(me.x - Math.sin(ch) * back, 0, me.z - Math.cos(ch) * back);
    want.y = Math.max(H(want.x, want.z) + 1.2, y + 2.55);
    if (!camInit || camPos.distanceTo(want) > 25) { camPos.copy(want); camInit = true; }
    const k = 1 - Math.exp(-dt * 9);
    camPos.lerp(want, k);
    camLook.set(me.x + fx * 12, y + 0.35, me.z + fz * 12);
    camera.position.copy(camPos);
    camera.fov = lerp(camera.fov, 60 + sp * 0.12, 1 - Math.exp(-dt * 3));
  } else {
    camera.position.set(me.x + fx * 0.3, y + 1.12, me.z + fz * 0.3);
    camLook.set(me.x + fx * 20, y + 0.9, me.z + fz * 20);
    camera.fov = lerp(camera.fov, 66 + sp * 0.1, 1 - Math.exp(-dt * 3));
  }
  // kerb / grass / impact shake
  const rough = (me.surf === 1 ? 0.025 : me.surf === 3 ? 0.05 : 0.003) * clamp(sp / 30, 0, 1) + shakeAmt * 0.25;
  shakeAmt = Math.max(0, shakeAmt - dt * 2.5);
  camera.position.x += (R() - 0.5) * rough; camera.position.y += (R() - 0.5) * rough;
  camera.lookAt(camLook);
  camera.updateProjectionMatrix();
  // mirror: from the roof, looking back
  mirrorCam.position.set(me.x - fx * 2.7, y + 1.35, me.z - fz * 2.7);
  mirrorCam.lookAt(me.x - fx * 40, y + 0.6, me.z - fz * 40);
  // shadow camera follows the player
  sun.target.position.set(me.x + fx * 25, y, me.z + fz * 25);
  sun.position.copy(sun.target.position).addScaledVector(SUN, 250);
}

/* ---------------------------------------------------------------- visuals */
function syncCar(c, dt) {
  const y = H(c.x, c.z) + 0.06, fx = Math.sin(c.h), fz = Math.cos(c.h);
  const hF = H(c.x + fx * 1.4, c.z + fz * 1.4) - H(c.x - fx * 1.4, c.z - fz * 1.4);
  const hR = H(c.x - fz * 0.9, c.z + fx * 0.9) - H(c.x + fz * 0.9, c.z - fx * 0.9);
  c.root.position.set(c.x, y, c.z);
  c.root.rotation.set(-Math.atan2(hF, 2.8), c.h, Math.atan2(hR, 1.8), 'YXZ');
  // body roll / pitch / kerb jitter
  const jit = (c.surf === 1 || c.surf === 3) ? (R() - 0.5) * 0.02 * clamp(Math.abs(c.vf) / 20, 0, 1) : 0;
  c.body.rotation.z = lerp(c.body.rotation.z, clamp(c.ay * 0.0045, -0.05, 0.05), Math.min(1, dt * 8));
  c.body.rotation.x = lerp(c.body.rotation.x, clamp(c.ax * 0.003, -0.035, 0.03), Math.min(1, dt * 8));
  c.body.position.y = jit;
  for (const w of c.wheels) { w.w.rotation.x += w.dir * c.vf / WR * dt; if (w.front) w.pivot.rotation.y = c.steer; }
  if (c.tag) {
    const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, dz);
    const ahead = dx * Math.sin(me.h) + dz * Math.cos(me.h) > 4;
    c.tag.visible = S.phase !== 'title' && ahead && d < 170 && S.cam === 0;
    c.tag.position.set(c.x, y + 2.3 + d * 0.004, c.z);
    const s = clamp(d * 0.03, 1.1, 3.2); c.tag.scale.set(s, s / 2, 1);
  }
}
let lastPos = {};
function updateTags(order) {
  order.forEach((c, p) => { if (c.tag && lastPos[c.num] !== p + 1) { c.tag.material.map = getTag(p + 1); c.tag.material.needsUpdate = true; lastPos[c.num] = p + 1; } });
}

/* ---------------------------------------------------------------- spray */
// mist kicked up by the rear tyres on the wet track (layer 2: kept out of reflections)
const SPRAY_N = IS_TOUCH ? 700 : 1800;
const spray = { pos: new Float32Array(SPRAY_N * 3), col: new Float32Array(SPRAY_N * 4).fill(1), vel: new Float32Array(SPRAY_N * 3), age: new Float32Array(SPRAY_N).fill(9), life: new Float32Array(SPRAY_N).fill(1), str: new Float32Array(SPRAY_N), next: 0 };
const sprayGeo = new THREE.BufferGeometry();
sprayGeo.setAttribute('position', new THREE.BufferAttribute(spray.pos, 3).setUsage(THREE.DynamicDrawUsage));
sprayGeo.setAttribute('color', new THREE.BufferAttribute(spray.col, 4).setUsage(THREE.DynamicDrawUsage));
const sprayMat = new THREE.PointsMaterial({ size: 2.4, vertexColors: true, transparent: true, depthWrite: false, map: canvasTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}) });
sprayMat.color.setRGB(1.5, 1.52, 1.55);
const sprayPts = new THREE.Points(sprayGeo, sprayMat); sprayPts.frustumCulled = false; sprayPts.layers.set(2); scene.add(sprayPts);
for (let k = 0; k < SPRAY_N; k++) spray.col[k * 4 + 3] = 0;
function updateSpray(dt) {
  for (const c of cars) {
    const sp = Math.hypot(c.vx, c.vz); if (sp < 7) continue;
    c.sprayAcc = (c.sprayAcc || 0) + sp * dt * 1.15;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    while (c.sprayAcc >= 1) {
      c.sprayAcc--;
      const k = spray.next; spray.next = (k + 1) % SPRAY_N;
      const side = R() < 0.5 ? 0.8 : -0.8, bz = WHEEL_Z[1] - 0.35 - R() * 0.3;
      const x = c.x + fx * bz + fz * side, z = c.z + fz * bz - fx * side;
      spray.pos[k * 3] = x; spray.pos[k * 3 + 1] = H(x, z) + 0.25; spray.pos[k * 3 + 2] = z;
      spray.vel[k * 3] = c.vx * 0.45 + (R() - 0.5) * 3 + fz * side * 1.5; spray.vel[k * 3 + 1] = 0.6 + R() * 1.8; spray.vel[k * 3 + 2] = c.vz * 0.45 + (R() - 0.5) * 3 - fx * side * 1.5;
      spray.age[k] = 0; spray.life[k] = 0.55 + R() * 0.6; spray.str[k] = clamp(sp / 45, 0.25, 1);
    }
  }
  const drag = Math.exp(-dt * 2.2);
  for (let k = 0; k < SPRAY_N; k++) {
    if (spray.age[k] >= spray.life[k]) { spray.col[k * 4 + 3] = 0; continue; }
    spray.age[k] += dt;
    for (let a = 0; a < 3; a++) { spray.vel[k * 3 + a] *= drag; spray.pos[k * 3 + a] += spray.vel[k * 3 + a] * dt; }
    spray.vel[k * 3 + 1] -= 0.8 * dt;
    const t = Math.min(1, spray.age[k] / spray.life[k]);
    spray.col[k * 4 + 3] = 0.28 * spray.str[k] * Math.min(1, t * 6) * (1 - t);
  }
  sprayGeo.attributes.position.needsUpdate = true; sprayGeo.attributes.color.needsUpdate = true;
}

/* ---------------------------------------------------------------- flow */
const lightsEl = $('lights'), lampEls = [...lightsEl.children];
function setLamps(n, go) {
  lampEls.forEach((l, k) => l.classList.toggle('on', k < n));
  lightsEl.classList.toggle('go', !!go);
  startLamps.forEach((l, k) => { const on = go || k < n; l.material.color.set(go ? 0x053b0f : on ? 0x550505 : 0x220303); l.material.emissive.set(go ? 0x22ff55 : on ? 0xff2010 : 0x000000); });
}
function startRace() {
  $('title').classList.add('hide'); $('result').classList.add('hide');
  placeGrid(); camInit = false;
  S.phase = 'grid'; S.lightT = S.t; S.goAt = 5 + 0.4 + R() * 0.9; S.finOrder = 0; lastPos = {};
  lightsEl.classList.remove('hide'); setLamps(0, false);
  if (!AC) initAudio(); else AC.resume?.();
}
function togglePause() {
  S.paused = !S.paused; $('pause').classList.toggle('hide', !S.paused);
}
$('go').addEventListener('click', startRace);
$('again').addEventListener('click', startRace);
$('resume').addEventListener('click', togglePause);
$('restart').addEventListener('click', () => { togglePause(); startRace(); });

function showResults() {
  S.phase = 'results';
  const order = standings();
  const lead = order[0];
  $('rtitle').innerHTML = `P${order.indexOf(me) + 1} <em style="font-style:normal;color:var(--sig)">/ 12</em>`;
  $('rtable').innerHTML = order.map((c, p) => {
    let t = c.fin ? (p === 0 ? fmt(c.finT) : '+' + (c.finT - lead.finT).toFixed(3)) : 'DNF';
    if (!c.fin) { const est = lead.finT + (LAPS * N - c.prog) * DS / Math.max(c.vf, 25); t = '+' + (est - lead.finT).toFixed(3); }
    return `<tr class="${c === me ? 'me' : ''}"><td>${p + 1}</td><td>${c.name}</td><td style="color:#a9b0bb">${c.model}</td><td>${t}</td></tr>`;
  }).join('') + `<tr><td></td><td colspan="2" style="color:#a9b0bb">あなたのベストラップ</td><td>${fmt(me.best)}</td></tr>`;
  $('result').classList.remove('hide');
}

placeGrid();
for (const c of cars) syncCar(c, 0);
$('load').textContent = '準備完了。音が出ます。';
S.phase = 'title';

/* ---------------------------------------------------------------- loop */
const clock = new THREE.Clock();
let reflT = 0;
let acc = 0;
const FIXED = 1 / 120;
const tmpV = new THREE.Vector4();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!S.paused) {
    S.t += dt;
    // start sequence
    if (S.phase === 'grid') {
      const e = S.t - S.lightT;
      const n = Math.min(5, Math.floor(e - 0.6) + 1);
      if (e < S.goAt) setLamps(Math.max(0, Math.min(5, n)), false);
      else { setLamps(0, true); S.phase = 'race'; S.raceT = 0; showMsg('GO!', 1.2); setTimeout(() => lightsEl.classList.add('hide'), 1200); for (const c of cars) c.lapStart = 0; }
    }
    if (S.phase === 'race' || S.phase === 'done') S.raceT += dt;
    if (S.phase !== 'title') {
      acc += dt;
      while (acc >= FIXED) {
        acc -= FIXED;
        const frozen = S.phase === 'grid';
        // player input
        const st = (K.left ? 1 : 0) - (K.right ? 1 : 0);
        steerSmooth += clamp(st - steerSmooth, -FIXED * 6, FIXED * 6);
        if (S.phase === 'done' || S.phase === 'results') { const [t, b, s] = drive(me, FIXED); me.thr = t * 0.6; me.brk = b; step(me, FIXED, me.thr, b, s, false); }
        else { me.thr = K.gas ? 1 : 0; me.brk = K.brake ? 1 : 0; step(me, FIXED, me.thr, me.brk, steerSmooth, frozen); }
        for (const c of cars) if (c.ai) { const [t, b, s] = drive(c, FIXED); c.thr = t; c.brk = b; step(c, FIXED, t, b, s, frozen); }
        collide();
      }
      // checkpoint log for live gaps
      if (S.phase === 'race' || S.phase === 'done') for (const c of cars) { const g = Math.floor((c.prog + N) / 20); while (c.gLast < g) { c.gLast++; c.gt[c.gLast] = S.raceT; } }
      if (S.phase === 'done' && (S.t - S.endT > 5 && (cars.every((c) => c.fin) || S.t - S.endT > 18))) showResults();
    }
  }
  for (const c of cars) syncCar(c, dt);
  if (!S.paused && S.phase !== 'title') updateSpray(dt);
  updateCamera(dt);
  // HUD
  const order = standings();
  posEl.textContent = order.indexOf(me) + 1;
  lapnEl.textContent = clamp(me.cross, 1, LAPS);
  if (S.t > lapFlash) lapEl.textContent = fmt(S.phase === 'race' ? S.raceT - me.lapStart : S.phase === 'grid' ? 0 : me.finT ? (me.finT - me.lapStart) : 0);
  totalEl.textContent = fmt(S.phase === 'grid' || S.phase === 'title' ? 0 : me.fin ? me.finT : S.raceT);
  bestEl.textContent = 'BEST ' + fmt(me.best);
  if (S.t > boardT) { hudBoard(order); updateTags(order); boardT = S.t + 0.25; }
  msgEl.style.opacity = S.t < S.msgT ? 1 : 0;
  drawMap(); drawDash(); audio();
  // render: main view, then rear-view mirror
  if (S.t - reflT > (IS_TOUCH ? 0.6 : 0.25) || reflT === 0) {
    reflT = S.t || 0.001;
    for (const c of cars) { c.root.visible = false; if (c.tag) c.tag.userData.v = c.tag.visible, c.tag.visible = false; }
    cubeCam.position.set(me.x, H(me.x, me.z) + 1.0, me.z);
    WET.u.uReflOn.value = 0;
    renderer.setScissorTest(false); cubeCam.update(renderer, scene); REFL.needsPMREMUpdate = true;
    for (const c of cars) { c.root.visible = true; if (c.tag) c.tag.visible = c.tag.userData.v; }
  }
  sun.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true;
  renderer.setScissorTest(false);
  renderWet(me.x, me.z);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.render(scene, camera);
  WET.u.uReflOn.value = 0;
  const mr = $('mirror').getBoundingClientRect();
  if (mr.width > 0 && S.cam === 0 && S.phase !== 'title') {
    tmpV.set(mr.left + 2, innerHeight - mr.bottom + 2, mr.width - 4, mr.height - 4);
    renderer.setScissorTest(true); renderer.setScissor(tmpV); renderer.setViewport(tmpV);
    mirrorCam.aspect = tmpV.z / tmpV.w; mirrorCam.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = false;
    renderer.render(scene, mirrorCam);
    renderer.setScissorTest(false);
  }
  $('mirror').style.visibility = S.cam === 0 && S.phase !== 'title' ? 'visible' : 'hidden';
}
// debug hook for automated checks: fast-forward the simulation without rendering
window.__grid = { S, cars, me, sim(sec, ctl) {
  for (let n = 0; n < sec / FIXED; n++) {
    S.t += FIXED; if (S.phase === 'race' || S.phase === 'done') S.raceT += FIXED;
    if (S.phase === 'grid' && S.t - S.lightT > S.goAt) { S.phase = 'race'; S.raceT = 0; }
    const [t, b, st] = ctl ? ctl(me) : drive(me, FIXED); me.thr = t; me.brk = b; step(me, FIXED, t, b, st, S.phase === 'grid');
    for (const c of cars) if (c.ai) { const [t2, b2, s2] = drive(c, FIXED); step(c, FIXED, t2, b2, s2, S.phase === 'grid'); }
    collide();
    if (S.phase === 'race' || S.phase === 'done') for (const c of cars) { const g = Math.floor((c.prog + N) / 20); while (c.gLast < g) { c.gLast++; c.gt[c.gLast] = S.raceT; } }
  }
  return standings().map((c) => [c.name, c.cross, c.fin, +c.finT.toFixed(2), +c.best.toFixed(2), Math.round(c.vf * 3.6), +c.lat.toFixed(1)]);
} };
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); sizeWet(); });
frame();
