import {
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Texture,
} from 'three'
import { createStage, type Stage } from '../../shared/stage'

/**
 * Liquid — a full-screen sheet of liquid chrome.
 *
 * Three passes a frame:
 *  1. ripple sim: a small wave-equation grid (ping-pong float targets). The pointer drags
 *     a drop along its path, so the wake really follows the hand. A third channel keeps
 *     "heat", which fades slowly and is drawn as glowing molten orange.
 *  2. height: domain-warped noise (the slow pour of the metal) plus the ripples, written at
 *     about a third of screen size. The expensive noise never runs at full resolution.
 *  3. shade: full resolution, but cheap. Normals from the height texture, a studio
 *     environment reflected in them, a touch of dispersion, the heat glow, and the
 *     contact "sphere": the whole sheet pulls into a ball around the email button.
 *
 * The page writes `mood` (scrubbed by ScrollTrigger); the scene reads it every frame.
 */

export type Mood = {
  /** pattern scale: >1 shows more, smaller folds */
  zoom: number
  /** 1 = full brightness, lower when panels need calm behind them */
  dim: number
  /** 0…1: the sheet collapses into a sphere */
  sphere: number
  /** speed of the pour */
  flow: number
  /** 0…1: the folds twist into a slow whirlpool around the centre */
  swirl: number
  /** 0…1: the folds comb out into long horizontal satin bands */
  ribbon: number
  /** normal strength multiplier: lower reads calmer behind text */
  bump: number
}

export type LiquidOptions = {
  mood: Mood
  accent: [number, number, number]
  scroll: () => number
  /** Sphere centre and radius in CSS px, read while mood.sphere > 0. */
  sphereAt: () => { x: number; y: number; r: number } | null
  /** A molten curtain band in CSS px (top and bottom edges), or null when none is on screen. */
  curtain: () => { top: number; bottom: number } | null
  /**
   * Text zones in CSS px. Behind each one the metal's highlights are pressed down to `cap`
   * (0…1 in screen values), so text on top stays readable however the metal moves.
   */
  zones?: () => TextZone[]
  /** Light mode: a bright studio and liquid silver instead of dark chrome. Change it live with setLight. */
  light?: boolean
}

export type TextZone = { x0: number; y0: number; x1: number; y1: number; cap: number }

/** The most zones the shader reads in one frame. */
export const MAX_ZONES = 16

export type LiquidScene = {
  invalidate: () => void
  /** Drop a splash at a point in CSS px (e.g. a click). */
  splash: (x: number, y: number, strength?: number) => void
  /** Switch between dark chrome and light liquid silver without restarting the scene. */
  setLight: (light: boolean) => void
  dispose: () => void
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const SIM = /* glsl */ `
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform vec2 uA;
uniform vec2 uB;
uniform float uForce;
uniform float uHeatIn;
uniform float uRad;
uniform float uAspect;
uniform vec4 uDrop;
varying vec2 vUv;

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec4 s = texture2D(uPrev, vUv);
  vec4 n = texture2D(uPrev, vUv + vec2(0.0, uTexel.y));
  vec4 so = texture2D(uPrev, vUv - vec2(0.0, uTexel.y));
  vec4 e = texture2D(uPrev, vUv + vec2(uTexel.x, 0.0));
  vec4 w = texture2D(uPrev, vUv - vec2(uTexel.x, 0.0));

  float next = (n.r + so.r + e.r + w.r) * 0.5 - s.g;
  next *= 0.982;

  vec2 asp = vec2(uAspect, 1.0);
  float d = segDist(vUv * asp, uA * asp, uB * asp);
  float trail = exp(-d * d / (uRad * uRad));
  next += trail * uForce;

  float dd = length((vUv - uDrop.xy) * asp);
  float drop = exp(-dd * dd / (uDrop.w * uDrop.w)) * uDrop.z;
  next += drop;

  // heat spreads a little and cools slowly: the hot wake lingers behind the hand
  float heat = mix(s.b, (n.b + so.b + e.b + w.b) * 0.25, 0.35) * 0.968;
  heat += trail * uHeatIn + abs(drop) * 0.6;

  gl_FragColor = vec4(clamp(next, -4.0, 4.0), s.r, min(heat, 2.5), 1.0);
}
`

const HEIGHT = /* glsl */ `
precision highp float;
uniform sampler2D uSim;
uniform float uTime;
uniform float uAspect;
uniform float uZoom;
uniform float uScroll;
uniform float uStir;
uniform float uIntro;
uniform float uSwirl;
uniform float uRibbon;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return s;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uZoom;
  float t = uTime;
  // whirlpool: the domain turns more near the centre, so the folds spiral inwards
  float rr = length(p);
  float ang = uSwirl * (2.8 / (1.0 + rr * 1.4) + t * 0.25);
  float ca = cos(ang), sa = sin(ang);
  p = mat2(ca, -sa, sa, ca) * p;
  p.y -= uScroll;

  // two levels of domain warp: slow folds that pour into each other
  vec2 q = vec2(fbm(p * 0.9 + vec2(0.0, t * 0.06)), fbm(p * 0.9 + vec2(5.2, 1.3) - vec2(t * 0.05, 0.0)));
  vec2 r = vec2(
    fbm(p + 2.1 * q + vec2(1.7, 9.2) + t * 0.035),
    fbm(p + 2.1 * q + vec2(8.3, 2.8) - t * 0.03)
  );
  float h = fbm(p * 0.75 + 2.4 * r + vec2(0.0, uStir));
  // long sinuous ribbons on top, the look of poured chrome
  h += 0.22 * sin(p.x * 1.3 + r.y * 4.0 + t * 0.2) * sin(p.y * 1.1 - r.x * 3.5 - t * 0.15);
  // satin: the same metal combed into long bands that drift sideways
  float band = 0.5 + 0.5 * sin(p.y * 4.2 + r.x * 2.2 + sin(p.x * 0.7 - t * 0.4) * 1.3);
  h = mix(h, band * 0.85 + h * 0.25, uRibbon);
  h *= mix(0.25, 1.0, uIntro);

  vec4 s = texture2D(uSim, vUv);
  h += s.r * 0.09;

  gl_FragColor = vec4(h, s.b, 0.0, 1.0);
}
`

const SHADE = /* glsl */ `
precision highp float;
uniform sampler2D uH;
uniform vec2 uHTexel;
uniform vec2 uRes;
uniform float uBump;
uniform vec3 uAccent;
uniform float uDim;
uniform float uSphere;
uniform vec3 uSph;
uniform float uIntro;
uniform float uTime;
uniform vec3 uCur;
uniform vec4 uZ[${MAX_ZONES}];
uniform float uZc[${MAX_ZONES}];
uniform int uZn;
uniform float uLight;
varying vec2 vUv;

// light mode: the paper colour of the page (#f1f1ef) in the linear, pre-tonemap space below
const vec3 PAPER = vec3(1.28, 1.28, 1.26);

// a dark studio: an overhead softbox, a horizon line, two strip lights, a warm floor bounce
vec3 envDark(vec3 r) {
  float y = r.y;
  float x = r.x;
  vec3 c = vec3(0.018, 0.019, 0.022);
  // sky gradient
  c += vec3(0.42, 0.44, 0.48) * smoothstep(-0.1, 0.65, y);
  // sharp horizon: bright band with a black gap under it, the tell of chrome
  c += vec3(1.25) * smoothstep(0.035, 0.0, abs(y - 0.12)) ;
  c *= mix(0.12, 1.0, smoothstep(0.02, 0.09, abs(y - 0.03)));
  // overhead softbox
  c += vec3(1.6, 1.58, 1.52) * smoothstep(0.06, 0.0, abs(y - 0.5) - 0.12) * smoothstep(0.08, 0.0, abs(x + 0.1) - 0.45);
  // two vertical strips
  c += vec3(1.0, 1.02, 1.06) * smoothstep(0.03, 0.0, abs(x - 0.62) - 0.04) * smoothstep(-0.5, -0.2, y) * 1.4;
  c += vec3(0.9) * smoothstep(0.03, 0.0, abs(x + 0.7) - 0.025) * smoothstep(-0.6, -0.1, y);
  // floor: dark with a warm bounce from the accent
  c = mix(c, vec3(0.012), smoothstep(0.0, -0.35, y) * 0.9);
  c += uAccent * pow(max(-y * 0.9 + x * 0.35 - 0.25, 0.0), 2.0) * 1.1;
  return c;
}

// a bright white studio for liquid silver: a pale cyc, one dark horizon line, black flags
// (instead of strip lights) that draw the contours, and a soft grey floor with the warm bounce
vec3 envLight(vec3 r) {
  float y = r.y;
  float x = r.x;
  vec3 c = vec3(0.54, 0.55, 0.58);
  c += vec3(0.86, 0.87, 0.88) * smoothstep(-0.1, 0.65, y);
  // horizon: a thin dark line, the tell of polished metal on a light set
  c *= mix(0.16, 1.0, smoothstep(0.0, 0.07, abs(y - 0.1)));
  // overhead softbox
  c += vec3(0.85, 0.85, 0.83) * smoothstep(0.06, 0.0, abs(y - 0.5) - 0.12) * smoothstep(0.08, 0.0, abs(x + 0.1) - 0.45);
  // two black flags
  c *= 1.0 - 0.86 * smoothstep(0.03, 0.0, abs(x - 0.62) - 0.04) * smoothstep(-0.5, -0.2, y);
  c *= 1.0 - 0.66 * smoothstep(0.03, 0.0, abs(x + 0.7) - 0.025) * smoothstep(-0.6, -0.1, y);
  // floor: soft grey, a cool tint, the accent bouncing off it
  c = mix(c, vec3(0.36, 0.37, 0.4), smoothstep(0.0, -0.35, y) * 0.8);
  c += uAccent * pow(max(-y * 0.9 + x * 0.35 - 0.25, 0.0), 2.0) * 0.9;
  return c;
}

vec3 env(vec3 r) {
  return uLight > 0.5 ? envLight(r) : envDark(r);
}

vec3 heatRamp(float h) {
  vec3 deep = uAccent * vec3(0.9, 0.35, 0.2);
  vec3 hot = uAccent;
  vec3 white = vec3(1.0, 0.92, 0.75);
  return mix(mix(deep, hot, smoothstep(0.0, 0.5, h)), white, smoothstep(0.7, 1.6, h));
}

void main() {
  vec2 tx = uHTexel;
  float hl = texture2D(uH, vUv - vec2(tx.x, 0.0)).r;
  float hr = texture2D(uH, vUv + vec2(tx.x, 0.0)).r;
  float hd = texture2D(uH, vUv - vec2(0.0, tx.y)).r;
  float hu = texture2D(uH, vUv + vec2(0.0, tx.y)).r;
  vec4 c0 = texture2D(uH, vUv);
  vec2 g = vec2(hr - hl, hu - hd) * uBump;

  vec3 n = normalize(vec3(-g, 1.0));

  // contact: the sheet contracts into a sphere around the button
  float e = smoothstep(0.0, 1.0, uSphere);
  vec2 frag = vUv * uRes;
  float R = mix(length(uRes) * 1.15, uSph.z, e);
  vec2 d = (frag - uSph.xy) / R;
  float wob = (c0.r - 0.5) * 0.12 * e;
  float len = length(d) + wob;
  float aa = 1.5 / R;
  float inside = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, len);
  vec2 dc = d / max(len, 1e-4) * min(len, 0.999);
  vec3 ns = vec3(dc, sqrt(max(0.0, 1.0 - dot(dc, dc))));
  ns = normalize(ns + vec3(-g * 0.22, 0.0));
  n = normalize(mix(n, ns, e));

  vec3 rd = normalize(vec3((vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 0.18, -1.0));
  // slight dispersion at steep slopes: red and blue catch the light a hair apart
  vec3 nr = normalize(n + vec3(g * 0.06, 0.0));
  vec3 nb = normalize(n - vec3(g * 0.06, 0.0));
  vec3 col;
  col.r = env(reflect(rd, nr)).r;
  col.g = env(reflect(rd, n)).g;
  col.b = env(reflect(rd, nb)).b;

  float fres = pow(1.0 - max(n.z, 0.0), 2.0);
  col += vec3(0.08) * fres;

  // molten wake
  float heat = c0.g;
  col = mix(col, col * 0.4 + heatRamp(heat) * (0.6 + fres * 1.6), smoothstep(0.02, 0.9, heat) * 0.85);

  // dark: dim towards black · light: calm towards the paper
  col = uLight > 0.5 ? mix(PAPER, col, uDim) : col * uDim;

  // curtain: a band of molten metal that sweeps over the screen between chapters
  if (uCur.z > 0.5) {
    vec2 fr = vUv * uRes;
    float wv = (c0.r - 0.5) * 70.0 + sin(fr.x * 0.011 + uTime * 1.4) * 16.0 + sin(fr.x * 0.031 - uTime * 2.1) * 6.0;
    float lo = fr.y - (uCur.x - wv);
    float hi = (uCur.y + wv) - fr.y;
    float inB = smoothstep(-1.5, 1.5, lo) * smoothstep(-1.5, 1.5, hi);
    // on the white set the metal is bright everywhere: read its folds at about half strength
    float lum = uLight > 0.5 ? dot(col, vec3(0.333)) * 0.5 : dot(col, vec3(0.333)) / max(uDim, 0.2);
    float hi2 = smoothstep(0.7, 1.35, lum + fres * 0.9);
    // the accent is given in sRGB; the shade works in linear light, so convert it first
    vec3 accLin = pow(uAccent, vec3(2.2));
    vec3 molten = mix(accLin * (0.85 + lum * 0.7), vec3(1.0, 0.72, 0.45), hi2);
    col = mix(col, molten, inB);
    // bright meniscus at both edges
    float edge = exp(-abs(lo) * 0.22) + exp(-abs(hi) * 0.22);
    col += vec3(1.0, 0.75, 0.5) * edge * 0.55 * step(-6.0, min(lo, hi) + 6.0);
  }

  // outside the sphere: a dark room with a warm rim light on the ball
  if (e > 0.001) {
    float rim = exp(-abs(len - 1.0) * 26.0) * e;
    vec3 room = uLight > 0.5
      ? PAPER * (0.97 - 0.05 * exp(-len * 1.4)) + uAccent * 0.06 * exp(-len * 1.2)
      : vec3(0.02, 0.02, 0.024) + uAccent * 0.05 * exp(-len * 1.2);
    vec3 inner = col * mix(1.0, 1.25, e);
    col = mix(room, inner, inside);
    col += uAccent * rim * 0.55;
  }

  // intro: the metal lights up from the bottom
  float lit = smoothstep(0.0, 1.0, uIntro * 1.4 - (1.0 - vUv.y) * 0.4);
  col = uLight > 0.5 ? mix(PAPER, col, lit) : col * lit;

  // soft vignette (much lighter on the white set, where a dark rim would read as dirt)
  vec2 v = vUv - 0.5;
  col *= 1.0 - dot(v, v) * mix(0.55, 0.2, uLight);

  col = col / (1.0 + col * 0.35);
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));

  // text zones: under text the metal is shaded down so its brightest highlight is cap, with a
  // wide soft edge, so it still moves but never gets bright enough to swallow the letters
  float cap = 1.0;
  vec2 fp = vUv * uRes;
  for (int i = 0; i < ${MAX_ZONES}; i++) {
    if (i >= uZn) break;
    vec4 z = uZ[i];
    vec2 hc = (z.zw - z.xy) * 0.5;
    vec2 q = abs(fp - (z.xy + hc)) - hc;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float k = 1.0 - smoothstep(0.0, 90.0, sd);
    cap = min(cap, mix(1.0, uZc[i], k));
  }
  // dark: a plain multiply reads as shade on the metal (a flat ceiling would read as grey fog)
  // light: the mirror of it, a screen that frosts the silver so dark ink always sits on pale metal
  // (graphite ink holds contrast on a darker floor than white ink needs, so the silver may show more)
  col = uLight > 0.5 ? 1.0 - (1.0 - col) * min(cap * 1.25, 1.0) : col * cap;
  gl_FragColor = vec4(col, 1.0);
}
`

const quad = () => new PlaneGeometry(2, 2)

export function createLiquidScene(canvas: HTMLCanvasElement, opts: LiquidOptions): LiquidScene | null {
  const small = () => window.innerWidth < 700
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

  const simMat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: SIM,
    uniforms: {
      uPrev: { value: null as Texture | null },
      uTexel: { value: new Vector2() },
      uA: { value: new Vector2(-1, -1) },
      uB: { value: new Vector2(-1, -1) },
      uForce: { value: 0 },
      uHeatIn: { value: 0 },
      uRad: { value: 0.02 },
      uAspect: { value: 1 },
      uDrop: { value: new Vector4(0, 0, 0, 0.05) },
    },
    depthTest: false,
    depthWrite: false,
  })

  const heightMat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: HEIGHT,
    uniforms: {
      uSim: { value: null as Texture | null },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uZoom: { value: 1.6 },
      uScroll: { value: 0 },
      uStir: { value: 0 },
      uIntro: { value: 0 },
      uSwirl: { value: 0 },
      uRibbon: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  })

  const shadeMat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: SHADE,
    uniforms: {
      uH: { value: null as Texture | null },
      uHTexel: { value: new Vector2() },
      uRes: { value: new Vector2(1, 1) },
      uBump: { value: 18 },
      uAccent: { value: new Vector3(...opts.accent) },
      uDim: { value: 1 },
      uSphere: { value: 0 },
      uSph: { value: new Vector3(0, 0, 100) },
      uIntro: { value: 0 },
      uTime: { value: 0 },
      uCur: { value: new Vector3(0, 0, 0) },
      uZ: { value: Array.from({ length: MAX_ZONES }, () => new Vector4()) },
      uZc: { value: new Array<number>(MAX_ZONES).fill(1) },
      uZn: { value: 0 },
      uLight: { value: opts.light ? 1 : 0 },
    },
    depthTest: false,
    depthWrite: false,
  })

  const mk = (m: ShaderMaterial) => {
    const s = new Scene()
    s.add(new Mesh(quad(), m))
    return s
  }
  const simScene = mk(simMat)
  const heightScene = mk(heightMat)
  const shadeScene = mk(shadeMat)

  let simA: WebGLRenderTarget | null = null
  let simB: WebGLRenderTarget | null = null
  let heightRT: WebGLRenderTarget | null = null

  const makeRT = (w: number, h: number) =>
    new WebGLRenderTarget(w, h, {
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    })

  const sizeTargets = (w: number, h: number) => {
    const simW = small() ? 150 : 240
    const simH = Math.max(8, Math.round((simW * h) / w))
    const hDiv = small() ? 3.2 : 2.6
    const hw = Math.max(8, Math.round(w / hDiv))
    const hh = Math.max(8, Math.round(h / hDiv))
    if (!simA || simA.width !== simW || simA.height !== simH) {
      simA?.dispose()
      simB?.dispose()
      simA = makeRT(simW, simH)
      simB = makeRT(simW, simH)
      clearSims = true
    }
    if (!heightRT || heightRT.width !== hw || heightRT.height !== hh) {
      heightRT?.dispose()
      heightRT = makeRT(hw, hh)
    }
    simMat.uniforms.uTexel.value.set(1 / simW, 1 / simH)
    simMat.uniforms.uAspect.value = w / h
    heightMat.uniforms.uAspect.value = w / h
    shadeMat.uniforms.uHTexel.value.set(1 / hw, 1 / hh)
    shadeMat.uniforms.uRes.value.set(w, h)
    // steeper normals on phones (smaller texture, same look)
    bumpBase = small() ? 14 : 18
  }
  let clearSims = true
  let bumpBase = 18

  // pointer: a segment from the last sample to this one, so fast moves leave a continuous wake
  const ptr = { x: -1, y: -1, px: -1, py: -1, speed: 0, last: 0, active: false }
  const toUv = (x: number, y: number) => [x / Math.max(1, window.innerWidth), 1 - y / Math.max(1, window.innerHeight)] as const
  const onMove = (x: number, y: number) => {
    const [u, v] = toUv(x, y)
    if (!ptr.active) {
      ptr.px = u
      ptr.py = v
    }
    ptr.x = u
    ptr.y = v
    ptr.active = true
    ptr.last = performance.now()
  }
  const pm = (e: PointerEvent) => onMove(e.clientX, e.clientY)
  const tm = (e: TouchEvent) => {
    const t = e.touches[0]
    if (t) onMove(t.clientX, t.clientY)
  }
  const pdown = (e: PointerEvent) => splash(e.clientX, e.clientY, 1.4)
  window.addEventListener('pointermove', pm, { passive: true })
  window.addEventListener('pointerdown', pdown, { passive: true })
  window.addEventListener('touchmove', tm, { passive: true })

  let pendingDrop: [number, number, number] | null = null
  const splash = (x: number, y: number, strength = 1) => {
    const [u, v] = toUv(x, y)
    pendingDrop = [u, v, strength]
  }

  let intro = 0
  let introDone = false
  let lastScroll = opts.scroll()
  let stir = 0
  let stirV = 0
  let nextDrip = 1.2
  let simTime = 0

  const step = (renderer: Stage['renderer'], dt: number, animate: boolean) => {
    if (!simA || !simB || !heightRT) return
    if (clearSims) {
      renderer.setRenderTarget(simA)
      renderer.setClearColor(0x000000, 0)
      renderer.clear()
      renderer.setRenderTarget(simB)
      renderer.clear()
      clearSims = false
    }
    const u = simMat.uniforms
    if (animate) {
      // pointer trail
      const now = performance.now()
      const moving = ptr.active && now - ptr.last < 80
      const dx = (ptr.x - ptr.px) * (window.innerWidth / window.innerHeight)
      const dy = ptr.y - ptr.py
      const dist = Math.hypot(dx, dy)
      ptr.speed = ptr.speed * 0.8 + (dist / Math.max(dt, 1 / 240)) * 0.2
      if (moving && dist > 0.0005) {
        u.uA.value.set(ptr.px, ptr.py)
        u.uB.value.set(ptr.x, ptr.y)
        u.uForce.value = Math.min(0.9, 0.12 + ptr.speed * 0.25)
        u.uHeatIn.value = Math.min(0.55, 0.05 + ptr.speed * 0.12)
      } else {
        u.uForce.value = 0
        u.uHeatIn.value = 0
      }
      u.uRad.value = small() ? 0.03 : 0.022
      ptr.px = ptr.x
      ptr.py = ptr.y

      // idle drips keep the surface alive on phones and when the hand rests
      simTime += dt
      const d = u.uDrop.value as Vector4
      d.z = 0
      if (pendingDrop) {
        ;[d.x, d.y, d.z] = pendingDrop
        d.w = 0.03
        pendingDrop = null
      } else if (simTime > nextDrip && now - ptr.last > 1500) {
        d.x = 0.15 + Math.random() * 0.7
        d.y = 0.2 + Math.random() * 0.65
        d.z = 0.5
        d.w = 0.022
        nextDrip = simTime + 1.6 + Math.random() * 2.2
      }

      u.uPrev.value = simA.texture
      renderer.setRenderTarget(simB)
      renderer.render(simScene, camera)
      ;[simA, simB] = [simB, simA]
    }

    const hu = heightMat.uniforms
    hu.uSim.value = simA.texture
    renderer.setRenderTarget(heightRT)
    renderer.render(heightScene, camera)
  }

  let stage: Stage | null = null
  stage = createStage(
    canvas,
    (f) => {
      const r = stage?.renderer
      if (!r) return
      const m = opts.mood
      const animate = !f.still
      if (animate && !introDone) {
        intro = Math.min(1, intro + f.dt / 2.4)
        if (intro >= 1) introDone = true
      } else if (!animate) intro = 1

      const y = opts.scroll()
      const vh = Math.max(1, window.innerHeight)
      if (animate) {
        // scroll speed stirs the metal; it settles back on its own
        const v = (y - lastScroll) / vh
        stirV = stirV * 0.86 + v * 0.9
        stir += stirV
      }
      lastScroll = y

      const hu = heightMat.uniforms
      hu.uTime.value = f.still ? 14 : f.time * m.flow + 14
      hu.uZoom.value = m.zoom
      hu.uScroll.value = (y / vh) * 0.12
      hu.uStir.value = stir * 0.6
      hu.uIntro.value = intro
      hu.uSwirl.value = m.swirl
      hu.uRibbon.value = m.ribbon

      const su = shadeMat.uniforms
      su.uDim.value = m.dim
      su.uSphere.value = m.sphere
      su.uIntro.value = intro
      su.uTime.value = f.time
      su.uBump.value = bumpBase * m.bump
      const c = opts.curtain()
      if (c && c.bottom > 0 && c.top < f.height) su.uCur.value.set(f.height - c.bottom, f.height - c.top, 1)
      else su.uCur.value.z = 0
      const zs = opts.zones?.() ?? []
      const n = Math.min(zs.length, MAX_ZONES)
      for (let i = 0; i < n; i++) {
        const z = zs[i]
        // CSS y runs down; GL y runs up
        ;(su.uZ.value as Vector4[])[i].set(z.x0, f.height - z.y1, z.x1, f.height - z.y0)
        ;(su.uZc.value as number[])[i] = z.cap
      }
      su.uZn.value = n
      if (m.sphere > 0.001) {
        const s = opts.sphereAt()
        if (s) su.uSph.value.set(s.x, f.height - s.y, s.r)
      }

      step(r, f.dt, animate)
      su.uH.value = heightRT?.texture ?? null
      r.setRenderTarget(null)
      r.render(shadeScene, camera)
    },
    {
      renderer: { antialias: false, alpha: false, powerPreference: 'high-performance' },
      onResize: (w, h) => sizeTargets(w, h),
    },
  )
  if (!stage) return null
  const st: Stage = stage

  // the ripple grid needs float colour targets (WebGL2 + EXT_color_buffer_float/half_float)
  const r = st.renderer
  const ok = r.capabilities.isWebGL2 && (r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'))
  if (!ok) {
    st.dispose()
    return null
  }
  sizeTargets(st.width(), st.height())
  // a first splash as the metal pours in
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.setTimeout(() => splash(window.innerWidth * 0.5, window.innerHeight * 0.45, 2.2), 450)
  }
  st.invalidate()

  return {
    invalidate: () => st.invalidate(),
    splash,
    setLight: (light: boolean) => {
      shadeMat.uniforms.uLight.value = light ? 1 : 0
      st.invalidate()
    },
    dispose: () => {
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerdown', pdown)
      window.removeEventListener('touchmove', tm)
      st.dispose()
      simA?.dispose()
      simB?.dispose()
      heightRT?.dispose()
      simMat.dispose()
      heightMat.dispose()
      shadeMat.dispose()
      for (const s of [simScene, heightScene, shadeScene]) s.traverse((o) => (o as Mesh).geometry?.dispose())
    },
  }
}
