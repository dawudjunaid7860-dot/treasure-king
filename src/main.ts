import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// ---------------------------------------------------------------------------
// Treasure King — Phase 1: homepage + 3D world only. NO gameplay.
// The world is a diorama: ships bob gently, water moves, the camera is DEAD
// STILL unless the user drags (no auto-orbit — the islands never move).
// No characters: there are no people anywhere in the world.
// ---------------------------------------------------------------------------

const PIRATE = `${import.meta.env.BASE_URL}assets/kenney/pirate`

interface WindowFlags {
  __kenneyLoaded: string[]
  __kenneyFailed: string[]
  __fps: number
  __worldReady: boolean
  __camPos: number[]
}
const W = window as unknown as WindowFlags
W.__kenneyLoaded = []
W.__kenneyFailed = []
W.__fps = 0
W.__worldReady = false
W.__camPos = [0, 0, 0]

// --- DOM ---------------------------------------------------------------
const menuEl = document.getElementById('menu') as HTMLDivElement
const playBtn = document.getElementById('play-btn') as HTMLButtonElement
const backBtn = document.getElementById('back-btn') as HTMLButtonElement
const loadingPill = document.getElementById('loading-pill') as HTMLDivElement
const holder = document.getElementById('canvas-holder') as HTMLDivElement

// --- Scene state ---------------------------------------------------------
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null

let waterMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> | null = null
let waterBase: Float32Array | null = null
// Only floating ships bob — nothing on an island ever moves.
const bobbers: { obj: THREE.Group; phase: number; baseY: number }[] = []
const clouds: THREE.Group[] = []

// Camera: dead still unless the user drags (drag offsets only, no orbit).
// Default azimuth looks slightly off-axis so no ship sits dead-centre in
// front of the camera; polar is a high ~45° view like the reference pic.
let dragAz = 0.25
let dragPolar = 0
let camRadius = 42

// --- Model manifest ------------------------------------------------------
interface ModelSpec {
  file: string
  pos: [number, number, number]
  rotY: number
  size: number // target longest dimension, world units
  mode: 'ground' | 'float'
  bob?: boolean
  tilt?: number // extra rotation.z for wrecks etc.
  color: number // placeholder colour if the GLB fails to load
}

const MODELS: ModelSpec[] = [
  // Player ship — black-sail skull pirate ship
  { file: `${PIRATE}/ship-pirate-large.glb`, pos: [-12, 0, 24], rotY: -0.5, size: 17, mode: 'float', bob: true, color: 0x6b4a2f },
  // White-sail ship
  { file: `${PIRATE}/ship-large.glb`, pos: [16, 0, 28], rotY: 0.6, size: 15, mode: 'float', bob: true, color: 0x8a6b45 },
  // Green-sail ghost ship
  { file: `${PIRATE}/ship-ghost.glb`, pos: [-42, 0, -16], rotY: 1.3, size: 14, mode: 'float', bob: true, color: 0x7fb8a0 },
  // Small pirate ship near island B
  { file: `${PIRATE}/ship-pirate-small.glb`, pos: [40, 0, 16], rotY: -1.1, size: 9, mode: 'float', bob: true, color: 0x6b4a2f },
  // Row boat by the dock
  { file: `${PIRATE}/boat-row-small.glb`, pos: [43, 0, -3], rotY: 0.4, size: 3.2, mode: 'float', bob: true, color: 0x9a7b4f },

  // --- Island A (main, centre-left) — mound centre (-26, -0.4, 4), R 17 ---
  { file: `${PIRATE}/tower-complete-large.glb`, pos: [-32, 1.0, -2], rotY: 0.4, size: 9, mode: 'ground', color: 0x9aa0b0 },
  { file: `${PIRATE}/tower-complete-small.glb`, pos: [-19, 0.9, 11], rotY: -0.7, size: 7, mode: 'ground', color: 0x8f9bb5 },
  { file: `${PIRATE}/structure.glb`, pos: [-31, 1.0, 13], rotY: 0.9, size: 5, mode: 'ground', color: 0x8a6b45 },
  { file: `${PIRATE}/chest.glb`, pos: [-23, 1.0, 3], rotY: 0.5, size: 1.7, mode: 'ground', color: 0x8a6b45 },
  { file: `${PIRATE}/cannon.glb`, pos: [-28, 1.0, 7], rotY: -0.9, size: 2.4, mode: 'ground', color: 0x333333 },
  { file: `${PIRATE}/flag-pirate-high.glb`, pos: [-26, 1.0, -7], rotY: 0, size: 4.5, mode: 'ground', color: 0x333333 },
  { file: `${PIRATE}/palm-detailed-straight.glb`, pos: [-38, 0.9, 10], rotY: 0.3, size: 5, mode: 'ground', color: 0x4da64d },
  { file: `${PIRATE}/palm-bend.glb`, pos: [-16, 0.9, -3], rotY: 1.8, size: 4.5, mode: 'ground', color: 0x4da64d },
  { file: `${PIRATE}/palm-straight.glb`, pos: [-34, 0.9, 15], rotY: 2.5, size: 4, mode: 'ground', color: 0x4da64d },
  { file: `${PIRATE}/rocks-a.glb`, pos: [-40, 0.6, -2], rotY: 0.8, size: 3.5, mode: 'ground', color: 0x8a8f99 },
  { file: `${PIRATE}/rocks-c.glb`, pos: [-14, 0.7, 8], rotY: 2.0, size: 3, mode: 'ground', color: 0x8a8f99 },
  { file: `${PIRATE}/patch-sand.glb`, pos: [-26, 1.0, 4], rotY: 0.2, size: 11, mode: 'ground', color: 0xf2d49b },
  { file: `${PIRATE}/patch-grass.glb`, pos: [-30, 1.05, 0], rotY: 1.1, size: 6, mode: 'ground', color: 0x7cc46a },
  { file: `${PIRATE}/grass-patch.glb`, pos: [-20, 1.0, 5], rotY: 0, size: 3, mode: 'ground', color: 0x7cc46a },
  { file: `${PIRATE}/barrel.glb`, pos: [-24, 1.0, 6], rotY: 0, size: 1.2, mode: 'ground', color: 0x8a6b45 },
  { file: `${PIRATE}/crate.glb`, pos: [-22, 1.0, 7], rotY: 0.6, size: 1.4, mode: 'ground', color: 0xa0824f },

  // --- Island B (right) — mound centre (30, -0.4, -16), R 13 ---
  { file: `${PIRATE}/tower-watch.glb`, pos: [30, 0.9, -21], rotY: 0.2, size: 7, mode: 'ground', color: 0x8a6b45 },
  { file: `${PIRATE}/structure-platform-dock.glb`, pos: [38, 0.4, -11], rotY: -0.9, size: 9, mode: 'ground', color: 0x9a7b4f },
  { file: `${PIRATE}/chest.glb`, pos: [34, 0.9, -11], rotY: -0.4, size: 1.7, mode: 'ground', color: 0x8a6b45 },
  { file: `${PIRATE}/cannon-mobile.glb`, pos: [26, 0.9, -12], rotY: 1.2, size: 2.2, mode: 'ground', color: 0x333333 },
  { file: `${PIRATE}/flag-pirate.glb`, pos: [36, 0.9, -19], rotY: 0, size: 3.5, mode: 'ground', color: 0x333333 },
  { file: `${PIRATE}/palm-detailed-bend.glb`, pos: [24, 0.9, -20], rotY: 1.0, size: 4.5, mode: 'ground', color: 0x4da64d },
  { file: `${PIRATE}/palm-straight.glb`, pos: [36, 0.9, -22], rotY: 2.2, size: 4, mode: 'ground', color: 0x4da64d },
  { file: `${PIRATE}/rocks-b.glb`, pos: [22, 0.6, -10], rotY: 0.5, size: 3, mode: 'ground', color: 0x8a8f99 },
  { file: `${PIRATE}/patch-sand.glb`, pos: [30, 0.9, -16], rotY: 0.7, size: 9, mode: 'ground', color: 0xf2d49b },
  { file: `${PIRATE}/patch-grass-foliage.glb`, pos: [27, 0.95, -18], rotY: 0.3, size: 5, mode: 'ground', color: 0x7cc46a },
  { file: `${PIRATE}/barrel.glb`, pos: [39, 0.5, -9], rotY: 0, size: 1.2, mode: 'ground', color: 0x8a6b45 },
  { file: `${PIRATE}/crate-bottles.glb`, pos: [33, 0.9, -13], rotY: 0.9, size: 1.4, mode: 'ground', color: 0xa0824f },

  // --- Island C (back) — mound centre (-4, -0.4, -36), R 11 ---
  { file: `${PIRATE}/ship-wreck.glb`, pos: [-7, 0.9, -36], rotY: 0.8, size: 9, mode: 'ground', tilt: 0.18, color: 0x6b4a2f },
  { file: `${PIRATE}/rocks-sand-a.glb`, pos: [3, 0.7, -32], rotY: 0.4, size: 3.5, mode: 'ground', color: 0x9a8f7a },
  { file: `${PIRATE}/rocks-sand-c.glb`, pos: [-12, 0.7, -41], rotY: 1.6, size: 3, mode: 'ground', color: 0x9a8f7a },
  { file: `${PIRATE}/palm-bend.glb`, pos: [2, 0.9, -40], rotY: 2.0, size: 4.5, mode: 'ground', color: 0x4da64d },
  { file: `${PIRATE}/palm-detailed-straight.glb`, pos: [1, 0.9, -31], rotY: 0.6, size: 4, mode: 'ground', color: 0x4da64d },
  { file: `${PIRATE}/crate.glb`, pos: [-1, 0.9, -34], rotY: 0.4, size: 1.4, mode: 'ground', color: 0xa0824f },
  { file: `${PIRATE}/patch-sand-foliage.glb`, pos: [-4, 0.9, -36], rotY: 0.9, size: 8, mode: 'ground', color: 0xf2d49b },
  { file: `${PIRATE}/patch-grass.glb`, pos: [-8, 0.95, -33], rotY: 0.1, size: 5, mode: 'ground', color: 0x7cc46a },
  { file: `${PIRATE}/flag-pirate.glb`, pos: [0, 0.9, -38], rotY: 0, size: 3.5, mode: 'ground', color: 0x333333 },
]

// Island mounds: [centreX, centreZ, radius, topHeight]
const MOUNDS: [number, number, number, number][] = [
  [-26, 4, 17, 1.45],
  [30, -16, 13, 1.1],
  [-4, -36, 11, 0.95],
]

// --- Helpers ---------------------------------------------------------------
function fitToSize(obj: THREE.Object3D, size: number): void {
  const box = new THREE.Box3().setFromObject(obj)
  const dims = new THREE.Vector3()
  box.getSize(dims)
  const maxDim = Math.max(dims.x, dims.y, dims.z) || 1
  const s = size / maxDim
  obj.scale.multiplyScalar(s)
}

function seatOnGround(inner: THREE.Object3D, mode: 'ground' | 'float'): void {
  const box = new THREE.Box3().setFromObject(inner)
  const center = new THREE.Vector3()
  box.getCenter(center)
  inner.position.x -= center.x
  inner.position.z -= center.z
  if (mode === 'ground') {
    inner.position.y -= box.min.y
  } else {
    // Ships float with the hull a little under the waterline
    inner.position.y -= box.min.y + 0.9
  }
}

function makePlaceholder(size: number, color: number): THREE.Mesh {
  const geo = new THREE.BoxGeometry(size * 0.5, size * 0.5, size * 0.5)
  const mat = new THREE.MeshStandardMaterial({ color, flatShading: true })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  return mesh
}

// Vivid bright-blue sky gradient used as the scene background (no fog —
// fog washed the whole scene out and made everything look dull/blurry).
function makeSkyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 512
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#0e8ef5') // vivid blue, top
  g.addColorStop(0.55, '#37b6f5') // bright sky blue
  g.addColorStop(1, '#c4f0ff') // pale bright horizon
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 512)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Wave height factor at a sea point: 0 right at an island's shore, 1 out in
// open water. Keeps the waterline on the sand perfectly still, so the
// islands look anchored and never appear to move.
function waveDamp(x: number, z: number): number {
  let f = 1
  for (const [cx, cz, rad] of MOUNDS) {
    const d = Math.hypot(x - cx, z - cz)
    // Flat well past the waterline, so even the triangle tilt at the shore
    // can't shimmer the shoreline in the render.
    const m = THREE.MathUtils.smoothstep(d, rad + 4, rad + 22)
    f = Math.min(f, m)
  }
  return f
}

// --- World build -----------------------------------------------------------
function buildWorld(): void {
  const r = new THREE.WebGLRenderer({ antialias: true })
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  r.setSize(holder.clientWidth, holder.clientHeight)
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  r.outputColorSpace = THREE.SRGBColorSpace
  // Brighter, punchier colours: ACES tone mapping with a lifted exposure.
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.25
  holder.appendChild(r.domElement)
  renderer = r
  const maxAniso = r.capabilities.getMaxAnisotropy()

  const s = new THREE.Scene()
  // NO fog — it washed everything out. Bright vivid sky gradient instead.
  s.background = makeSkyTexture()
  scene = s

  camera = new THREE.PerspectiveCamera(
    50,
    holder.clientWidth / Math.max(holder.clientHeight, 1),
    0.1,
    3000,
  )

  // Light — strong warm sun + bright sky fill so nothing looks dull
  const hemi = new THREE.HemisphereLight(0xe2f6ff, 0xffe9a8, 1.4)
  s.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff3cf, 2.7)
  sun.position.set(70, 100, 40)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -90
  sun.shadow.camera.right = 90
  sun.shadow.camera.top = 90
  sun.shadow.camera.bottom = -90
  sun.shadow.camera.far = 300
  sun.shadow.bias = -0.0005
  s.add(sun)

  // Sea — big low-poly plane, animated in the loop. Saturated turquoise.
  const seaGeo = new THREE.PlaneGeometry(600, 600, 56, 56)
  seaGeo.rotateX(-Math.PI / 2)
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x0fb8e8,
    flatShading: true,
    roughness: 0.55,
    metalness: 0,
  })
  const sea = new THREE.Mesh(seaGeo, seaMat)
  sea.receiveShadow = true
  s.add(sea)
  waterMesh = sea
  waterBase = (seaGeo.attributes.position.array as Float32Array).slice()

  // Outer sea: a huge flat turquoise plane under the wavy one, so the sea
  // runs to the horizon now that there is no fog to hide the edge.
  const outerGeo = new THREE.PlaneGeometry(2400, 2400)
  outerGeo.rotateX(-Math.PI / 2)
  const outerSea = new THREE.Mesh(
    outerGeo,
    new THREE.MeshStandardMaterial({ color: 0x0aa4d8, flatShading: true, roughness: 0.6 }),
  )
  outerSea.position.y = -0.25
  s.add(outerSea)

  // Sand mounds (low-poly terrain under the Kenney props)
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xffd98c, flatShading: true, roughness: 1 })
  const sandDarkMat = new THREE.MeshStandardMaterial({ color: 0xf5c475, flatShading: true, roughness: 1 })
  for (const [cx, cz, rad, topH] of MOUNDS) {
    const geo = new THREE.SphereGeometry(rad, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)
    const mound = new THREE.Mesh(geo, sandMat)
    mound.scale.y = topH / rad
    mound.position.set(cx, -0.4, cz)
    mound.receiveShadow = true
    mound.castShadow = false
    s.add(mound)
    // A slightly darker wet-sand ring at the waterline
    const ringGeo = new THREE.SphereGeometry(rad * 1.02, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2)
    const ring = new THREE.Mesh(ringGeo, sandDarkMat)
    ring.scale.y = 0.35 / rad
    ring.position.set(cx, -0.55, cz)
    ring.receiveShadow = true
    s.add(ring)
  }

  // Clouds — simple white low-poly puffs drifting overhead
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1 })
  const cloudSpots: [number, number, number][] = [
    [-60, 34, -50],
    [20, 40, -80],
    [70, 32, -30],
    [-10, 44, 40],
    [55, 38, 60],
    [-80, 36, 20],
  ]
  for (const [x, y, z] of cloudSpots) {
    const g = new THREE.Group()
    const puffs: [number, number, number, number][] = [
      [0, 0, 0, 5],
      [5, -0.5, 1, 3.6],
      [-5, -0.5, -1, 3.8],
      [2, 1.2, -1, 3.2],
    ]
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 8, 6), cloudMat)
      puff.position.set(px, py, pz)
      puff.scale.y = 0.55
      g.add(puff)
    }
    g.position.set(x, y, z)
    s.add(g)
    clouds.push(g)
  }

  // Kenney models (async, with primitive placeholders as fallback)
  const manager = new THREE.LoadingManager()
  manager.onLoad = () => {
    loadingPill.style.display = 'none'
    W.__worldReady = true
  }
  const loader = new GLTFLoader(manager)
  for (const spec of MODELS) {
    const group = new THREE.Group()
    group.position.set(spec.pos[0], spec.pos[1], spec.pos[2])
    group.rotation.y = spec.rotY
    if (spec.tilt) group.rotation.z = spec.tilt
    const placeholder = makePlaceholder(spec.size, spec.color)
    group.add(placeholder)
    s.add(group)
    if (spec.bob) {
      // Only floating ships bob — nothing on an island ever moves.
      bobbers.push({
        obj: group,
        phase: Math.random() * Math.PI * 2,
        baseY: spec.pos[1],
      })
    }
    loader.load(
      spec.file,
      (gltf) => {
        const inner = gltf.scene
        fitToSize(inner, spec.size)
        seatOnGround(inner, spec.mode)
        inner.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true
            o.receiveShadow = true
            // Full anisotropy on every loaded texture — keeps sails, tower
            // edges and palm leaves crisp instead of soft/blurry.
            const mesh = o as THREE.Mesh
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
            for (const m of mats) {
              const std = m as THREE.MeshStandardMaterial
              if (std.map) {
                std.map.anisotropy = maxAniso
                std.map.needsUpdate = true
              }
            }
          }
        })
        group.remove(placeholder)
        placeholder.geometry.dispose()
        ;(placeholder.material as THREE.Material).dispose()
        group.add(inner)
        W.__kenneyLoaded.push(spec.file)
      },
      undefined,
      () => {
        // Keep the placeholder so the scene still reads; record the miss.
        W.__kenneyFailed.push(spec.file)
        // eslint-disable-next-line no-console
        console.warn('[Treasure King] Kenney model failed to load:', spec.file)
      },
    )
  }

  // Drag to look around (pointer events work for mouse + touch)
  const el = r.domElement
  let dragging = false
  let lastX = 0
  let lastY = 0
  el.addEventListener('pointerdown', (e) => {
    dragging = true
    lastX = e.clientX
    lastY = e.clientY
    el.setPointerCapture(e.pointerId)
  })
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return
    dragAz += (e.clientX - lastX) * 0.005
    dragPolar = THREE.MathUtils.clamp(dragPolar + (e.clientY - lastY) * 0.003, -0.35, 0.25)
    lastX = e.clientX
    lastY = e.clientY
  })
  const endDrag = () => {
    dragging = false
  }
  el.addEventListener('pointerup', endDrag)
  el.addEventListener('pointercancel', endDrag)
  el.addEventListener('wheel', (e) => {
    e.preventDefault()
    camRadius = THREE.MathUtils.clamp(camRadius + e.deltaY * 0.03, 26, 70)
  }, { passive: false })

  window.addEventListener('resize', () => {
    if (!renderer || !camera) return
    renderer.setSize(holder.clientWidth, holder.clientHeight)
    camera.aspect = holder.clientWidth / Math.max(holder.clientHeight, 1)
    camera.updateProjectionMatrix()
  })

  // Animation loop
  const clock = new THREE.Clock()
  let frames = 0
  let fpsTimer = 0
  const animate = () => {
    requestAnimationFrame(animate)
    if (!renderer || !scene || !camera) return
    const dt = Math.min(clock.getDelta(), 0.1)
    const t = clock.elapsedTime

    // Water waves — damped to flat right at the islands, so the waterline
    // on the sand never moves and the islands look anchored.
    if (waterMesh && waterBase) {
      const pos = waterMesh.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const bx = waterBase[i * 3]
        const bz = waterBase[i * 3 + 2]
        const damp = waveDamp(bx, bz)
        pos.setY(i, (Math.sin(bx * 0.08 + t * 0.9) * 0.16 + Math.sin(bz * 0.06 + t * 0.65) * 0.12) * damp)
      }
      pos.needsUpdate = true
      waterMesh.geometry.computeVertexNormals()
    }

    // Ships rock gently on the water. Nothing else moves.
    for (const b of bobbers) {
      b.obj.rotation.z = Math.sin(t * 0.7 + b.phase) * 0.02
      b.obj.rotation.x = Math.sin(t * 0.55 + b.phase) * 0.012
      b.obj.position.y = b.baseY + Math.sin(t * 0.9 + b.phase) * 0.12
    }

    // Clouds drift
    for (let i = 0; i < clouds.length; i++) {
      clouds[i].position.x += dt * (0.4 + (i % 3) * 0.2)
      if (clouds[i].position.x > 110) clouds[i].position.x = -110
    }

    // Camera is DEAD STILL unless the user drags — no auto-orbit. The
    // islands never drift across the screen.
    const az = dragAz
    const polar = 0.98 + dragPolar
    const target = new THREE.Vector3(-4, 1, -4)
    // In portrait the view is narrow, so pull the camera further back.
    const aspect = holder.clientWidth / Math.max(holder.clientHeight, 1)
    const viewRadius = camRadius * (aspect < 1 ? 1.7 : 1)
    camera.position.set(
      target.x + viewRadius * Math.sin(polar) * Math.sin(az),
      target.y + viewRadius * Math.cos(polar),
      target.z + viewRadius * Math.sin(polar) * Math.cos(az),
    )
    camera.lookAt(target)
    W.__camPos = [camera.position.x, camera.position.y, camera.position.z]

    renderer.render(scene, camera)

    // FPS meter (exposed for the probe; not shown in the UI)
    frames++
    fpsTimer += dt
    if (fpsTimer >= 0.5) {
      W.__fps = Math.round(frames / fpsTimer)
      frames = 0
      fpsTimer = 0
    }
  }
  animate()
}

// --- Menu / world switching ------------------------------------------------
// The world is built on page load and sits behind the homepage, so the
// menu shows the real live game world, not a fake gradient. PLAY just
// hides the menu; Menu just brings it back. The camera is still.
// While the menu is up, the world's own UI (back button, note, hint,
// loading pill) stays hidden so it doesn't show through the menu.
document.body.classList.add('menu-open')
playBtn.addEventListener('click', () => {
  menuEl.style.display = 'none'
  document.body.classList.remove('menu-open')
})

backBtn.addEventListener('click', () => {
  menuEl.style.display = 'flex'
  document.body.classList.add('menu-open')
})

buildWorld()
