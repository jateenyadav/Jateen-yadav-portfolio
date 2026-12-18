import { useEffect, useRef } from 'react'
import { isFinePointer, prefersReducedMotion } from '../../lib/motion'

/**
 * The portrait as a silver-gelatin print you can stir: the cursor pushes the picture like water,
 * with a hair of ember/ice colour split along the push. A flow map (128x128, ping-pong) carries the
 * push, diffuses and drains, so the print settles back within a second or two and the loop stops.
 * Touch screens, reduced motion and no-WebGL keep the plain graded <img> underneath.
 */

const VERT = 'attribute vec2 a_pos; varying vec2 v_uv; void main(){ v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }'

const FLOW = `precision mediump float; varying vec2 v_uv;
uniform sampler2D u_prev; uniform vec2 u_pointer; uniform vec2 u_vel; uniform float u_decay; uniform float u_drain; uniform float u_radius; uniform vec2 u_texel; uniform float u_aspect;
void main(){
  vec4 c = texture2D(u_prev, v_uv);
  vec4 n = texture2D(u_prev, v_uv + vec2(u_texel.x, 0.0)) + texture2D(u_prev, v_uv - vec2(u_texel.x, 0.0)) + texture2D(u_prev, v_uv + vec2(0.0, u_texel.y)) + texture2D(u_prev, v_uv - vec2(0.0, u_texel.y));
  vec2 enc = mix(c.xy, n.xy * 0.25, 0.42);
  vec2 fl = (enc - 0.5) * 2.0 * u_decay;
  fl = sign(fl) * max(abs(fl) - vec2(u_drain), vec2(0.0));
  vec2 d = (v_uv - u_pointer) * vec2(u_aspect, 1.0);
  fl += u_vel * exp(-dot(d, d) / (u_radius * u_radius));
  gl_FragColor = vec4(clamp(fl, -1.0, 1.0) * 0.5 + 0.5, 0.0, 1.0);
}`

// duotone grade: ink shadows, bone highlights, a warm toe; the split pulls ember one way and ice the other
const DRAW = `precision mediump float; varying vec2 v_uv;
uniform sampler2D u_img; uniform sampler2D u_flow; uniform vec2 u_cover; uniform float u_amp; uniform vec2 u_ftex; uniform float u_seed;
vec2 flow(vec2 p){ vec2 f = (texture2D(u_flow, p).xy - 0.5) * 2.0; return sign(f) * max(abs(f) - vec2(1.5 / 255.0), vec2(0.0)); }
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 grade(float l){
  l = smoothstep(0.04, 0.97, l);
  l = l * l * (3.0 - 2.0 * l) * 0.55 + l * 0.45;
  vec3 ink = vec3(0.043, 0.039, 0.035);
  vec3 mid = vec3(0.47, 0.42, 0.37);
  vec3 bone = vec3(0.925, 0.90, 0.855);
  return l < 0.5 ? mix(ink, mid, l * 2.0) : mix(mid, bone, (l - 0.5) * 2.0);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + u_seed) * 43758.5453); }
void main(){
  vec2 fl = flow(v_uv);
  float m = length(fl);
  float sx = length(flow(v_uv + vec2(u_ftex.x, 0.0))) - length(flow(v_uv - vec2(u_ftex.x, 0.0)));
  float sy = length(flow(v_uv + vec2(0.0, u_ftex.y))) - length(flow(v_uv - vec2(0.0, u_ftex.y)));
  float shine = clamp((sy - sx) * 2.2, -0.1, 0.22);
  vec2 uv = (v_uv - 0.5) * u_cover + 0.5;
  vec2 o = fl * u_amp;
  float lr = lum(texture2D(u_img, uv - o * 1.35).rgb);
  float lg = lum(texture2D(u_img, uv - o).rgb);
  float lb = lum(texture2D(u_img, uv - o * 0.65).rgb);
  vec3 base = grade(lg);
  vec3 col = base;
  float split = smoothstep(0.0, 0.25, m);
  col.r = mix(base.r, grade(lr).r * 1.08 + 0.05, split);
  col.b = mix(base.b, grade(lb).b * 1.04, split);
  col += shine;
  col += (hash(v_uv * 900.0) - 0.5) * 0.045;
  gl_FragColor = vec4(col, 1.0);
}`

const FS = 128

export default function Portrait({ src, alt }: { src: string; alt: string }) {
  const host = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const root = host.current
    const img = imgRef.current
    if (!root || !img || prefersReducedMotion() || !isFinePointer()) return

    let canvas: HTMLCanvasElement | null = null
    let gl: WebGLRenderingContext | null = null
    let progFlow: WebGLProgram | null = null
    let progDraw: WebGLProgram | null = null
    let tex: WebGLTexture | null = null
    let fbo: { t: WebGLTexture; f: WebGLFramebuffer }[] = []
    let raf = 0
    let ping = 0
    let energy = 0
    let lastT = 0
    let near = true
    let dead = false
    const pt = { x: 0.5, y: 0.5, vx: 0, vy: 0, has: false }
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

    const compile = (type: number, s: string) => {
      const sh = gl!.createShader(type)!
      gl!.shaderSource(sh, s)
      gl!.compileShader(sh)
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(sh) || 'shader')
      return sh
    }
    const program = (frag: string) => {
      const p = gl!.createProgram()!
      gl!.attachShader(p, compile(gl!.VERTEX_SHADER, VERT))
      gl!.attachShader(p, compile(gl!.FRAGMENT_SHADER, frag))
      gl!.bindAttribLocation(p, 0, 'a_pos')
      gl!.linkProgram(p)
      if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) throw new Error('link')
      return p
    }
    const target = () => {
      const g = gl!
      const t = g.createTexture()!
      g.bindTexture(g.TEXTURE_2D, t)
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, FS, FS, 0, g.RGBA, g.UNSIGNED_BYTE, null)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
      const f = g.createFramebuffer()!
      g.bindFramebuffer(g.FRAMEBUFFER, f)
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0)
      g.bindFramebuffer(g.FRAMEBUFFER, null)
      return { t, f }
    }
    const clear = () => {
      if (!gl) return
      gl.clearColor(0.5, 0.5, 0, 1)
      for (const { f } of fbo) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    const size = () => {
      if (!canvas) return
      const s = Math.min(window.devicePixelRatio || 1, 1.75)
      canvas.width = Math.max(2, Math.round(root.clientWidth * s))
      canvas.height = Math.max(2, Math.round(root.clientHeight * s))
    }
    const u = (p: WebGLProgram, n: string) => gl!.getUniformLocation(p, n)

    const draw = () => {
      if (!gl || !canvas || !progFlow || !progDraw) return
      const ca = canvas.width / canvas.height
      const ia = img.naturalWidth / img.naturalHeight
      const now = performance.now()
      const frames = lastT ? Math.min(6, Math.max(0.25, (now - lastT) / 16.67)) : 1
      lastT = now
      const decay = Math.pow(0.982, frames)
      const drain = Math.min(0.04, (1 / 255) * frames)

      gl.useProgram(progFlow)
      gl.viewport(0, 0, FS, FS)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1 - ping].f)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, fbo[ping].t)
      gl.uniform1i(u(progFlow, 'u_prev'), 0)
      gl.uniform2f(u(progFlow, 'u_pointer'), pt.x, pt.y)
      gl.uniform2f(u(progFlow, 'u_vel'), pt.vx, pt.vy)
      gl.uniform1f(u(progFlow, 'u_decay'), decay)
      gl.uniform1f(u(progFlow, 'u_drain'), drain)
      gl.uniform1f(u(progFlow, 'u_radius'), 0.16)
      gl.uniform2f(u(progFlow, 'u_texel'), 1 / FS, 1 / FS)
      gl.uniform1f(u(progFlow, 'u_aspect'), ca)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      ping = 1 - ping

      gl.useProgram(progDraw)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, fbo[ping].t)
      gl.uniform1i(u(progDraw, 'u_img'), 0)
      gl.uniform1i(u(progDraw, 'u_flow'), 1)
      gl.uniform2f(u(progDraw, 'u_cover'), ia > ca ? ca / ia : 1, ia > ca ? 1 : ia / ca)
      gl.uniform1f(u(progDraw, 'u_amp'), 0.16)
      gl.uniform2f(u(progDraw, 'u_ftex'), 1 / FS, 1 / FS)
      gl.uniform1f(u(progDraw, 'u_seed'), energy > 0 ? (now % 1000) / 1000 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      energy = Math.min(1, Math.max(0, energy * decay - drain) + Math.hypot(pt.vx, pt.vy))
      pt.vx *= 0.55
      pt.vy *= 0.55
    }
    const loop = () => {
      raf = 0
      if (!gl || !near || document.hidden) return
      draw()
      if (energy > 0) raf = requestAnimationFrame(loop)
      else {
        pt.vx = pt.vy = 0
        clear()
        draw()
        energy = 0
        lastT = 0
      }
    }
    const wake = () => {
      if (!raf && gl && near) {
        if (!energy) lastT = 0
        raf = requestAnimationFrame(loop)
      }
    }

    const mount = () => {
      if (dead || canvas || !img.naturalWidth) return
      canvas = document.createElement('canvas')
      canvas.className = 'nr-print__gl'
      canvas.setAttribute('aria-hidden', 'true')
      const attrs = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' as const }
      gl = (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null) ?? null
      if (!gl) {
        dead = true
        canvas = null
        return
      }
      try {
        progFlow = program(FLOW)
        progDraw = program(DRAW)
        const buf = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0)
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
        tex = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        fbo = [target(), target()]
        clear()
      } catch {
        dead = true
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        gl = null
        canvas = null
        return
      }
      size()
      root.appendChild(canvas)
      draw()
      root.dataset.gl = 'on'
    }

    const move = (e: PointerEvent) => {
      const r = root.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = 1 - (e.clientY - r.top) / r.height
      if (pt.has) {
        pt.vx = clamp(pt.vx + (x - pt.x) * 4.2, -1, 1)
        pt.vy = clamp(pt.vy + (y - pt.y) * 4.2, -1, 1)
      }
      pt.x = x
      pt.y = y
      pt.has = true
      wake()
    }
    const leave = () => {
      pt.has = false
    }
    const io = new IntersectionObserver((es) => {
      near = es[es.length - 1].isIntersecting
      if (near) wake()
    })
    const ro = new ResizeObserver(() => {
      size()
      if (gl) draw()
    })

    if (img.complete && img.naturalWidth) mount()
    else img.addEventListener('load', mount, { once: true })
    io.observe(root)
    ro.observe(root)
    root.addEventListener('pointermove', move)
    root.addEventListener('pointerleave', leave)

    return () => {
      dead = true
      io.disconnect()
      ro.disconnect()
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerleave', leave)
      img.removeEventListener('load', mount)
      cancelAnimationFrame(raf)
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      canvas?.remove()
      delete root.dataset.gl
    }
  }, [])

  return (
    <div className="nr-print__img" ref={host} data-cursor="Stir">
      <img ref={imgRef} src={src} alt={alt} width={720} height={720} decoding="async" fetchPriority="high" />
    </div>
  )
}
