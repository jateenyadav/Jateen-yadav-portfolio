import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  VideoTexture,
  WebGLRenderer,
  LinearFilter,
} from 'three'

/**
 * Hover a project's demo and it turns to liquid under the hand: rings spread from the
 * cursor, a lens bulges where it rests, and a fast move smears the frame with a touch of
 * colour split. One small WebGL context on a fixed overlay; it only draws inside the
 * hovered frame, and it sleeps when nothing is hovered.
 */

export type HoverFx = {
  enter: (el: HTMLElement, x: number, y: number) => void
  leave: (el: HTMLElement) => void
  dispose: () => void
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uCover;
uniform vec2 uMouse;
uniform vec2 uVel;
uniform vec2 uSize;
uniform float uHover;
uniform float uTime;
uniform float uRadius;
varying vec2 vUv;

void main() {
  vec2 asp = vec2(uSize.x / uSize.y, 1.0);
  vec2 d = (vUv - uMouse) * asp;
  float r = length(d);
  vec2 dir = d / max(r, 1e-4);

  // rings spreading from the cursor, and a soft lens where it rests
  float ring = sin(r * 42.0 - uTime * 7.5) * exp(-r * 4.5) * 0.010;
  float lens = exp(-r * r * 16.0) * 0.055;
  vec2 disp = dir / asp * (ring - lens) * uHover;
  // a fast move drags the frame along with it
  disp -= uVel * exp(-r * r * 5.0) * 0.9;

  // cover mapping, plus the 3% push-in of the hover
  vec2 uv = (vUv + disp - 0.5) * uCover * (1.0 - 0.03 * uHover) + 0.5;
  vec2 sp = uVel * 0.35 + dir / asp * 0.0025 * uHover * exp(-r * 3.0);
  vec3 col;
  col.r = texture2D(uTex, uv + sp).r;
  col.g = texture2D(uTex, uv).g;
  col.b = texture2D(uTex, uv - sp).b;

  // a faint orange sheen follows the lens
  col += vec3(1.0, 0.36, 0.06) * exp(-r * r * 30.0) * 0.10 * uHover;

  // rounded frame, matching the DOM corners
  vec2 px = vUv * uSize;
  vec2 q = abs(px - uSize * 0.5) - (uSize * 0.5 - uRadius);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float a = 1.0 - smoothstep(-0.75, 0.75, sd);
  gl_FragColor = vec4(col * a, a);
}
`

export function createHoverFx(canvas: HTMLCanvasElement): HoverFx | null {
  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' })
  } catch {
    return null
  }
  renderer.setClearColor(0x000000, 0)
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: false,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTex: { value: null as Texture | null },
      uCover: { value: new Vector2(1, 1) },
      uMouse: { value: new Vector2(0.5, 0.5) },
      uVel: { value: new Vector2() },
      uSize: { value: new Vector2(1, 1) },
      uHover: { value: 0 },
      uTime: { value: 0 },
      uRadius: { value: 16 },
    },
  })
  const scene = new Scene()
  const geo = new PlaneGeometry(2, 2)
  scene.add(new Mesh(geo, mat))

  const dpr = () => Math.min(window.devicePixelRatio || 1, 1.5)
  const resize = () => {
    renderer.setPixelRatio(dpr())
    renderer.setSize(window.innerWidth, window.innerHeight, false)
  }
  resize()
  window.addEventListener('resize', resize)

  let el: HTMLElement | null = null
  let tex: Texture | null = null
  let texW = 16
  let texH = 9
  const textures = new WeakMap<HTMLElement, { tex: Texture; w: number; h: number }>()
  let hover = 0
  let target = 0
  let raf = 0
  let t0 = performance.now()
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0 }

  const textureFor = (host: HTMLElement) => {
    const known = textures.get(host)
    if (known) return known
    const video = host.querySelector('video')
    const img = host.querySelector('img')
    let entry: { tex: Texture; w: number; h: number } | null = null
    if (video && video.readyState >= 2) {
      const t = new VideoTexture(video)
      t.minFilter = LinearFilter
      t.generateMipmaps = false
      entry = { tex: t, w: video.videoWidth || 16, h: video.videoHeight || 9 }
    } else {
      const src = video?.poster || img?.currentSrc || img?.src
      if (!src) return null
      const image = new Image()
      image.decoding = 'async'
      image.src = src
      const t = new Texture(image)
      t.minFilter = LinearFilter
      t.generateMipmaps = false
      const e = { tex: t, w: 16, h: 9 }
      image.onload = () => {
        t.needsUpdate = true
        e.w = image.naturalWidth
        e.h = image.naturalHeight
      }
      if (image.complete && image.naturalWidth) {
        t.needsUpdate = true
        e.w = image.naturalWidth
        e.h = image.naturalHeight
      }
      // the poster stands in until the clip has frames; then swap to the live video
      if (video) video.addEventListener('loadeddata', () => textures.delete(host), { once: true })
      entry = e
    }
    textures.set(host, entry)
    return entry
  }

  const onMove = (e: PointerEvent) => {
    mouse.x = e.clientX
    mouse.y = e.clientY
  }
  window.addEventListener('pointermove', onMove, { passive: true })

  const frame = () => {
    raf = 0
    const now = performance.now()
    const dt = Math.min(0.05, (now - t0) / 1000)
    t0 = now
    hover += (target - hover) * Math.min(1, dt * 7)

    renderer.setScissorTest(false)
    renderer.clear()

    if (!el || hover < 0.004) {
      if (target === 0) {
        el?.classList.remove('is-fx')
        el = null
        hover = 0
        return
      }
    }
    if (!el) return

    // if the frame has been scrolled under something else, let go
    const hit = document.elementFromPoint(mouse.x, mouse.y)
    if (target > 0 && (!hit || !el.contains(hit))) target = 0

    const r = el.getBoundingClientRect()
    const entry = textures.get(el)
    if (entry && r.width > 2 && r.height > 2) {
      tex = entry.tex
      texW = entry.w
      texH = entry.h
      // smoothed pointer inside the frame, and its velocity
      const mx = (mouse.x - r.left) / r.width
      const my = 1 - (mouse.y - r.top) / r.height
      const px = mouse.sx
      const py = mouse.sy
      mouse.sx += (mx - mouse.sx) * Math.min(1, dt * 10)
      mouse.sy += (my - mouse.sy) * Math.min(1, dt * 10)
      const vx = (mouse.sx - px) / Math.max(dt, 1 / 240)
      const vy = (mouse.sy - py) / Math.max(dt, 1 / 240)
      mouse.vx += (Math.max(-3, Math.min(3, vx)) * 0.012 - mouse.vx) * 0.25
      mouse.vy += (Math.max(-3, Math.min(3, vy)) * 0.012 - mouse.vy) * 0.25

      const u = mat.uniforms
      u.uTex.value = tex
      u.uMouse.value.set(mouse.sx, mouse.sy)
      u.uVel.value.set(mouse.vx, mouse.vy)
      u.uSize.value.set(r.width, r.height)
      u.uHover.value = hover
      u.uTime.value = now / 1000
      u.uRadius.value = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
      // object-fit: cover
      const ra = r.width / r.height
      const ta = texW / texH
      if (ra > ta) u.uCover.value.set(1, ta / ra)
      else u.uCover.value.set(ra / ta, 1)

      const H = window.innerHeight
      renderer.setScissorTest(true)
      renderer.setViewport(r.left, H - r.bottom, r.width, r.height)
      renderer.setScissor(r.left, H - r.bottom, r.width, r.height)
      renderer.render(scene, camera)
      renderer.setViewport(0, 0, window.innerWidth, H)
      el.classList.add('is-fx')
    }
    raf = requestAnimationFrame(frame)
  }

  const kick = () => {
    if (!raf) {
      t0 = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  return {
    enter: (host, x, y) => {
      if (el && el !== host) el.classList.remove('is-fx')
      if (!textureFor(host)) return
      const r = host.getBoundingClientRect()
      if (el !== host) {
        mouse.sx = (x - r.left) / r.width
        mouse.sy = 1 - (y - r.top) / r.height
        mouse.vx = mouse.vy = 0
        hover = 0
      }
      mouse.x = x
      mouse.y = y
      el = host
      target = 1
      kick()
    },
    leave: (host) => {
      if (host !== el) return
      target = 0
      kick()
    },
    dispose: () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      el?.classList.remove('is-fx')
      geo.dispose()
      mat.dispose()
      renderer.dispose()
    },
  }
}
