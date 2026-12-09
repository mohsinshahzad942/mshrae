import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * The hero portrait as a real 3D surface. The photo is mapped onto a dense mesh whose vertices are pushed
 * forward by a sculpted depth field (head, nose, neck, shoulders), then lit with a warm key and a gold/teal
 * rim. It turns toward the cursor, can be dragged (mouse or touch) and springs back, sways when idle and
 * turns a little as the hero scrolls away. The edges fade into the page in the shader, like the flat photo did.
 */

const VERT = /* glsl */ `
  uniform float uDepth;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  float ell(vec2 p, vec2 c, vec2 r) {
    vec2 d = (p - c) / r;
    // Dome with a finite slope at its rim, so the outline of the head never shows as a hard edge.
    float h = clamp(1.0 - dot(d, d), 0.0, 1.0);
    return 1.0 - (1.0 - h) * (1.0 - h);
  }
  float smax(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
    return mix(b, a, h) + k * h * (1.0 - h);
  }
  // Depth of the sitter at a point of the photo (uv, y up). Tuned to the 720px portrait.
  float depthAt(vec2 p) {
    float head = ell(p, vec2(0.5, 0.64), vec2(0.235, 0.33));
    float neck = ell(p, vec2(0.5, 0.3), vec2(0.15, 0.16)) * 0.72;
    float torso = ell(p, vec2(0.5, -0.12), vec2(0.62, 0.52)) * 0.62;
    float nose = exp(-pow(length((p - vec2(0.5, 0.54)) / vec2(0.045, 0.075)), 2.0)) * 0.16;
    float brow = exp(-pow(length((p - vec2(0.5, 0.66)) / vec2(0.16, 0.035)), 2.0)) * 0.05;
    float d = smax(smax(head, neck, 0.12), torso, 0.14);
    return d + (nose + brow) * smoothstep(0.2, 0.6, head);
  }

  void main() {
    vUv = uv;
    vec3 pos = position;
    pos.z += depthAt(uv) * uDepth;
    float e = 0.004;
    float dx = (depthAt(uv + vec2(e, 0.0)) - depthAt(uv - vec2(e, 0.0))) * uDepth / (2.0 * e);
    float dy = (depthAt(uv + vec2(0.0, e)) - depthAt(uv - vec2(0.0, e))) * uDepth / (2.0 * e);
    vNormal = normalize(normalMatrix * normalize(vec3(-dx, -dy, 1.0)));
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uKey;
  uniform float uReveal;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vec3 tex = texture2D(uMap, vUv).rgb;
    vec3 n = normalize(vNormal);
    float key = max(dot(n, normalize(uKey)), 0.0);
    float shade = 0.78 + 0.32 * key;
    float rim = pow(1.0 - max(dot(n, vView), 0.0), 2.6);
    vec3 rimCol = mix(vec3(0.31, 0.82, 0.77), vec3(0.95, 0.75, 0.45), smoothstep(-0.3, 0.3, n.x));
    vec3 col = tex * shade + rimCol * rim * 0.3 * smoothstep(0.08, 0.2, length(tex));

    // Fade the square photo into the page: an ellipse around the sitter plus a soft bottom edge.
    vec2 q = (vUv - vec2(0.5, 0.6)) / vec2(0.52, 0.64);
    float ring = 1.0 - smoothstep(0.62, 1.0, length(q));
    float bottom = smoothstep(0.02, 0.32, vUv.y);
    float a = ring * bottom * uReveal;
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`

export function Portrait3D({ src, onReady }) {
  const hostRef = useRef(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return // Keep the flat photo.
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20)
    // The canvas is 1.4x the photo's box (see .c-portrait-3d), so the plane (1 unit wide) fills the
    // middle and the head never clips at the canvas edge when it comes forward or turns.
    camera.position.set(0, 0, 0.7 / Math.tan(THREE.MathUtils.degToRad(13)))

    const texture = new THREE.TextureLoader().load(src, () => {
      onReady?.()
      reveal.to = 1
    })
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8

    const uniforms = {
      uMap: { value: texture },
      uDepth: { value: 0.28 },
      uKey: { value: new THREE.Vector3(0.6, 0.5, 0.8) },
      uReveal: { value: 0 },
    }
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, 200, 200),
      new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true }),
    )
    // Pivot through the head, not the plane, so turning looks like the sitter turning.
    const pivot = new THREE.Group()
    mesh.position.z = -0.12
    pivot.add(mesh)
    scene.add(pivot)

    const reveal = { v: 0, to: 0 }
    const look = { x: 0, y: 0 } // from the cursor
    const drag = { on: false, startX: 0, startY: 0, x: 0, y: 0 } // from dragging
    const rot = { x: 0, y: 0, vx: 0, vy: 0 }
    let lastMove = performance.now()
    let heroT = 0

    const resize = () => {
      const s = host.clientWidth
      renderer.setSize(s, s, false)
    }
    const onMove = (e) => {
      lastMove = performance.now()
      if (drag.on) {
        drag.x = THREE.MathUtils.clamp((e.clientX - drag.startX) * 0.004, -0.62, 0.62)
        drag.y = THREE.MathUtils.clamp((e.clientY - drag.startY) * 0.003, -0.3, 0.3)
        return
      }
      if (e.pointerType !== 'mouse') return
      look.x = e.clientX / innerWidth - 0.5
      look.y = e.clientY / innerHeight - 0.5
    }
    const onDown = (e) => {
      drag.on = true
      drag.startX = e.clientX
      drag.startY = e.clientY
      host.setPointerCapture?.(e.pointerId)
      host.classList.add('grabbing')
    }
    const onUp = () => {
      if (!drag.on) return
      drag.on = false
      // Let go: the spring below swings it back through centre with a little overshoot.
      rot.vy += drag.x * 0.06
      drag.x = 0
      drag.y = 0
      host.classList.remove('grabbing')
    }
    const onScroll = () => {
      heroT = Math.min(1, scrollY / innerHeight)
    }

    resize()
    onScroll()
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    addEventListener('pointermove', onMove, { passive: true })
    host.addEventListener('pointerdown', onDown)
    addEventListener('pointerup', onUp)
    addEventListener('pointercancel', onUp)
    addEventListener('scroll', onScroll, { passive: true })

    const start = performance.now()
    let raf = 0
    const frame = (now) => {
      const t = (now - start) / 1000
      const idle = now - lastMove > 2500 ? 1 : 0
      const sway = Math.sin(t * 0.55) * 0.22 * idle
      const targetY = THREE.MathUtils.clamp(look.x * 0.55 + drag.x + sway + heroT * 0.4, -0.7, 0.7)
      const targetX = THREE.MathUtils.clamp(look.y * 0.24 + drag.y - heroT * 0.1, -0.32, 0.32)
      // Critically-damped-ish spring toward the target.
      rot.vy += (targetY - rot.y) * 0.06
      rot.vx += (targetX - rot.x) * 0.06
      rot.vy *= 0.8
      rot.vx *= 0.8
      rot.y += rot.vy
      rot.x += rot.vx
      pivot.rotation.set(rot.x, rot.y, 0)
      // Key light stays with the camera side the face turns toward.
      uniforms.uKey.value.set(0.6 - rot.y * 0.6, 0.5, 0.8)
      reveal.v += (reveal.to - reveal.v) * 0.05
      uniforms.uReveal.value = reveal.v
      renderer.render(scene, camera)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(frame)
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerdown', onDown)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onUp)
      removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVisibility)
      mesh.geometry.dispose()
      mesh.material.dispose()
      texture.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [src, onReady])

  return <div className="c-portrait-3d" ref={hostRef} aria-hidden="true" />
}
