import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/**
 * The fixed WebGL layer behind the whole page: smoked-glass, iridescent and gold objects floating in the
 * dark. Scrolling dollies the camera down through them, so each section passes objects at a different
 * depth, and the pointer tilts the view. With reduced motion a single still frame is drawn.
 */

// x, y (world units, 0 = hero, negative = further down the page), z, scale, shape, material
const PIECES = [
  [-7.4, 2.4, -3, 1, 'knot', 'glass'],
  [6.9, 2.8, -4.5, 1.25, 'ico', 'iris'],
  [4.2, -2.2, 1.2, 0.55, 'box', 'gold'],
  [-5.8, -0.4, 0.4, 0.5, 'torus', 'gold'],
  [-6.5, -9, -3, 1.4, 'box', 'iris'],
  [6.2, -12, -1.5, 1, 'capsule', 'glass'],
  [-3.8, -17, 0.5, 0.7, 'octa', 'gold'],
  [5.6, -21, -2.5, 1.5, 'knot', 'iris'],
  [-6, -26, -2, 1.2, 'ico', 'glass'],
  [4.6, -31, 0.8, 0.6, 'torus', 'gold'],
  [-5, -36, -1, 1, 'box', 'glass'],
  [6, -41, -3, 1.6, 'ico', 'iris'],
]

function geometryFor(kind) {
  switch (kind) {
    case 'knot':
      return new THREE.TorusKnotGeometry(0.9, 0.3, 220, 32)
    case 'ico':
      return new THREE.IcosahedronGeometry(1.2, 0)
    case 'box':
      return new RoundedBoxGeometry(1.6, 1.6, 1.6, 6, 0.28)
    case 'torus':
      return new THREE.TorusGeometry(1, 0.36, 48, 120)
    case 'capsule':
      return new THREE.CapsuleGeometry(0.6, 1.5, 12, 32)
    default:
      return new THREE.OctahedronGeometry(1.2, 0)
  }
}

function materials() {
  return {
    // Dark smoked glass with a thin-film sheen, like the "Facet" shards.
    iris: new THREE.MeshPhysicalMaterial({
      color: 0x15161b,
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      iridescence: 0.9,
      iridescenceIOR: 1.35,
      iridescenceThicknessMinimum: 250,
      iridescenceThicknessMaximum: 700,
      envMapIntensity: 1.6,
      flatShading: true,
    }),
    // Brushed champagne gold, the page's one accent.
    gold: new THREE.MeshPhysicalMaterial({
      color: 0xd9a35f,
      metalness: 1,
      roughness: 0.24,
      clearcoat: 0.6,
      envMapIntensity: 1.25,
    }),
    // Clear glass that refracts whatever floats behind it.
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xbfd4dc,
      metalness: 0,
      roughness: 0.06,
      transmission: 1,
      thickness: 1.4,
      ior: 1.5,
      iridescence: 0.35,
      envMapIntensity: 1.4,
    }),
  }
}

export function Scene3D({ animate = true }) {
  const hostRef = useRef(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      return // No WebGL: the CSS backdrop carries the page on its own.
    }
    const small = innerWidth < 760
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = envTex
    scene.environmentIntensity = 0.55

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    camera.position.set(0, 0, 14)

    // Warm key from the top right, cool teal rim from behind on the left: a film-lighting setup.
    const key = new THREE.DirectionalLight(0xffd6a0, 2.4)
    key.position.set(6, 8, 6)
    const rim = new THREE.DirectionalLight(0x4fd1c5, 2.2)
    rim.position.set(-8, 2, -6)
    const fill = new THREE.PointLight(0x8a7dff, 18, 30)
    fill.position.set(0, -4, 6)
    scene.add(key, rim, fill)

    const mats = materials()
    const geos = {}
    const group = new THREE.Group()
    scene.add(group)
    const items = PIECES.filter((_, i) => !small || (i > 1 && i % 3 !== 2)).map(([x, y, z, s, kind, mat], i) => {
      geos[kind] ??= geometryFor(kind)
      const mesh = new THREE.Mesh(geos[kind], mats[mat])
      // On phones, pull pieces in toward the edges of the narrow frame.
      const px = small ? x * 0.32 : x
      mesh.position.set(px, y, z)
      mesh.scale.setScalar(small ? s * 0.55 : s)
      mesh.rotation.set(i * 0.7, i * 1.3, i * 0.4)
      group.add(mesh)
      return { mesh, base: new THREE.Vector3(px, y, z), spin: 0.12 + (i % 4) * 0.05, phase: i * 1.7 }
    })

    // The camera travels this far down by the end of the page.
    const SPAN = 44
    let scrollT = 0
    let target = { x: 0, y: 0 }
    const pointer = { x: 0, y: 0 }

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight
      scrollT = max > 0 ? scrollY / max : 0
    }
    const onPointer = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      target = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 }
    }

    resize()
    onScroll()
    addEventListener('resize', resize)
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('pointermove', onPointer, { passive: true })

    const start = performance.now()
    let raf = 0
    let camY = 0
    const frame = () => {
      const t = (performance.now() - start) / 1000
      pointer.x += (target.x - pointer.x) * 0.05
      pointer.y += (target.y - pointer.y) * 0.05
      camY += (-scrollT * SPAN - camY) * 0.08
      camera.position.set(pointer.x * 1.6, camY - pointer.y * 1.1, 14)
      camera.lookAt(pointer.x * 0.4, camY, 0)
      for (const { mesh, base, spin, phase } of items) {
        mesh.rotation.x += spin * 0.012
        mesh.rotation.y += spin * 0.018
        mesh.position.y = base.y + Math.sin(t * 0.6 + phase) * 0.35
        mesh.position.x = base.x + Math.cos(t * 0.4 + phase) * 0.18
      }
      fill.position.y = camY - 4
      renderer.render(scene, camera)
      raf = requestAnimationFrame(frame)
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && animate) raf = requestAnimationFrame(frame)
    }

    if (animate) {
      raf = requestAnimationFrame(frame)
      document.addEventListener('visibilitychange', onVisibility)
    } else {
      // One still frame; redraw on scroll so the pieces still sit at the right depth.
      const still = () => {
        camera.position.set(0, -scrollT * SPAN, 14)
        camera.lookAt(0, -scrollT * SPAN, 0)
        renderer.render(scene, camera)
      }
      still()
      addEventListener('scroll', still, { passive: true })
      addEventListener('resize', still)
      items.still = still
    }

    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener('scroll', onScroll)
      removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      if (items.still) {
        removeEventListener('scroll', items.still)
        removeEventListener('resize', items.still)
      }
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      envTex.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [animate])

  return <div className="cine-scene" ref={hostRef} aria-hidden="true" />
}
