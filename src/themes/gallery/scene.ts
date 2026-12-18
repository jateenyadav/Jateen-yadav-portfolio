import {
  BackSide,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  VideoTexture,
} from 'three'
import { createStage, type Stage } from '../../shared/stage'

/**
 * The exhibition hall: one three.js scene, a rotunda with bone plaster walls. The project demos hang
 * on the curved wall as screens in thin black frames; a framed portrait hangs on the title wall.
 * Scroll walks the camera from work to work along the curve (it dwells at each one, steps back a
 * little while it walks and looks ahead), the screens bend with scroll speed and split into RGB when
 * you scroll fast. Light is drawn in the shaders: a wall-washer scallop over every work, a soft pool
 * around it, its drop shadow, and the colour of each work spilling on the polished floor.
 * Hover a work and its light comes up; click and the camera flies to it.
 */

export type HallWork = { title: string; image?: string; video?: string }

export type LabelFrame = {
  /** p: where the walk is, -1 = title wall, 0..n-1 = the works */
  p: number
  /** 0..1 how far the camera has flown to a work (detail open) */
  focus: number
  /** 0..1 the dolly-in after the preloader */
  intro: number
  /** per work: screen position of its wall label and whether it sits below the work (narrow screens) */
  labels: { x: number; y: number; alpha: number; below: boolean }[]
}

export type HallApi = {
  /** raw walk position, -1 (title wall) .. n-1 (last work) */
  setWalk: (p: number) => void
  /** fly to a work (detail open) or back to the walk; panel = share of the viewport width the panel covers */
  focus: (i: number | null, panel?: number) => void
  /** the dolly-in after the preloader */
  intro: (duration?: number) => void
  /** light (white cube) or dark (the gallery at night): swaps the room's colours live */
  setMode: (mode: 'light' | 'dark') => void
  dispose: () => void
}

type Opts = {
  canvas: HTMLCanvasElement
  /** element that receives pointer events (the stage under the HTML overlays) */
  host: HTMLElement
  works: HallWork[]
  portrait: string
  getVelocity: () => number
  onHover: (i: number | null) => void
  onSelect: (i: number) => void
  onFrame: (f: LabelFrame) => void
  /** touch / small GPU: only the work in front of you plays its video */
  lite: boolean
}

const R = 15 // wall radius
const WALL_H = 7.2
const EYE = 1.62
const WY = 1.72 // centre height of the works
const WW = 4.2 // work width (16:9)
const WH = (WW * 9) / 16
const GAP = 0.46 // wall angle between two works (≈ 6.9 units of wall)
const TITLE = -0.66 // wall angle of the title wall
const FOV = 38
const TAN = Math.tan(((FOV / 2) * Math.PI) / 180)
const PW = 1.46 // portrait print

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)

/* ------------------------------------------------------------------ shaders */

const WALL_VERT = `varying vec3 vPos; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

// entries: x = wall angle, y = centre height, z = half width, w = half height (frame included)
const COMMON = `
#define COUNT __COUNT__
uniform vec4 uItems[COUNT];
uniform float uLight[COUNT];
uniform vec3 uCam;
uniform float uR;
uniform float uNight;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
`

const WALL_FRAG = `precision highp float;
varying vec3 vPos;
${COMMON}
uniform float uTop;
void main(){
  float th = atan(vPos.x, -vPos.z);
  float s = th * uR;
  float y = vPos.y;
  // night: charcoal plaster, the wall-washers read as warm pools in the dark
  vec3 plaster = mix(vec3(0.835, 0.827, 0.800), vec3(0.098, 0.096, 0.091), uNight);
  vec3 warm = mix(vec3(1.0, 0.955, 0.875), vec3(1.0, 0.9, 0.76), uNight);
  float lit = 0.0;
  float shade = 0.0;
  for (int i = 0; i < COUNT; i++) {
    vec4 it = uItems[i];
    float ds = s - it.x * uR;
    // wall-washer scallop: a soft cone from the ceiling track that opens as it falls
    float fall = clamp((uTop - y) / uTop, 0.0, 1.0);
    float wdt = 0.55 + 3.4 * fall;
    float scallop = exp(-(ds * ds) / (wdt * wdt)) * smoothstep(0.02, 0.2, fall) * (1.05 - 0.75 * fall);
    vec2 q = vec2(ds, y - it.y);
    vec2 k = q * vec2(0.36, 0.5);
    float pool = exp(-dot(k, k));
    lit += (scallop * 0.62 + pool * 0.55) * uLight[i];
    // drop shadow of the frame (light from above)
    float sd = sdBox(q - vec2(0.0, -0.13), vec2(it.z, it.w));
    shade += (1.0 - smoothstep(-0.04, 0.42, sd)) * 0.2;
  }
  vec3 col = plaster + warm * lit * mix(0.21, 0.17, uNight);
  col *= 1.0 - min(shade, 0.35);
  // contact shade near the floor, the shadow gap at the top
  col *= mix(0.9, 1.0, smoothstep(0.0, 0.9, y));
  col *= mix(0.72, 1.0, smoothstep(uTop + 0.02, uTop - 0.25, y));
  // a slim skirting
  col = mix(col, mix(vec3(0.74, 0.72, 0.68), vec3(0.05, 0.05, 0.047), uNight), step(y, 0.08));
  float dist = length(vPos - uCam);
  col = mix(col, mix(vec3(0.86, 0.85, 0.82), vec3(0.06, 0.06, 0.056), uNight), smoothstep(9.0, 26.0, dist) * 0.55);
  col += (hash(vPos.xy * 97.0 + vPos.z) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`

const FLOOR_FRAG = `precision highp float;
varying vec3 vPos;
${COMMON}
uniform vec3 uTint[COUNT];
void main(){
  float r = length(vPos.xz);
  float th = atan(vPos.x, -vPos.z);
  float near = max(uR - r, 0.0);
  vec3 col = mix(vec3(0.70, 0.68, 0.64), vec3(0.068, 0.066, 0.062), uNight);
  col *= mix(0.83, 1.0, smoothstep(uR * 0.15, uR, r));
  vec3 warm = mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.9, 0.76), uNight);
  for (int i = 0; i < COUNT; i++) {
    vec4 it = uItems[i];
    float ds = (th - it.x) * uR;
    float pool = exp(-(ds * ds) / (it.z * it.z * 2.2)) * exp(-(near * near) / 3.2);
    col += warm * pool * mix(0.1, 0.13, uNight) * uLight[i];
    // the work's own colour, smeared on the polished floor in front of it
    float streak = (1.0 - smoothstep(it.z * 0.55, it.z * 1.05, abs(ds))) * smoothstep(0.08, 0.7, near) * exp(-near * 0.55);
    col = mix(col, uTint[i] * mix(1.0, 0.55, uNight), streak * mix(0.28, 0.34, uNight));
  }
  col *= 1.0 - 0.22 * exp(-near * 7.0);
  float dist = length(vPos - uCam);
  col = mix(col, mix(vec3(0.80, 0.79, 0.76), vec3(0.05, 0.05, 0.047), uNight), smoothstep(8.0, 24.0, dist) * 0.5);
  col += (hash(vPos.xz * 61.0) - 0.5) * 0.014;
  gl_FragColor = vec4(col, 1.0);
}`

const CEIL_FRAG = `precision highp float;
varying vec3 vPos;
uniform float uR;
uniform float uNight;
void main(){
  float r = length(vPos.xz);
  vec3 col = mix(vec3(0.80, 0.79, 0.76), vec3(0.045, 0.045, 0.043), uNight);
  float track = 1.0 - smoothstep(0.03, 0.07, abs(r - (uR - 1.5)));
  col = mix(col, mix(vec3(0.16), vec3(0.11, 0.105, 0.1), uNight), track * 0.85);
  col *= mix(0.9, 1.0, smoothstep(0.0, uR, r));
  gl_FragColor = vec4(col, 1.0);
}`

// a work (or its frame / mat): bends along x to follow the wall, more with scroll speed
const WORK_VERT = `
uniform float uBend;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 p = position;
  p.z += p.x * p.x * uBend;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`

const WORK_FRAG = `precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform float uHas;
uniform float uSplit;
uniform float uLight;
uniform float uSolid;
uniform vec3 uColor;
uniform vec2 uCover;
void main(){
  if (uSolid > 0.5) {
    gl_FragColor = vec4(uColor * (0.92 + 0.12 * (uLight - 1.0)), 1.0);
    return;
  }
  vec2 uv = (vUv - 0.5) * uCover + 0.5;
  vec3 col;
  if (uHas > 0.5) {
    float r = texture2D(uMap, uv + vec2(uSplit, 0.0)).r;
    vec2 gb = texture2D(uMap, uv).gb;
    float b = texture2D(uMap, uv - vec2(uSplit, 0.0)).b;
    col = vec3(r, gb.x, b);
  } else {
    col = vec3(0.13, 0.13, 0.12);
  }
  // the screen catches the spotlight: a little brighter when lit, a faint sheen across the top
  col *= 0.9 + 0.14 * (uLight - 1.0) + 0.06;
  col += smoothstep(0.55, 1.0, vUv.y) * 0.025;
  gl_FragColor = vec4(col, 1.0);
}`

/* ------------------------------------------------------------------ helpers */

/** Average colour of an image, for the floor tint. */
function averageColour(img: HTMLImageElement): [number, number, number] {
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 8
    const g = c.getContext('2d')
    if (!g) return [0.5, 0.5, 0.5]
    g.drawImage(img, 0, 0, 8, 8)
    const d = g.getImageData(0, 0, 8, 8).data
    let r = 0
    let gg = 0
    let b = 0
    for (let i = 0; i < d.length; i += 4) {
      r += d[i]
      gg += d[i + 1]
      b += d[i + 2]
    }
    const n = d.length / 4
    return [r / n / 255, gg / n / 255, b / n / 255]
  } catch {
    return [0.5, 0.5, 0.5]
  }
}

type Framing = { d: number; delta: number; lookY: number; wide: boolean; viewW: number }

function framing(aspect: number): Framing {
  const wide = aspect >= 1.42
  const frac = wide ? 0.47 : 0.58
  const viewW = WW / frac
  let d = viewW / (2 * TAN * aspect)
  // never so far back that the work looks small on a very wide screen
  d = Math.min(d, 9.2)
  const vw = 2 * d * TAN * aspect
  const delta = wide ? (0.155 * vw) / R : 0
  const viewH = 2 * d * TAN
  const lookY = wide ? WY + 0.06 : WY - viewH * 0.15
  return { d, delta, lookY, wide, viewW: vw }
}

/* ------------------------------------------------------------------ scene */

export function createHall(o: Opts): HallApi | null {
  const n = o.works.length
  const count = n + 1 // the portrait, then the works
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 80)

  let aspect = 1.6
  let fr = framing(aspect)
  const stageRef: { s: Stage | null } = { s: null }

  // where the portrait hangs: right of centre on the title wall
  const portraitAngle = () => TITLE + (0.2 * fr.viewW) / R
  const workAngle = (i: number) => i * GAP

  /* ---- shared uniforms */
  // vec4 per hung item, flat: angle, centre height, half width, half height (frame included)
  const items = new Float32Array(count * 4)
  const setItem = (k: number, angle: number, y: number, hw: number, hh: number) => items.set([angle, y, hw, hh], k * 4)
  const light = new Float32Array(count).fill(1)
  const tint = Array.from({ length: count }, () => new Vector3(0.6, 0.58, 0.55))
  const cam = new Vector3()
  const night = { value: 0 }
  const common = {
    uItems: { value: items },
    uLight: { value: light },
    uCam: { value: cam },
    uR: { value: R },
    uNight: night,
  }

  const wallMat = new ShaderMaterial({
    vertexShader: WALL_VERT,
    fragmentShader: WALL_FRAG.replace('__COUNT__', String(count)),
    uniforms: { ...common, uTop: { value: WALL_H } },
    side: BackSide,
  })
  const wall = new Mesh(new CylinderGeometry(R, R, WALL_H, 240, 1, true), wallMat)
  wall.position.y = WALL_H / 2
  scene.add(wall)

  const floorMat = new ShaderMaterial({
    vertexShader: WALL_VERT,
    fragmentShader: FLOOR_FRAG.replace('__COUNT__', String(count)),
    uniforms: { ...common, uTint: { value: tint } },
  })
  const floor = new Mesh(new CircleGeometry(R, 160), floorMat)
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  const ceilMat = new ShaderMaterial({ vertexShader: WALL_VERT, fragmentShader: CEIL_FRAG, uniforms: { uR: { value: R }, uNight: night }, side: DoubleSide })
  const ceil = new Mesh(new CircleGeometry(R, 160), ceilMat)
  ceil.rotation.x = Math.PI / 2
  ceil.position.y = WALL_H
  scene.add(ceil)

  /* ---- the works */
  const loader = new TextureLoader()
  const geoWork = new PlaneGeometry(WW, WH, 40, 1)
  const geoFrame = new PlaneGeometry(WW + 0.14, WH + 0.14, 40, 1)
  const fixtureGeo = new CylinderGeometry(0.08, 0.12, 0.34, 18)
  const fixtureMat = new MeshBasicMaterial({ color: 0x262624 })
  const textures: Texture[] = []
  const materials: ShaderMaterial[] = [wallMat, floorMat, ceilMat]

  const makeMat = (solid: boolean, color: [number, number, number], cover: [number, number] = [1, 1]) => {
    const m = new ShaderMaterial({
      vertexShader: WORK_VERT,
      fragmentShader: WORK_FRAG,
      uniforms: {
        uMap: { value: null as Texture | null },
        uHas: { value: 0 },
        uSplit: { value: 0 },
        uLight: { value: 1 },
        uSolid: { value: solid ? 1 : 0 },
        uColor: { value: new Vector3(...color) },
        uCover: { value: new Vector2(...cover) },
        uBend: { value: 1 / (2 * R) },
      },
    })
    materials.push(m)
    return m
  }

  /** hang a group facing the centre at a wall angle */
  const hang = (g: Group, angle: number, y: number, inset = 0.07) => {
    const r = R - inset
    g.position.set(r * Math.sin(angle), y, -r * Math.cos(angle))
    g.rotation.y = -angle
  }

  type Work = { group: Group; screen: Mesh; mat: ShaderMaterial; frameMat: ShaderMaterial; video: HTMLVideoElement | null; vtex: VideoTexture | null; playing: boolean; ready: boolean }
  const works: Work[] = o.works.map((w, i) => {
    const group = new Group()
    const frameMat = makeMat(true, [0.085, 0.085, 0.08])
    const frame = new Mesh(geoFrame, frameMat)
    frame.position.z = -0.012
    const mat = makeMat(false, [0, 0, 0])
    const screen = new Mesh(geoWork, mat)
    screen.userData.index = i
    group.add(frame, screen)
    hang(group, workAngle(i), WY)
    scene.add(group)
    if (w.image) {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        const t = new Texture(img)
        t.anisotropy = Math.min(8, stageRef.s?.renderer.capabilities.getMaxAnisotropy() ?? 4)
        t.needsUpdate = true
        textures.push(t)
        if (!works[i].ready) {
          mat.uniforms.uMap.value = t
          mat.uniforms.uHas.value = 1
        }
        const [r, g, b] = averageColour(img)
        tint[i + 1].set(r, g, b)
      }
      img.src = w.image
    }
    let video: HTMLVideoElement | null = null
    if (w.video) {
      video = document.createElement('video')
      video.muted = true
      video.loop = true
      video.playsInline = true
      video.preload = 'none'
      video.setAttribute('muted', '')
      video.setAttribute('playsinline', '')
      video.crossOrigin = 'anonymous'
    }
    // a track light aimed at the work
    const fx = new Mesh(fixtureGeo, fixtureMat)
    const fa = workAngle(i)
    fx.position.set((R - 1.5) * Math.sin(fa), WALL_H - 0.22, -(R - 1.5) * Math.cos(fa))
    fx.lookAt(R * Math.sin(fa), WY + 1.6, -R * Math.cos(fa))
    fx.rotateX(Math.PI / 2)
    scene.add(fx)
    setItem(i + 1, fa, WY, WW / 2 + 0.07, WH / 2 + 0.07)
    return { group, screen, mat, frameMat, video, vtex: null, playing: false, ready: false }
  })

  /* ---- the portrait: black frame, white mat, the print */
  const portrait = new Group()
  const pFrame = new Mesh(new PlaneGeometry(PW + 0.62, PW + 0.62, 20, 1), makeMat(true, [0.085, 0.085, 0.08]))
  pFrame.position.z = -0.02
  const pMat = new Mesh(new PlaneGeometry(PW + 0.5, PW + 0.5, 20, 1), makeMat(true, [0.95, 0.945, 0.93]))
  pMat.position.z = -0.01
  const pPrintMat = makeMat(false, [0, 0, 0])
  const pPrint = new Mesh(new PlaneGeometry(PW, PW, 20, 1), pPrintMat)
  portrait.add(pFrame, pMat, pPrint)
  scene.add(portrait)
  loader.load(o.portrait, (t) => {
    t.anisotropy = 4
    textures.push(t)
    pPrintMat.uniforms.uMap.value = t
    pPrintMat.uniforms.uHas.value = 1
  })
  const pFix = new Mesh(fixtureGeo, fixtureMat)
  scene.add(pFix)

  const placePortrait = () => {
    const a = portraitAngle()
    hang(portrait, a, WY + 0.1)
    setItem(0, a, WY + 0.1, (PW + 0.62) / 2, (PW + 0.62) / 2)
    pFix.position.set((R - 1.5) * Math.sin(a), WALL_H - 0.22, -(R - 1.5) * Math.cos(a))
    pFix.lookAt(R * Math.sin(a), WY + 1.6, -R * Math.cos(a))
    pFix.rotateX(Math.PI / 2)
  }
  placePortrait()

  /* ---- state */
  let walk = -1 // target
  let walkS = -1 // smoothed
  let vel = 0
  let focusIndex: number | null = null
  let lastFocus = 0
  let focusT = 0
  let focusFrom = 0
  let focusTo = 0
  let focusStart = 0
  let focusDur = 1
  let panel = 0.4
  let introT = 1
  let introStart = 0
  let introDur = 0
  let hover: number | null = null
  const hoverT = new Float32Array(n)
  let yaw = 0
  let pitch = 0
  let yawTarget = 0
  let pitchTarget = 0
  let dragging = false
  let dragMoved = 0
  const pointer = new Vector2(-9, -9)
  let pointerDirty = false
  let lastVideoCheck = 0
  const ray = new Raycaster()
  const tmp = new Vector3()
  const look = new Vector3()

  const stopPhi = (k: number) => (k < 0 ? TITLE : workAngle(k) + fr.delta)

  const poseWalk = (p: number) => {
    const pc = clamp(p, -1, n - 1)
    const k0 = Math.min(Math.floor(pc), n - 2)
    const f = pc - k0
    // dwell at each stop, walk in between
    const e = smooth(0.16, 0.84, f)
    const phi = lerp(stopPhi(k0), stopPhi(k0 + 1), e)
    const transit = Math.sin(Math.PI * e)
    return { phi, d: fr.d + transit * 1.7, lookY: fr.lookY + transit * 0.08, lead: transit * 0.05, transit }
  }

  const poseFocus = (i: number) => {
    const left = 1 - panel
    const frac = left * 0.8
    const viewW = WW / frac
    const d = Math.min(viewW / (2 * TAN * aspect), fr.d)
    const vw = 2 * d * TAN * aspect
    const centre = left / 2
    return { phi: workAngle(i) + ((0.5 - centre) * vw) / R, d, lookY: WY }
  }

  const project = (angle: number, y: number, w: number, h: number) => {
    tmp.set((R - 0.1) * Math.sin(angle), y, -(R - 0.1) * Math.cos(angle)).project(camera)
    return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, behind: tmp.z > 1 }
  }

  const playVideos = (now: number, visible: boolean) => {
    if (now - lastVideoCheck < 250) return
    lastVideoCheck = now
    works.forEach((w, i) => {
      if (!w.video) return
      const near = focusIndex === i || Math.abs(walkS - i) < (o.lite ? 0.45 : 1.25)
      const want = visible && near && introT > 0.3
      if (want && !w.playing) {
        if (!w.video.src) {
          w.video.src = o.works[i].video!
          w.video.addEventListener(
            'loadeddata',
            () => {
              const vt = new VideoTexture(w.video!)
              vt.minFilter = LinearFilter
              vt.magFilter = LinearFilter
              vt.generateMipmaps = false
              w.vtex = vt
              w.ready = true
              w.mat.uniforms.uMap.value = vt
              w.mat.uniforms.uHas.value = 1
            },
            { once: true },
          )
        }
        w.playing = true
        w.video.play().catch(() => (w.playing = false))
      } else if (!want && w.playing) {
        w.playing = false
        w.video.pause()
      }
    })
  }

  const frame = (dt: number, width: number, height: number, still: boolean) => {
    const now = performance.now()
    // walk: Lenis already smooths the scroll; a little extra inertia makes the camera feel heavy
    walkS += (walk - walkS) * Math.min(1, dt * 7)
    if (Math.abs(walk - walkS) < 0.0005) walkS = walk
    const vTarget = clamp(o.getVelocity() / 55, -1, 1)
    vel += (vTarget - vel) * Math.min(1, dt * 6)

    if (introDur) {
      introT = clamp((now - introStart) / introDur, 0, 1)
      if (introT >= 1) introDur = 0
    }
    if (focusDur) {
      const t = clamp((now - focusStart) / focusDur, 0, 1)
      focusT = lerp(focusFrom, focusTo, easeInOut(t))
      if (t >= 1) focusDur = 0
    }

    // drag to look: eases toward the target, springs home after release
    if (!dragging) {
      yawTarget *= Math.pow(0.04, dt)
      pitchTarget *= Math.pow(0.04, dt)
    }
    yaw += (yawTarget - yaw) * Math.min(1, dt * 8)
    pitch += (pitchTarget - pitch) * Math.min(1, dt * 8)

    const a = poseWalk(walkS)
    const fi = focusIndex ?? lastFocus
    const b = poseFocus(fi)
    const ie = easeOut(introT)
    let phi = lerp(a.phi, b.phi, focusT)
    let d = lerp(a.d, b.d, focusT) + Math.sin(Math.PI * focusT) * 0.9
    const lookY = lerp(a.lookY, b.lookY, focusT)
    const lead = a.lead * (1 - focusT) + vel * 0.035 * (1 - focusT)
    // dolly in from the middle of the room after the lights come on
    d += (1 - ie) * 9.5
    phi -= (1 - ie) * 0.12
    const camY = EYE + (1 - ie) * 0.9
    const rc = R - d
    camera.position.set(rc * Math.sin(phi), camY, -rc * Math.cos(phi))
    const la = phi + lead + yaw
    look.set(R * Math.sin(la), lookY + pitch * 3 - (1 - ie) * 0.4, -R * Math.cos(la))
    camera.lookAt(look)
    camera.updateMatrixWorld()
    cam.copy(camera.position)

    // hover: raycast only when the pointer moved
    if (pointerDirty && !dragging && focusT < 0.05 && introT > 0.9) {
      pointerDirty = false
      ray.setFromCamera(pointer, camera)
      const hit = ray.intersectObjects(works.map((w) => w.screen), false)[0]
      const next = hit ? (hit.object.userData.index as number) : null
      if (next !== hover) {
        hover = next
        o.onHover(next)
      }
    }

    // light, bend, split
    const bend = 1 / (2 * R) + vel * 0.045
    const split = Math.min(0.014, Math.abs(vel) * 0.011)
    works.forEach((w, i) => {
      hoverT[i] += ((hover === i ? 1 : 0) - hoverT[i]) * Math.min(1, dt * 7)
      const near = 1 - smooth(0.1, 0.9, Math.abs(walkS - i))
      const foc = fi === i ? focusT : 0
      const l = 0.82 + near * 0.28 + hoverT[i] * 0.55 + foc * 0.35
      light[i + 1] = l
      w.mat.uniforms.uLight.value = l
      w.frameMat.uniforms.uLight.value = l
      w.mat.uniforms.uBend.value = bend
      w.frameMat.uniforms.uBend.value = bend
      w.mat.uniforms.uSplit.value = split
    })
    light[0] = 0.95 + (1 - smooth(0, 0.7, walkS + 1)) * 0.25
    works.forEach((w) => {
      if (w.vtex && w.playing) w.vtex.needsUpdate = true
    })

    stageRef.s?.renderer.render(scene, camera)

    // labels
    const labels = o.works.map((_, i) => {
      const ang = workAngle(i)
      const pt = fr.wide ? project(ang + (WW / 2 + 0.38) / R, WY + WH / 2 + 0.07, width, height) : project(ang - WW / 2 / R, WY - WH / 2 - 0.2, width, height)
      const near = 1 - smooth(0.06, 0.28, Math.abs(walkS - i))
      return { x: pt.x, y: pt.y, alpha: pt.behind ? 0 : near * (1 - focusT) * smooth(0.6, 1, introT), below: !fr.wide }
    })
    o.onFrame({ p: walkS, focus: focusT, intro: introT, labels })
    playVideos(now, true)
    void still
  }

  const stage = createStage(o.canvas, (f) => frame(f.dt || 1 / 60, f.width, f.height, f.still), {
    maxDpr: 1.5,
    renderer: { antialias: true, alpha: false },
    onResize: (w, h) => {
      aspect = w / h
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      fr = framing(aspect)
      placePortrait()
    },
  })
  if (!stage) {
    materials.forEach((m) => m.dispose())
    return null
  }
  stageRef.s = stage
  stage.renderer.setClearColor(0xd8d6cf, 1)

  /* ---- pointer: hover, click, drag to look */
  const host = o.host
  const isUi = (e: PointerEvent) => Boolean((e.target as Element | null)?.closest('a, button'))
  let downX = 0
  let downY = 0
  let startYaw = 0
  let startPitch = 0
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect()
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    pointerDirty = true
    if (dragging) {
      const dx = e.clientX - downX
      const dy = e.clientY - downY
      dragMoved = Math.max(dragMoved, Math.hypot(dx, dy))
      yawTarget = clamp(startYaw - dx * 0.00042, -0.09, 0.09)
      pitchTarget = clamp(startPitch + dy * 0.0006, -0.12, 0.12)
      host.dataset.dragging = dragMoved > 6 ? 'true' : 'false'
    }
  }
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || isUi(e) || focusT > 0.05) return
    dragging = true
    dragMoved = 0
    downX = e.clientX
    downY = e.clientY
    startYaw = yawTarget
    startPitch = pitchTarget
    host.setPointerCapture?.(e.pointerId)
  }
  const onUp = (e: PointerEvent) => {
    if (!dragging) return
    dragging = false
    host.dataset.dragging = 'false'
    host.releasePointerCapture?.(e.pointerId)
    if (dragMoved < 6 && hover !== null) o.onSelect(hover)
  }
  const onLeave = () => {
    pointer.set(-9, -9)
    pointerDirty = true
  }
  host.addEventListener('pointermove', onMove)
  host.addEventListener('pointerdown', onDown)
  host.addEventListener('pointerup', onUp)
  host.addEventListener('pointercancel', onUp)
  host.addEventListener('pointerleave', onLeave)

  return {
    setWalk: (p) => {
      walk = clamp(p, -1, n - 1)
      stage.invalidate()
    },
    focus: (i, panelFrac = 0.4) => {
      if (i !== null) {
        lastFocus = i
        panel = panelFrac
      }
      focusIndex = i
      if (hover !== null) {
        hover = null
        o.onHover(null)
      }
      focusFrom = focusT
      focusTo = i === null ? 0 : 1
      focusStart = performance.now()
      focusDur = i === null ? 1100 : 1500
      stage.invalidate()
    },
    setMode: (mode) => {
      const v = mode === 'dark' ? 1 : 0
      if (night.value === v) return
      night.value = v
      fixtureMat.color.setHex(v ? 0x171716 : 0x262624)
      stage.renderer.setClearColor(v ? 0x0e0e0d : 0xd8d6cf, 1)
      // draw now, so a view transition snapshot already shows the new room
      stage.renderer.render(scene, camera)
      stage.invalidate()
    },
    intro: (duration = 2600) => {
      introT = 0
      introStart = performance.now()
      introDur = duration
    },
    dispose: () => {
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerdown', onDown)
      host.removeEventListener('pointerup', onUp)
      host.removeEventListener('pointercancel', onUp)
      host.removeEventListener('pointerleave', onLeave)
      works.forEach((w) => {
        if (w.video) {
          w.video.pause()
          w.video.removeAttribute('src')
          w.video.load()
        }
        w.vtex?.dispose()
      })
      textures.forEach((t) => t.dispose())
      materials.forEach((m) => m.dispose())
      fixtureMat.dispose()
      scene.traverse((obj) => {
        if (obj instanceof Mesh) obj.geometry.dispose()
      })
      stage.dispose()
    },
  }
}
