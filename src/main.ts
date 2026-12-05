import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// ---------------------------------------------------------------------------
// Treasure King — Phase 2: full gameplay loop.
// Sail the black-sail pirate ship, sink the 3 enemy ships (red / blue /
// purple flags, one guarding each island) with cannons, dig up treasure,
// spend gold on upgrades, take over all 3 islands and become Pirate King.
// No characters, islands dead steady, no fog, bright colours, landscape.
// ---------------------------------------------------------------------------

const PIRATE = `${import.meta.env.BASE_URL}assets/kenney/pirate`

// --- Balance (fair on purpose — the player must never be sunk in seconds) ---
const PLAYER_MAX_HULL = 100
const PLAYER_BASE_SPEED = 10
const PLAYER_ACCEL = 7
const PLAYER_REVERSE_MAX = 3.5
const PLAYER_TURN = 0.9 // rad/s at speed
const PLAYER_CANNON_RANGE = 45
const PLAYER_CANNON_BASE_CD = 1.2
const PLAYER_CANNON_BALL_SPEED = 42
const ENEMY_HP = 3
const ENEMY_FIRE_RANGE = 40
const ENEMY_FIRE_INTERVAL = 3.5
const ENEMY_FIRE_FIRST_DELAY = 2.5
const ENEMY_FIRE_GRACE = 5 // seconds after PLAY before any enemy may fire
const ENEMY_BALL_DAMAGE = 9
const ENEMY_BALL_SPEED = 30
const DIG_GOLD = 100
const UPGRADE_PRICES = [50, 100, 200]
const WORLD_BOUND = 110

interface WindowFlags {
  __kenneyLoaded: string[]
  __kenneyFailed: string[]
  __fps: number
  __worldReady: boolean
  __camPos: number[]
  __state: {
    phase: string
    gold: number
    hull: number
    maxHull: number
    islands: number
    playerPos: [number, number]
    speed: number
    enemies: { hp: number; sunk: boolean; pos: [number, number] }[]
    digAvailable: boolean
    heading: number
    playTime: number
  }
  __setHull: (n: number) => void
  __teleport: (x: number, z: number) => void
}
const W = window as unknown as WindowFlags
W.__kenneyLoaded = []
W.__kenneyFailed = []
W.__fps = 0
W.__worldReady = false
W.__camPos = [0, 0, 0]
W.__state = {
  phase: 'menu',
  gold: 0,
  hull: PLAYER_MAX_HULL,
  maxHull: PLAYER_MAX_HULL,
  islands: 0,
  playerPos: [-12, 24],
  speed: 0,
  enemies: [],
  digAvailable: false,
  heading: 0,
  playTime: 0,
}

// --- DOM ---------------------------------------------------------------
const menuEl = document.getElementById('menu') as HTMLDivElement
const playBtn = document.getElementById('play-btn') as HTMLButtonElement
const backBtn = document.getElementById('back-btn') as HTMLButtonElement
const loadingPill = document.getElementById('loading-pill') as HTMLDivElement
const holder = document.getElementById('canvas-holder') as HTMLDivElement
const goldEl = document.getElementById('hud-gold') as HTMLSpanElement
const islandsEl = document.getElementById('hud-islands') as HTMLSpanElement
const hullFillEl = document.getElementById('hull-fill') as HTMLDivElement
const hullTextEl = document.getElementById('hull-text') as HTMLSpanElement
const objectiveEl = document.getElementById('objective') as HTMLDivElement
const shopBtn = document.getElementById('shop-btn') as HTMLButtonElement
const steerLEl = document.getElementById('steer-l') as HTMLButtonElement
const steerREl = document.getElementById('steer-r') as HTMLButtonElement
const sailBtn = document.getElementById('sail-btn') as HTMLButtonElement
const fireBtn = document.getElementById('fire-btn') as HTMLButtonElement
const digBtn = document.getElementById('dig-btn') as HTMLButtonElement
const shopPanel = document.getElementById('shop-panel') as HTMLDivElement
const shopCloseBtn = document.getElementById('shop-close') as HTMLButtonElement
const endOverlay = document.getElementById('end-overlay') as HTMLDivElement
const endTitle = document.getElementById('end-title') as HTMLHeadingElement
const endSub = document.getElementById('end-sub') as HTMLParagraphElement
const endBtn = document.getElementById('end-btn') as HTMLButtonElement

// --- Scene state ---------------------------------------------------------
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null

let waterMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> | null = null
let waterBase: Float32Array | null = null
// Only the decorative row boat bobs on its own — player/enemy ships bob
// inside their own update code. Nothing on an island ever moves.
const bobbers: { obj: THREE.Group; phase: number; baseY: number }[] = []
const clouds: THREE.Group[] = []

// Camera: overview while the menu is up; smooth follow behind the ship
// once playing. Drag offsets the view and eases back behind the ship.
let dragAz = 0.25
let dragPolar = 0
let camRadius = 42

// --- Model manifest (scenery only — ships are loaded separately below) ---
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
  // Row boat by the dock (decorative, bobs)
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
  { file: `${PIRATE}/chest.glb`, pos: [-3, 0.9, -32], rotY: -0.3, size: 1.7, mode: 'ground', color: 0x8a6b45 },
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

// --- Game state ----------------------------------------------------------
type Phase = 'menu' | 'playing' | 'won' | 'lost'
let phase: Phase = 'menu'
let paused = false
let playTime = 0 // seconds since the current run started (PLAY / retry)
let gold = 0
let hull = PLAYER_MAX_HULL
let maxHull = PLAYER_MAX_HULL
const upgrades = { speed: 0, cannon: 0, hull: 0 }

interface EnemySpec {
  island: number
  file: string
  size: number
  flagColor: number
  flagName: string
  patrolR: number
  startAngle: number
}

// startAngle is measured from the island centre. The player spawns at
// (-12, 24), which from Island A's centre (-26, 4) is angle ~0.96 rad —
// so Island 1's guard starts on the FAR side (0.96 + PI ≈ 4.1 rad),
// ~50 units from the player, never overlapping it at spawn. The other two
// guards already spawn 36+ units from the player; no enemy may start
// within 25 units of the player spawn.
const ENEMY_SPECS: EnemySpec[] = [
  { island: 0, file: `${PIRATE}/ship-medium.glb`, size: 15, flagColor: 0xe23b3b, flagName: 'red', patrolR: 26, startAngle: 4.1 },
  { island: 1, file: `${PIRATE}/ship-pirate-small.glb`, size: 9, flagColor: 0x2f6df6, flagName: 'blue', patrolR: 22, startAngle: 2.4 },
  { island: 2, file: `${PIRATE}/ship-large.glb`, size: 15, flagColor: 0x9b30d9, flagName: 'purple', patrolR: 20, startAngle: 4.2 },
]

interface Enemy {
  spec: EnemySpec
  group: THREE.Group
  angle: number
  hp: number
  sunk: boolean
  sinkT: number
  fireTimer: number
  inRangeTimer: number
  barSprite: THREE.Sprite
  barCanvas: HTMLCanvasElement
  barCtx: CanvasRenderingContext2D
  barTex: THREE.CanvasTexture
  flag: THREE.Group
  phase: number
}
const enemies: Enemy[] = []

interface Island {
  index: number
  centre: [number, number]
  radius: number
  digPos: [number, number]
  flagPos: [number, number]
  dug: boolean
  taken: boolean
  xMark: THREE.Group | null
  takeFlag: THREE.Group | null
}
const islands: Island[] = [
  { index: 0, centre: [-26, 4], radius: 17, digPos: [-23, 3], flagPos: [-26, -7], dug: false, taken: false, xMark: null, takeFlag: null },
  { index: 1, centre: [30, -16], radius: 13, digPos: [34, -11], flagPos: [36, -19], dug: false, taken: false, xMark: null, takeFlag: null },
  { index: 2, centre: [-4, -36], radius: 11, digPos: [-3, -32], flagPos: [0, -38], dug: false, taken: false, xMark: null, takeFlag: null },
]

const player = {
  group: null as THREE.Group | null,
  x: -12,
  z: 24,
  heading: Math.atan2(-14, -20), // face island A
  speed: 0,
  fireTimer: 0,
  sinkT: 0,
  phase: 0,
}

interface Ball {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  life: number
  from: 'player' | 'enemy'
  dmg: number
}
const balls: Ball[] = []

interface Particle {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  life: number
  maxLife: number
  kind: 'debris' | 'smoke' | 'coin' | 'splash'
  spin: number
}
const particles: Particle[] = []

// Input state (touch buttons + keyboard share these)
const input = { sail: false, reverse: false, left: false, right: false }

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

// Sand height at a point (top of the mound, or -0.4 on open water).
function groundY(x: number, z: number): number {
  let y = -0.4
  for (const [cx, cz, rad, topH] of MOUNDS) {
    const d = Math.hypot(x - cx, z - cz)
    if (d < rad) {
      const h = topH * Math.sqrt(1 - (d / rad) ** 2) - 0.4
      y = Math.max(y, h)
    }
  }
  return y
}

// Wave height factor at a sea point: 0 right at an island's shore, 1 out in
// open water. Keeps the waterline on the sand perfectly still, so the
// islands look anchored and never appear to move.
function waveDamp(x: number, z: number): number {
  let f = 1
  for (const [cx, cz, rad] of MOUNDS) {
    const d = Math.hypot(x - cx, z - cz)
    const m = THREE.MathUtils.smoothstep(d, rad + 4, rad + 22)
    f = Math.min(f, m)
  }
  return f
}

function maxSpeed(): number {
  return PLAYER_BASE_SPEED + 2 * upgrades.speed
}
function cannonCooldown(): number {
  return Math.max(0.45, PLAYER_CANNON_BASE_CD - 0.25 * upgrades.cannon)
}
function cannonDamage(): number {
  return upgrades.cannon >= 3 ? 2 : 1
}

// --- Flag + marker builders ------------------------------------------------
// A small low-poly flag: pole + coloured cloth. Enemy flags are tinted
// red / blue / purple so each enemy is easy to tell apart; the player's
// ship flag is gold and the takeover flag on a taken island is gold too.
function makeFlag(color: number, poleH: number, flagW: number, flagH: number): THREE.Group {
  const g = new THREE.Group()
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, poleH, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2f, flatShading: true, roughness: 1 }),
  )
  pole.position.y = poleH / 2
  pole.castShadow = true
  g.add(pole)
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(flagW, flagH),
    new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, flatShading: true, roughness: 0.8 }),
  )
  cloth.position.set(flagW / 2 + 0.05, poleH - flagH / 2 - 0.1, 0)
  cloth.castShadow = true
  g.add(cloth)
  return g
}

// Gold X mark on the sand where treasure is buried. Pulses gently.
function makeXMark(): THREE.Group {
  const g = new THREE.Group()
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc233, flatShading: true, roughness: 0.35, metalness: 0.35, emissive: 0xc06140 })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 8, 24), gold)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.12
  g.add(ring)
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.3), gold)
    bar.rotation.y = a
    bar.position.y = 0.12
    g.add(bar)
  }
  return g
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

  // Treasure X marks + takeover flags (hidden until the island is yours)
  for (const isl of islands) {
    const x = makeXMark()
    x.position.set(isl.digPos[0], groundY(isl.digPos[0], isl.digPos[1]) + 0.1, isl.digPos[1])
    s.add(x)
    isl.xMark = x
    const tf = makeFlag(0xffc233, 4.5, 2.2, 1.4)
    tf.position.set(isl.flagPos[0], groundY(isl.flagPos[0], isl.flagPos[1]), isl.flagPos[1])
    tf.visible = false
    s.add(tf)
    isl.takeFlag = tf
  }

  // Kenney models (async, with primitive placeholders as fallback)
  const manager = new THREE.LoadingManager()
  manager.onLoad = () => {
    loadingPill.style.display = 'none'
    W.__worldReady = true
  }
  const loader = new GLTFLoader(manager)

  const loadModel = (
    spec: ModelSpec,
    onLoaded: (group: THREE.Group, inner: THREE.Group) => void,
  ): THREE.Group => {
    const group = new THREE.Group()
    group.position.set(spec.pos[0], spec.pos[1], spec.pos[2])
    group.rotation.y = spec.rotY
    if (spec.tilt) group.rotation.z = spec.tilt
    const placeholder = makePlaceholder(spec.size, spec.color)
    group.add(placeholder)
    s.add(group)
    loader.load(
      spec.file,
      (gltf) => {
        const inner = gltf.scene as THREE.Group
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
        onLoaded(group, inner)
      },
      undefined,
      () => {
        // Keep the placeholder so the scene still reads; record the miss.
        W.__kenneyFailed.push(spec.file)
        // eslint-disable-next-line no-console
        console.warn('[Treasure King] Kenney model failed to load:', spec.file)
        onLoaded(group, group)
      },
    )
    return group
  }

  // Scenery
  for (const spec of MODELS) {
    const group = loadModel(spec, () => {})
    if (spec.bob) {
      // Only the decorative row boat bobs on its own.
      bobbers.push({ obj: group, phase: Math.random() * Math.PI * 2, baseY: spec.pos[1] })
    }
  }

  // Player ship — black-sail skull pirate ship, controllable.
  const playerSpec: ModelSpec = {
    file: `${PIRATE}/ship-pirate-large.glb`,
    pos: [player.x, 0, player.z],
    rotY: player.heading,
    size: 17,
    mode: 'float',
    color: 0x6b4a2f,
  }
  player.group = loadModel(playerSpec, (_group, inner) => {
    // The model's own little flags are dark grey and unreadable, and the
    // red-flag enemy spawns right next to the player — so the player's ship
    // looked like the enemy it has to sink. Make the model's flags solid
    // black, so nothing on the player's ship can read as red/blue/purple.
    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x141414,
      roughness: 0.85,
      side: THREE.DoubleSide,
    })
    inner.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh && mesh.name.toLowerCase().includes('flag')) {
        mesh.material = blackMat
      }
    })
  })
  player.phase = Math.random() * Math.PI * 2
  // Big GOLD flag on the player's mast (same size treatment as the enemy
  // flags) — the player must read at a glance, never as the red/blue/
  // purple enemy. Black was tried first and vanished against the player's
  // own black sails; gold pops against the sails, the sky and the sea, and
  // gold is already the player's colour (X marks, takeover flags, coins).
  // Enemy flags are untouched.
  const playerFlag = makeFlag(0xffc233, 17 * 0.55, 17 * 0.3, 17 * 0.2)
  playerFlag.position.set(0, 17 * 0.28, -17 * 0.05)
  player.group.add(playerFlag)

  // Enemy ships — one guarding each island, each with its own flag colour.
  for (const spec of ENEMY_SPECS) {
    const isl = islands[spec.island]
    const startX = isl.centre[0] + spec.patrolR * Math.cos(spec.startAngle)
    const startZ = isl.centre[1] + spec.patrolR * Math.sin(spec.startAngle)
    const enemySpec: ModelSpec = {
      file: spec.file,
      pos: [startX, 0, startZ],
      rotY: -spec.startAngle,
      size: spec.size,
      mode: 'float',
      color: 0x6b4a2f,
    }
    const group = loadModel(enemySpec, () => {})
    // Coloured flag on the mast so each enemy is easy to tell apart.
    const flag = makeFlag(spec.flagColor, spec.size * 0.55, spec.size * 0.3, spec.size * 0.2)
    flag.position.set(0, spec.size * 0.28, -spec.size * 0.05)
    group.add(flag)
    // Health bar sprite above the ship (canvas texture, redrawn on damage).
    const barCanvas = document.createElement('canvas')
    barCanvas.width = 128
    barCanvas.height = 16
    const barCtx = barCanvas.getContext('2d')!
    const barTex = new THREE.CanvasTexture(barCanvas)
    const barSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: barTex, depthTest: true, transparent: true }),
    )
    barSprite.scale.set(7, 0.9, 1)
    barSprite.position.y = spec.size * 0.62
    group.add(barSprite)
    const enemy: Enemy = {
      spec,
      group,
      angle: spec.startAngle,
      hp: ENEMY_HP,
      sunk: false,
      sinkT: 0,
      fireTimer: ENEMY_FIRE_INTERVAL,
      inRangeTimer: 0,
      barSprite,
      barCanvas,
      barCtx,
      barTex,
      flag,
      phase: Math.random() * Math.PI * 2,
    }
    drawEnemyBar(enemy)
    enemies.push(enemy)
  }

  // Drag to look around (pointer events work for mouse + touch).
  // While playing the drag orbits the camera around the player's ship and
  // eases back behind it; on the menu it orbits the overview.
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

  startLoop()
}

// --- Combat + particles ----------------------------------------------------
const ballGeo = new THREE.SphereGeometry(0.55, 10, 8)
const ballMat = new THREE.MeshStandardMaterial({ color: 0x222226, flatShading: true, roughness: 0.4 })
const debrisGeo = new THREE.SphereGeometry(0.5, 8, 6)
const coinGeo = new THREE.SphereGeometry(0.45, 8, 6)
const smokeGeo = new THREE.SphereGeometry(0.9, 8, 6)
const splashGeo = new THREE.TorusGeometry(1, 0.22, 8, 20)

function matFor(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.7,
    transparent: true,
  })
}

function drawEnemyBar(enemy: Enemy): void {
  const ctx = enemy.barCtx
  const w = enemy.barCanvas.width
  const h = enemy.barCanvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(10, 30, 50, 0.85)'
  ctx.fillRect(0, 0, w, h)
  const frac = Math.max(0, enemy.hp / ENEMY_HP)
  ctx.fillStyle = frac > 0.5 ? '#37d67a' : frac > 0.25 ? '#ffc233' : '#e23b3b'
  ctx.fillRect(3, 3, (w - 6) * frac, h - 6)
  enemy.barTex.needsUpdate = true
}

function spawnBall(from: 'player' | 'enemy', origin: THREE.Vector3, vel: THREE.Vector3, dmg: number): void {
  if (!scene) return
  const mesh = new THREE.Mesh(ballGeo, ballMat)
  mesh.position.copy(origin)
  mesh.castShadow = true
  scene.add(mesh)
  balls.push({ mesh, vel: vel.clone(), life: 3, from, dmg })
}

function spawnSplash(pos: THREE.Vector3): void {
  if (!scene) return
  const mesh = new THREE.Mesh(splashGeo, matFor(0xffffff))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(pos.x, 0.3, pos.z)
  scene.add(mesh)
  particles.push({ mesh, vel: new THREE.Vector3(0, 0, 0), life: 0.6, maxLife: 0.6, kind: 'splash', spin: 0 })
}

function spawnExplosion(pos: THREE.Vector3): void {
  if (!scene) return
  const colors: [number, 'debris' | 'smoke' | 'coin'][] = [
    [0xff7b1c, 'debris'],
    [0xffc233, 'debris'],
    [0x888888, 'smoke'],
    [0xffd94d, 'coin'],
  ]
  for (let i = 0; i < 22; i++) {
    const [color, kind] = colors[i % colors.length]
    const geo = kind === 'smoke' ? smokeGeo : kind === 'coin' ? coinGeo : debrisGeo
    const mesh = new THREE.Mesh(geo, matFor(color))
    mesh.position.set(pos.x, pos.y + 1, pos.z)
    mesh.castShadow = false
    scene.add(mesh)
    const a = Math.random() * Math.PI * 2
    const sp = 4 + Math.random() * 9
    particles.push({
      mesh,
      vel: new THREE.Vector3(Math.cos(a) * sp, 4 + Math.random() * 8, Math.sin(a) * sp),
      life: 0.9 + Math.random() * 0.7,
      maxLife: 1.6,
      kind,
      spin: Math.random() * 6,
    })
  }
  spawnSplash(pos)
}

function spawnCoins(pos: THREE.Vector3): void {
  if (!scene) return
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(coinGeo, matFor(0xffd94d))
    mesh.position.set(pos.x, pos.y + 1, pos.z)
    scene.add(mesh)
    const a = Math.random() * Math.PI * 2
    const sp = 2 + Math.random() * 5
    particles.push({
      mesh,
      vel: new THREE.Vector3(Math.cos(a) * sp, 5 + Math.random() * 6, Math.sin(a) * sp),
      life: 0.9 + Math.random() * 0.5,
      maxLife: 1.4,
      kind: 'coin',
      spin: Math.random() * 8,
    })
  }
}

function nearestEnemyInRange(): Enemy | null {
  let best: Enemy | null = null
  let bestD = PLAYER_CANNON_RANGE
  for (const e of enemies) {
    if (e.sunk) continue
    const d = Math.hypot(e.group.position.x - player.x, e.group.position.z - player.z)
    if (d < bestD) {
      bestD = d
      best = e
    }
  }
  return best
}

function firePlayer(): void {
  if (phase !== 'playing' || paused || !player.group) return
  if (player.fireTimer > 0) return
  const target = nearestEnemyInRange()
  if (!target) return
  player.fireTimer = cannonCooldown()
  const from = new THREE.Vector3(player.x, 2.2, player.z)
  const tp = target.group.position
  const dist = Math.hypot(tp.x - player.x, tp.z - player.z)
  // Lead the target a little — enemy ships keep moving on patrol.
  const lead = (dist / PLAYER_CANNON_BALL_SPEED) * 0.7
  const tx = tp.x + Math.sin(-target.angle) * 1.2 * lead
  const tz = tp.z + Math.cos(-target.angle) * 1.2 * lead
  const dir = new THREE.Vector3(tx - from.x, 0, tz - from.z).normalize()
  spawnBall('player', from, new THREE.Vector3(dir.x * PLAYER_CANNON_BALL_SPEED, 3, dir.z * PLAYER_CANNON_BALL_SPEED), cannonDamage())
}

function fireEnemy(enemy: Enemy): void {
  if (!player.group || phase !== 'playing') return
  const from = enemy.group.position.clone()
  from.y = 2.2
  const dist = Math.hypot(player.x - from.x, player.z - from.z)
  const lead = (dist / ENEMY_BALL_SPEED) * 0.5
  const px = player.x + Math.sin(player.heading) * player.speed * lead
  const pz = player.z + Math.cos(player.heading) * player.speed * lead
  // A little inaccuracy so shots are dodgeable.
  const sx = (Math.random() - 0.5) * 5
  const sz = (Math.random() - 0.5) * 5
  const dir = new THREE.Vector3(px + sx - from.x, 0, pz + sz - from.z).normalize()
  spawnBall('enemy', from, new THREE.Vector3(dir.x * ENEMY_BALL_SPEED, 3, dir.z * ENEMY_BALL_SPEED), ENEMY_BALL_DAMAGE)
}

function damagePlayer(dmg: number): void {
  if (phase !== 'playing') return
  hull = Math.max(0, hull - dmg)
  hullTextEl.textContent = `${hull}`
  hullFillEl.style.width = `${(hull / maxHull) * 100}%`
  // Red flash on the hull bar so hits read clearly.
  hullFillEl.style.background = '#ff5a3c'
  window.setTimeout(() => {
    hullFillEl.style.background = ''
  }, 180)
  if (hull <= 0) {
    phase = 'lost'
    player.sinkT = 0.0001 // start the sinking animation
    showEnd(false)
  }
}

function sinkEnemy(enemy: Enemy): void {
  enemy.sunk = true
  enemy.sinkT = 0.0001
  enemy.barSprite.visible = false
  enemy.flag.visible = false
  spawnExplosion(enemy.group.position.clone())
  updateObjective()
}

function hitEnemy(enemy: Enemy, dmg: number): void {
  if (enemy.sunk) return
  enemy.hp -= dmg
  drawEnemyBar(enemy)
  // Hit flash: quick scale pulse on the ship.
  enemy.group.scale.setScalar(1.12)
  window.setTimeout(() => enemy.group.scale.setScalar(1), 120)
  if (enemy.hp <= 0) sinkEnemy(enemy)
}

// --- Digging + takeover ------------------------------------------------------
function nearestDigIsland(): Island | null {
  for (const isl of islands) {
    if (isl.dug || isl.taken) continue
    const enemy = enemies[isl.index]
    if (!enemy || !enemy.sunk) continue
    const d = Math.hypot(player.x - isl.centre[0], player.z - isl.centre[1])
    if (d < isl.radius + 12) return isl
  }
  return null
}

function digTreasure(): void {
  const isl = nearestDigIsland()
  if (!isl || phase !== 'playing' || paused) return
  isl.dug = true
  gold += DIG_GOLD
  if (isl.xMark) isl.xMark.visible = false
  spawnCoins(new THREE.Vector3(isl.digPos[0], groundY(isl.digPos[0], isl.digPos[1]) + 1, isl.digPos[1]))
  checkTakeover(isl)
  updateHUD()
  updateObjective()
}

function checkTakeover(isl: Island): void {
  const enemy = enemies[isl.index]
  if (!enemy || !enemy.sunk || !isl.dug || isl.taken) return
  isl.taken = true
  if (isl.takeFlag) isl.takeFlag.visible = true
  updateHUD()
  updateObjective()
  const takenCount = islands.filter((i) => i.taken).length
  if (takenCount >= 3) {
    phase = 'won'
    showEnd(true)
  }
}

// --- Upgrades -----------------------------------------------------------------
const UPGRADE_DEFS = [
  { key: 'speed' as const, name: '⚡ Faster Ship', desc: '+2 sail speed per level' },
  { key: 'cannon' as const, name: '💣 Stronger Cannons', desc: 'Faster fire, Lv 3 hits double' },
  { key: 'hull' as const, name: '🛡️ More Hull', desc: '+50 max hull + full repair' },
]

function refreshShop(): void {
  for (const def of UPGRADE_DEFS) {
    const lvl = upgrades[def.key]
    const row = document.getElementById(`shop-${def.key}`) as HTMLDivElement
    const lvlEl = row.querySelector('.shop-lvl') as HTMLSpanElement
    const buyBtn = row.querySelector('.shop-buy') as HTMLButtonElement
    lvlEl.textContent = `Lv ${lvl}/3`
    if (lvl >= 3) {
      buyBtn.textContent = 'MAX'
      buyBtn.disabled = true
    } else {
      const price = UPGRADE_PRICES[lvl]
      buyBtn.textContent = `🪙 ${price}`
      buyBtn.disabled = gold < price
    }
  }
  const goldEl2 = document.getElementById('shop-gold') as HTMLSpanElement
  goldEl2.textContent = `${gold}`
}

function buyUpgrade(key: 'speed' | 'cannon' | 'hull'): void {
  const lvl = upgrades[key]
  if (lvl >= 3) return
  const price = UPGRADE_PRICES[lvl]
  if (gold < price) return
  gold -= price
  upgrades[key] = lvl + 1
  if (key === 'hull') {
    maxHull = PLAYER_MAX_HULL + 50 * upgrades.hull
    hull = maxHull // full repair on purchase
  }
  updateHUD()
  refreshShop()
}

function openShop(): void {
  if (phase !== 'playing') return
  paused = true
  digBtn.classList.remove('show')
  refreshShop()
  shopPanel.classList.remove('hidden')
}

function closeShop(): void {
  paused = false
  shopPanel.classList.add('hidden')
}

// --- Win / lose / reset --------------------------------------------------------
function showEnd(won: boolean): void {
  paused = true
  digBtn.classList.remove('show')
  fireBtn.classList.remove('ready')
  endTitle.textContent = won ? '🏆 PIRATE KING!' : '💥 SUNK!'
  endSub.textContent = won
    ? `You took all 3 islands and ruled the seas — with ${gold} gold!`
    : 'Your ship went down… but a true pirate always sails again.'
  endBtn.textContent = won ? '▶ PLAY AGAIN' : '↻ RETRY'
  endOverlay.classList.remove('hidden')
}

function resetRun(): void {
  gold = 0
  hull = PLAYER_MAX_HULL
  maxHull = PLAYER_MAX_HULL
  upgrades.speed = 0
  upgrades.cannon = 0
  upgrades.hull = 0
  player.x = -12
  player.z = 24
  player.heading = Math.atan2(-14, -20)
  player.speed = 0
  player.fireTimer = 0
  player.sinkT = 0
  playTime = 0
  if (player.group) {
    player.group.position.set(player.x, 0, player.z)
    player.group.rotation.set(0, player.heading, 0)
    player.group.visible = true
  }
  for (const e of enemies) {
    e.hp = ENEMY_HP
    e.sunk = false
    e.sinkT = 0
    e.fireTimer = ENEMY_FIRE_INTERVAL
    e.inRangeTimer = 0
    e.angle = e.spec.startAngle
    e.group.visible = true
    e.group.rotation.set(0, -e.angle, 0)
    e.barSprite.visible = true
    e.flag.visible = true
    drawEnemyBar(e)
  }
  for (const isl of islands) {
    isl.dug = false
    isl.taken = false
    if (isl.xMark) isl.xMark.visible = true
    if (isl.takeFlag) isl.takeFlag.visible = false
  }
  for (const b of balls) {
    if (scene) scene.remove(b.mesh)
  }
  balls.length = 0
  for (const p of particles) {
    if (scene) scene.remove(p.mesh)
  }
  particles.length = 0
  paused = false
  phase = 'playing'
  endOverlay.classList.add('hidden')
  shopPanel.classList.add('hidden')
  dragAz = 0
  dragPolar = 0
  updateHUD()
  updateObjective()
}

// --- HUD -----------------------------------------------------------------------
function updateHUD(): void {
  goldEl.textContent = `${gold}`
  const taken = islands.filter((i) => i.taken).length
  islandsEl.textContent = `${taken}/3`
  hullFillEl.style.width = `${Math.max(0, (hull / maxHull) * 100)}%`
  hullTextEl.textContent = `${hull}`
}

function updateObjective(): void {
  if (phase === 'won') {
    objectiveEl.textContent = '🏆 You are the Pirate King!'
    return
  }
  if (phase === 'lost') {
    objectiveEl.textContent = '💥 Sunk! Tap RETRY to sail again.'
    return
  }
  for (const isl of islands) {
    if (isl.taken) continue
    const enemy = enemies[isl.index]
    if (!enemy) continue
    if (!enemy.sunk) {
      objectiveEl.textContent = `Sink the ${enemy.spec.flagName}-flag ship guarding Island ${isl.index + 1}!`
      return
    }
    if (!isl.dug) {
      objectiveEl.textContent = `Island ${isl.index + 1} guard sunk! Sail to the shore and DIG!`
      return
    }
  }
  objectiveEl.textContent = 'Take every island!'
}

// --- Per-frame updates -------------------------------------------------------
function hitsIsland(x: number, z: number): boolean {
  for (const [cx, cz, rad] of MOUNDS) {
    if (Math.hypot(x - cx, z - cz) < rad + 5) return true
  }
  return false
}

function updatePlayer(dt: number, t: number): void {
  const g = player.group
  if (!g) return
  if (player.sinkT > 0) {
    // Sinking — no more steering, ship goes down.
    player.sinkT = Math.min(1, player.sinkT + dt / 2.5)
    player.speed = 0
    g.position.y = -player.sinkT * 7
    g.rotation.z = player.sinkT * 0.55
    return
  }
  // Steering — needs a little speed to bite, like a real ship.
  const turnFactor = THREE.MathUtils.clamp(Math.abs(player.speed) / 4, 0, 1)
  if (input.left) player.heading += PLAYER_TURN * turnFactor * dt
  if (input.right) player.heading -= PLAYER_TURN * turnFactor * dt
  // Sail / reverse / drag
  if (input.sail) {
    player.speed = Math.min(maxSpeed(), player.speed + PLAYER_ACCEL * dt)
  } else if (input.reverse) {
    player.speed = Math.max(-PLAYER_REVERSE_MAX, player.speed - PLAYER_ACCEL * dt)
  } else {
    const drag = 6 * dt
    player.speed = Math.abs(player.speed) <= drag ? 0 : player.speed - Math.sign(player.speed) * drag
  }
  player.fireTimer = Math.max(0, player.fireTimer - dt)
  // Move, sliding along island shores instead of sailing through them.
  const nx = player.x + Math.sin(player.heading) * player.speed * dt
  const nz = player.z + Math.cos(player.heading) * player.speed * dt
  if (!hitsIsland(nx, player.z)) player.x = nx
  if (!hitsIsland(player.x, nz)) player.z = nz
  // World bounds — the open sea ends here (bigger map is a later phase).
  const d0 = Math.hypot(player.x, player.z)
  if (d0 > WORLD_BOUND) {
    player.x *= WORLD_BOUND / d0
    player.z *= WORLD_BOUND / d0
  }
  // Don't sail through enemy ships — push out of their hull.
  for (const e of enemies) {
    if (e.sunk) continue
    const dx = player.x - e.group.position.x
    const dz = player.z - e.group.position.z
    const d = Math.hypot(dx, dz)
    if (d < 8 && d > 0.01) {
      player.x = e.group.position.x + (dx / d) * 8
      player.z = e.group.position.z + (dz / d) * 8
    }
  }
  // Apply to the ship: heading + gentle bob on the water.
  g.position.set(player.x, Math.sin(t * 0.9 + player.phase) * 0.12, player.z)
  g.rotation.y = player.heading
  g.rotation.z = Math.sin(t * 0.7 + player.phase) * 0.02
  g.rotation.x = Math.sin(t * 0.55 + player.phase) * 0.012
}

function updateEnemies(dt: number, t: number): void {
  for (const e of enemies) {
    const g = e.group
    if (e.sunk) {
      if (e.sinkT > 0 && e.sinkT < 1) {
        e.sinkT = Math.min(1, e.sinkT + dt / 2.5)
        g.position.y = -e.sinkT * 7
        g.rotation.z = e.sinkT * 0.55
        if (e.sinkT >= 1) g.visible = false
      }
      continue
    }
    // Slow patrol around its island.
    e.angle += 0.05 * dt
    const isl = islands[e.spec.island]
    const x = isl.centre[0] + e.spec.patrolR * Math.cos(e.angle)
    const z = isl.centre[1] + e.spec.patrolR * Math.sin(e.angle)
    g.position.set(x, Math.sin(t * 0.9 + e.phase) * 0.12, z)
    g.rotation.y = -e.angle
    g.rotation.z = Math.sin(t * 0.7 + e.phase) * 0.02
    g.rotation.x = Math.sin(t * 0.55 + e.phase) * 0.012
    // Shoot back at the player — slowly and fairly. No firing during the
    // 5s grace period after PLAY, and the in-range timer only counts once
    // grace is over, so the 2.5s first-shot delay starts fresh after it.
    const distP = Math.hypot(player.x - x, player.z - z)
    if (phase === 'playing' && playTime > ENEMY_FIRE_GRACE && distP < ENEMY_FIRE_RANGE) {
      e.inRangeTimer += dt
      e.fireTimer -= dt
      if (e.inRangeTimer > ENEMY_FIRE_FIRST_DELAY && e.fireTimer <= 0) {
        fireEnemy(e)
        e.fireTimer = ENEMY_FIRE_INTERVAL
      }
    } else {
      e.inRangeTimer = 0
      e.fireTimer = Math.min(e.fireTimer, 1)
    }
  }
}

function updateBalls(dt: number): void {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i]
    b.life -= dt
    b.vel.y -= 6 * dt
    b.mesh.position.addScaledVector(b.vel, dt)
    const p = b.mesh.position
    let dead = false
    if (p.y <= 0.1) {
      spawnSplash(p)
      dead = true
    } else if (b.life <= 0) {
      dead = true
    } else if (b.from === 'player') {
      for (const e of enemies) {
        if (e.sunk) continue
        const ep = e.group.position
        if (Math.hypot(p.x - ep.x, p.z - ep.z) < 5 && p.y < 7) {
          hitEnemy(e, b.dmg)
          dead = true
          break
        }
      }
    } else if (player.group) {
      const pp = player.group.position
      if (Math.hypot(p.x - pp.x, p.z - pp.z) < 4.5 && p.y < 7 && player.sinkT === 0) {
        damagePlayer(b.dmg)
        dead = true
      }
    }
    if (dead) {
      if (scene) scene.remove(b.mesh)
      balls.splice(i, 1)
    }
  }
}

function updateParticles(dt: number): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]
    p.life -= dt
    if (p.life <= 0) {
      if (scene) scene.remove(p.mesh)
      const m = p.mesh.material as THREE.MeshStandardMaterial
      m.dispose()
      particles.splice(i, 1)
      continue
    }
    if (p.kind === 'splash') {
      const k = 1 + (1 - p.life / p.maxLife) * 4
      p.mesh.scale.setScalar(k)
    } else {
      p.vel.y -= 9 * dt
      p.mesh.position.addScaledVector(p.vel, dt)
      p.mesh.rotation.x += p.spin * dt
      p.mesh.rotation.y += p.spin * dt
    }
    const m = p.mesh.material as THREE.MeshStandardMaterial
    m.opacity = Math.min(1, (p.life / p.maxLife) * 1.5)
  }
}

// --- Input -------------------------------------------------------------------
function holdButton(el: HTMLElement, on: () => void, off: () => void): void {
  const start = (e: PointerEvent) => {
    e.preventDefault()
    try {
      el.setPointerCapture(e.pointerId)
    } catch {
      // Some browsers throw if the pointer is already gone — harmless.
    }
    on()
  }
  const end = () => off()
  el.addEventListener('pointerdown', start)
  el.addEventListener('pointerup', end)
  el.addEventListener('pointercancel', end)
  el.addEventListener('lostpointercapture', end)
  el.addEventListener('contextmenu', (e) => e.preventDefault())
}

holdButton(steerLEl, () => { input.left = true }, () => { input.left = false })
holdButton(steerREl, () => { input.right = true }, () => { input.right = false })
holdButton(sailBtn, () => { input.sail = true }, () => { input.sail = false })
fireBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  firePlayer()
})
digBtn.addEventListener('click', () => digTreasure())
shopBtn.addEventListener('click', () => {
  if (shopPanel.classList.contains('hidden')) openShop()
  else closeShop()
})
shopCloseBtn.addEventListener('click', () => closeShop())
document.querySelectorAll<HTMLButtonElement>('.shop-buy').forEach((btn) => {
  btn.addEventListener('click', () => {
    buyUpgrade(btn.dataset.key as 'speed' | 'cannon' | 'hull')
  })
})
endBtn.addEventListener('click', () => resetRun())

window.addEventListener('keydown', (e) => {
  if (e.repeat) {
    if (e.code === 'Space') e.preventDefault()
    return
  }
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.sail = true
      break
    case 'KeyS':
    case 'ArrowDown':
      input.reverse = true
      break
    case 'KeyA':
    case 'ArrowLeft':
      input.left = true
      break
    case 'KeyD':
    case 'ArrowRight':
      input.right = true
      break
    case 'Space':
      e.preventDefault()
      firePlayer()
      break
    case 'KeyE':
      digTreasure()
      break
    case 'KeyU':
      if (shopPanel.classList.contains('hidden')) openShop()
      else closeShop()
      break
    case 'Escape':
      closeShop()
      break
  }
})
window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.sail = false
      break
    case 'KeyS':
    case 'ArrowDown':
      input.reverse = false
      break
    case 'KeyA':
    case 'ArrowLeft':
      input.left = false
      break
    case 'KeyD':
    case 'ArrowRight':
      input.right = false
      break
  }
})

// --- Animation loop ----------------------------------------------------------
function startLoop(): void {
  const clock = new THREE.Clock()
  let frames = 0
  let fpsTimer = 0
  const animate = () => {
    requestAnimationFrame(animate)
    if (!renderer || !scene || !camera) return
    const dt = Math.min(clock.getDelta(), 0.1)
    const t = clock.elapsedTime
    const playing = phase === 'playing' && !paused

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

    // Decorative row boat rocks gently. Nothing else moves on its own.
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

    // Treasure X marks pulse gently.
    for (const isl of islands) {
      if (isl.xMark && isl.xMark.visible) {
        const s = 1 + Math.sin(t * 2) * 0.07
        isl.xMark.scale.setScalar(s)
      }
    }

    // On the menu the ships still bob gently behind the homepage.
    if (phase === 'menu') {
      if (player.group) {
        player.group.position.y = Math.sin(t * 0.9 + player.phase) * 0.12
        player.group.rotation.z = Math.sin(t * 0.7 + player.phase) * 0.02
        player.group.rotation.x = Math.sin(t * 0.55 + player.phase) * 0.012
      }
      for (const e of enemies) {
        if (e.sunk) continue
        e.group.position.y = Math.sin(t * 0.9 + e.phase) * 0.12
        e.group.rotation.z = Math.sin(t * 0.7 + e.phase) * 0.02
        e.group.rotation.x = Math.sin(t * 0.55 + e.phase) * 0.012
      }
    }

    if (playing) {
      playTime += dt
      updatePlayer(dt, t)
      updateEnemies(dt, t)
      updateBalls(dt)
      // Drag offset eases back to zero so the camera settles behind the ship.
      dragAz *= Math.pow(0.25, dt)
      dragPolar *= Math.pow(0.25, dt)
      // FIRE / DIG button states
      const target = nearestEnemyInRange()
      fireBtn.classList.toggle('ready', target !== null && player.fireTimer <= 0)
      const dig = nearestDigIsland()
      digBtn.classList.toggle('show', dig !== null)
    } else if (phase === 'lost' || phase === 'won') {
      // Keep the sinking animation + particles running on the end screens.
      if (phase === 'lost') updatePlayer(dt, t)
      updateBalls(dt)
    }
    updateParticles(dt)

    // Camera: dead-still overview on the menu; smooth follow behind the
    // player's ship while playing (drag offsets it, then it settles back).
    const aspect = holder.clientWidth / Math.max(holder.clientHeight, 1)
    const viewRadius = camRadius * (aspect < 1 ? 1.7 : 1)
    if (phase === 'menu') {
      const az = dragAz
      const polar = 0.98 + dragPolar
      const target = new THREE.Vector3(-4, 1, -4)
      camera.position.set(
        target.x + viewRadius * Math.sin(polar) * Math.sin(az),
        target.y + viewRadius * Math.cos(polar),
        target.z + viewRadius * Math.sin(polar) * Math.cos(az),
      )
      camera.lookAt(target)
    } else {
      const az = player.heading + Math.PI + dragAz
      const polar = 0.98 + dragPolar
      const target = new THREE.Vector3(player.x, 2, player.z)
      camera.position.set(
        target.x + viewRadius * Math.sin(polar) * Math.sin(az),
        target.y + viewRadius * Math.cos(polar),
        target.z + viewRadius * Math.sin(polar) * Math.cos(az),
      )
      camera.lookAt(target)
    }
    W.__camPos = [camera.position.x, camera.position.y, camera.position.z]

    renderer.render(scene, camera)

    // Probe state (exposed for testing; not shown in the UI)
    W.__state = {
      phase,
      gold,
      hull,
      maxHull,
      islands: islands.filter((i) => i.taken).length,
      playerPos: [Math.round(player.x * 10) / 10, Math.round(player.z * 10) / 10],
      speed: Math.round(player.speed * 10) / 10,
      enemies: enemies.map((e) => ({
      hp: e.hp,
      sunk: e.sunk,
      pos: [Math.round(e.group.position.x * 10) / 10, Math.round(e.group.position.z * 10) / 10] as [number, number],
    })),
      digAvailable: nearestDigIsland() !== null,
      heading: Math.round(player.heading * 100) / 100,
      playTime: Math.round(playTime * 10) / 10,
    }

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
// menu shows the real live game world, not a fake gradient. PLAY starts
// the game; Menu just brings the homepage back (game pauses there).
document.body.classList.add('menu-open')
playBtn.addEventListener('click', () => {
  menuEl.style.display = 'none'
  document.body.classList.remove('menu-open')
  if (phase === 'menu') {
    phase = 'playing'
    playTime = 0
    dragAz = 0
    dragPolar = 0
    updateHUD()
    updateObjective()
  }
})

backBtn.addEventListener('click', () => {
  menuEl.style.display = 'flex'
  document.body.classList.add('menu-open')
  closeShop()
  phase = 'menu'
  dragAz = 0.25
  dragPolar = 0
})

// --- Probe hooks (invisible to players; used by automated testing only) ---
W.__setHull = (n: number) => {
  hull = Math.max(0, n)
  updateHUD()
  if (hull <= 0 && phase === 'playing') {
    phase = 'lost'
    player.sinkT = 0.0001
    showEnd(false)
  }
}
W.__teleport = (x: number, z: number) => {
  player.x = x
  player.z = z
  player.speed = 0
  if (player.group) player.group.position.set(x, 0, z)
}

updateHUD()
updateObjective()
buildWorld()
