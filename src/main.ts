import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// ---------------------------------------------------------------------------
// Treasure King — Phase 3: bigger world, on-foot play, day/night, home castle.
// Sail a bigger sea (8 islands: home base + 7 treasure islands), sink the
// 7 flag-coloured guard ships, get off the ship and walk the islands as a
// Mini Character, find treasure chests, fight enemy pirates on foot, and
// live the day: day -> sunset -> night, then go home, find your bedroom in
// the giant castle and sleep to start a new day. 7/7 islands = Pirate King.
// Phase 2 still works underneath: sailing, cannons, ship digging, gold,
// upgrades, takeover, win/lose screens, HUD, bright look, steady islands.
// ---------------------------------------------------------------------------

const PIRATE = `${import.meta.env.BASE_URL}assets/kenney/pirate`
const MINI = `${import.meta.env.BASE_URL}assets/kenney/mini-characters`
const CASTLE = `${import.meta.env.BASE_URL}assets/kenney/castle`

// --- Balance (fair on purpose — the player must never be sunk in seconds) ---
const PLAYER_MAX_HULL = 100
const PLAYER_BASE_SPEED = 12 // up from 10 — the map is much bigger now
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
const WORLD_BOUND = 320
const SHIP_SCALE = 0.85 // ships read small against the much bigger islands

// --- On-foot balance ---
const WALK_SPEED = 8 // faster than foot enemies (5.5) so you can outrun them
const FOOT_ENEMY_CHASE_SPEED = 5.5
const FOOT_ENEMY_NIGHT_SPEED = 6.8
const FOOT_ENEMY_CHASE_RANGE = 14
const FOOT_ENEMY_TOUCH_DAMAGE = 10
const FOOT_ENEMY_TOUCH_COOLDOWN = 1
const FOOT_ENEMY_HP = 2 // 2 sword hits to beat one
const FOOT_ENEMY_DROP_GOLD = 25
const ATTACK_RANGE = 3
const ATTACK_COOLDOWN = 0.5
const PLAYER_FOOT_MAX_HEALTH = 100
const KNOCKOUT_GOLD_LOSS = 50

// --- Day / night: one full day is 210s — day 120s, sunset 30s, night 60s ---
const DAY_LENGTH = 210
const DAY_DAY_END = 120
const DAY_SUNSET_END = 150

interface WindowFlags {
  __kenneyLoaded: string[]
  __kenneyFailed: string[]
  __fps: number
  __worldReady: boolean
  __camPos: number[]
  __state: {
    phase: string
    mode: string
    gold: number
    hull: number
    maxHull: number
    islands: number
    day: number
    dayPhase: string
    dayTime: number
    footHealth: number
    playerPos: [number, number]
    footPos: [number, number]
    speed: number
    enemies: { hp: number; sunk: boolean; pos: [number, number] }[]
    footEnemiesAlive: number
    footEnemies: { x: number; z: number; hp: number; alive: boolean }[]
    loot: { x: number; z: number; kind: string; taken: boolean }[]
    lootLeft: number
    digAvailable: boolean
    heading: number
    playTime: number
  }
  __setHull: (n: number) => void
  __setFootHealth: (n: number) => void
  __setDayTime: (t: number) => void
  __teleport: (x: number, z: number) => void
  __teleportFoot: (x: number, z: number) => void
  __setHeading: (h: number) => void
}
const W = window as unknown as WindowFlags
W.__kenneyLoaded = []
W.__kenneyFailed = []
W.__fps = 0
W.__worldReady = false
W.__camPos = [0, 0, 0]
W.__state = {
  phase: 'menu',
  mode: 'ship',
  gold: 0,
  hull: PLAYER_MAX_HULL,
  maxHull: PLAYER_MAX_HULL,
  islands: 0,
  day: 1,
  dayPhase: 'day',
  dayTime: 0,
  footHealth: PLAYER_FOOT_MAX_HEALTH,
  playerPos: [0, 132],
  footPos: [0, 0],
  speed: 0,
  enemies: [],
  footEnemiesAlive: 0,
  footEnemies: [],
  loot: [],
  lootLeft: 0,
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
const dayEl = document.getElementById('hud-day') as HTMLSpanElement
const hullFillEl = document.getElementById('hull-fill') as HTMLDivElement
const hullTextEl = document.getElementById('hull-text') as HTMLSpanElement
const footWrapEl = document.getElementById('foot-wrap') as HTMLDivElement
const footFillEl = document.getElementById('foot-fill') as HTMLDivElement
const footTextEl = document.getElementById('foot-text') as HTMLSpanElement
const objectiveEl = document.getElementById('objective') as HTMLDivElement
const shopBtn = document.getElementById('shop-btn') as HTMLButtonElement
const steerLEl = document.getElementById('steer-l') as HTMLButtonElement
const steerREl = document.getElementById('steer-r') as HTMLButtonElement
const sailBtn = document.getElementById('sail-btn') as HTMLButtonElement
const fireBtn = document.getElementById('fire-btn') as HTMLButtonElement
const digBtn = document.getElementById('dig-btn') as HTMLButtonElement
const getoffBtn = document.getElementById('getoff-btn') as HTMLButtonElement
const boardBtn = document.getElementById('board-btn') as HTMLButtonElement
const collectBtn = document.getElementById('collect-btn') as HTMLButtonElement
const attackBtn = document.getElementById('attack-btn') as HTMLButtonElement
const sleepBtn = document.getElementById('sleep-btn') as HTMLButtonElement
const joystickEl = document.getElementById('joystick') as HTMLDivElement
const joyKnobEl = document.getElementById('joy-knob') as HTMLDivElement
const minimapEl = document.getElementById('minimap') as HTMLCanvasElement
const fadeEl = document.getElementById('fade') as HTMLDivElement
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
let sun: THREE.DirectionalLight | null = null
let hemi: THREE.HemisphereLight | null = null
let seaMat: THREE.MeshStandardMaterial | null = null
let sandMat: THREE.MeshStandardMaterial | null = null
let lantern: THREE.PointLight | null = null
let stars: THREE.Points | null = null
let skyDay: THREE.CanvasTexture | null = null
let skySunset: THREE.CanvasTexture | null = null
let skyNight: THREE.CanvasTexture | null = null
let skyCurrent: 'day' | 'sunset' | 'night' = 'day'

let waterMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> | null = null
let waterBase: Float32Array | null = null
// Only the decorative row boat bobs on its own — player/enemy ships bob
// inside their own update code. Nothing on an island ever moves.
const bobbers: { obj: THREE.Group; phase: number; baseY: number }[] = []
const clouds: THREE.Group[] = []

// Camera: overview while the menu is up; smooth follow behind the ship
// once playing (closer follow on foot). Drag offsets the view and eases back.
let dragAz = 0.25
let dragPolar = 0
let camRadius = 42

// --- Island definitions --------------------------------------------------
// Home base (index 7 in MOUNDS) has the castle and no guard ship. The 7
// treasure islands each have a guard ship with its own flag colour.
// startAngle is measured from the island centre. The player spawns at the
// home dock (0, 132) — every guard starts on the FAR side of its island
// from the player, never within 25 units of the spawn.
interface IslandDef {
  name: string
  centre: [number, number]
  radius: number
  topH: number
  flagColor: number
  flagName: string
  guardFile: string | null
  guardSize: number
  patrolR: number
  startAngle: number
  home?: boolean
}

const ISLAND_DEFS: IslandDef[] = [
  { name: 'Island 1', centre: [-90, -40], radius: 42, topH: 3.5, flagColor: 0xe23b3b, flagName: 'red', guardFile: `${PIRATE}/ship-medium.glb`, guardSize: 13, patrolR: 52, startAngle: 4.2 },
  { name: 'Island 2', centre: [110, -60], radius: 38, topH: 3.2, flagColor: 0x2f6df6, flagName: 'blue', guardFile: `${PIRATE}/ship-pirate-small.glb`, guardSize: 8, patrolR: 48, startAngle: 5.2 },
  { name: 'Island 3', centre: [-20, -150], radius: 36, topH: 3.0, flagColor: 0x9b30d9, flagName: 'purple', guardFile: `${PIRATE}/ship-large.glb`, guardSize: 13, patrolR: 46, startAngle: 4.6 },
  { name: 'Island 4', centre: [140, 90], radius: 40, topH: 3.4, flagColor: 0x2fae4e, flagName: 'green', guardFile: `${PIRATE}/ship-medium.glb`, guardSize: 13, patrolR: 50, startAngle: 6.0 },
  { name: 'Island 5', centre: [-160, 90], radius: 38, topH: 3.2, flagColor: 0xff8c1a, flagName: 'orange', guardFile: `${PIRATE}/ship-pirate-small.glb`, guardSize: 8, patrolR: 48, startAngle: 3.4 },
  { name: 'Island 6', centre: [60, -220], radius: 36, topH: 3.0, flagColor: 0xff6fb5, flagName: 'pink', guardFile: `${PIRATE}/ship-large.glb`, guardSize: 13, patrolR: 46, startAngle: 4.9 },
  { name: 'Island 7', centre: [-190, -130], radius: 40, topH: 3.4, flagColor: 0xf5f5f5, flagName: 'white', guardFile: `${PIRATE}/ship-medium.glb`, guardSize: 13, patrolR: 50, startAngle: 4.1 },
  { name: 'Home', centre: [0, 70], radius: 55, topH: 4.5, flagColor: 0xffc233, flagName: 'gold', guardFile: null, guardSize: 0, patrolR: 0, startAngle: 0, home: true },
]

// Island mounds: [centreX, centreZ, radius, topHeight] — treasure islands
// first (indices 0-6), home base last (index 7).
const MOUNDS: [number, number, number, number][] = ISLAND_DEFS.map(
  (d) => [d.centre[0], d.centre[1], d.radius, d.topH] as [number, number, number, number],
)

const HOME = ISLAND_DEFS[7]
const PLAYER_SPAWN: [number, number] = [0, 140] // home dock, south shore —
// 15 units clear of the home island's collider ring. The ship spawns
// FACING Island 1 (the first objective): heading is atan2(dx, dz) because
// the ship moves along (sin h, cos h), so this points the bow at Island 1's
// centre (-90, -40) instead of out to open sea (+z), where a new player's
// first sail took them away from everything.
const PLAYER_SPAWN_HEADING = Math.atan2(
  ISLAND_DEFS[0].centre[0] - PLAYER_SPAWN[0],
  ISLAND_DEFS[0].centre[1] - PLAYER_SPAWN[1],
) // ≈ -2.68 rad, toward Island 1

// --- Game state ----------------------------------------------------------
type Phase = 'menu' | 'playing' | 'won' | 'lost'
type Mode = 'ship' | 'foot'
type DayPhase = 'day' | 'sunset' | 'night'
let phase: Phase = 'menu'
let mode: Mode = 'ship'
let paused = false
let playTime = 0 // seconds since the current run started (PLAY / retry)
let day = 1
let dayTime = 0 // seconds into the current day (0..DAY_LENGTH)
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

const ENEMY_SPECS: EnemySpec[] = ISLAND_DEFS.filter((d) => d.guardFile !== null).map((d, i) => ({
  island: i,
  file: d.guardFile as string,
  size: d.guardSize,
  flagColor: d.flagColor,
  flagName: d.flagName,
  patrolR: d.patrolR,
  startAngle: d.startAngle,
}))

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

interface LootSpot {
  kind: 'buried' | 'chest'
  pos: [number, number]
  amount: number
  taken: boolean
  marker: THREE.Group | null
  ring: THREE.Mesh | null
}

interface FootEnemy {
  group: THREE.Group
  mixer: THREE.AnimationMixer | null
  actions: Record<string, THREE.AnimationAction>
  hp: number
  alive: boolean
  defeatT: number
  home: [number, number]
  waypoints: [number, number][]
  wpIndex: number
  x: number
  z: number
  hitTimer: number
  barSprite: THREE.Sprite
  barCanvas: HTMLCanvasElement
  barCtx: CanvasRenderingContext2D
  barTex: THREE.CanvasTexture
  phase: number
  moving: boolean
}

interface Island {
  def: IslandDef
  index: number
  centre: [number, number]
  radius: number
  digPos: [number, number]
  flagPos: [number, number]
  dug: boolean
  taken: boolean
  xMark: THREE.Group | null
  takeFlag: THREE.Group | null
  loot: LootSpot[]
  footEnemies: FootEnemy[]
}

function islandDirOut(def: IslandDef): [number, number] {
  // Direction from the island centre toward the middle of the map — the
  // side ships approach from, where the main dig chest sits.
  const dx = 0 - def.centre[0]
  const dz = 0 - def.centre[1]
  const len = Math.hypot(dx, dz) || 1
  return [dx / len, dz / len]
}

const islands: Island[] = ISLAND_DEFS.filter((d) => !d.home).map((def, index) => {
  const dir = islandDirOut(def)
  return {
    def,
    index,
    centre: def.centre,
    radius: def.radius,
    digPos: [def.centre[0] + dir[0] * def.radius * 0.5, def.centre[1] + dir[1] * def.radius * 0.5],
    flagPos: [def.centre[0] - dir[0] * def.radius * 0.6, def.centre[1] - dir[1] * def.radius * 0.6],
    dug: false,
    taken: false,
    xMark: null,
    takeFlag: null,
    loot: [],
    footEnemies: [],
  }
})

const homeIsland = {
  centre: HOME.centre,
  radius: HOME.radius,
  loot: [] as LootSpot[],
}

const player = {
  group: null as THREE.Group | null,
  x: PLAYER_SPAWN[0],
  z: PLAYER_SPAWN[1],
  heading: PLAYER_SPAWN_HEADING,
  speed: 0,
  fireTimer: 0,
  sinkT: 0,
  phase: 0,
}

// The on-foot player: a Mini Character who walks the islands.
const walker = {
  group: null as THREE.Group | null,
  mixer: null as THREE.AnimationMixer | null,
  actions: {} as Record<string, THREE.AnimationAction>,
  sword: null as THREE.Group | null,
  x: 0,
  z: 0,
  heading: 0,
  health: PLAYER_FOOT_MAX_HEALTH,
  islandIndex: 7, // index into ISLAND_DEFS (7 = home)
  attackTimer: 0,
  swingT: 0,
  moving: false,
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
const input = { sail: false, reverse: false, left: false, right: false, fwd: false, back: false }
const joyVec = { x: 0, y: 0 } // virtual joystick: x = right, y = forward

// --- Helpers ---------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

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

function makeSkyTexture(top: string, mid: string, horizon: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 512
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, top)
  g.addColorStop(0.55, mid)
  g.addColorStop(1, horizon)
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

function currentDayPhase(): DayPhase {
  if (dayTime < DAY_DAY_END) return 'day'
  if (dayTime < DAY_SUNSET_END) return 'sunset'
  return 'night'
}

// --- Flag + marker builders ------------------------------------------------
// A small low-poly flag: pole + coloured cloth. Enemy flags are tinted
// red / blue / purple / green / orange / pink / white so each enemy is easy
// to tell apart; the player's ship flag is gold and the takeover flag on a
// taken island is gold too.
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

// A simple low-poly bed for the castle bedroom: wooden frame, white
// mattress + pillow, red blanket. Clearly a bed at a glance.
function makeBed(): THREE.Group {
  const g = new THREE.Group()
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6b45, flatShading: true, roughness: 1 })
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f0e0, flatShading: true, roughness: 1 })
  const red = new THREE.MeshStandardMaterial({ color: 0xe23b3b, flatShading: true, roughness: 1 })
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 3.6), wood)
  frame.position.y = 0.35
  frame.castShadow = true
  g.add(frame)
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 3.4), white)
  mattress.position.y = 0.75
  mattress.castShadow = true
  g.add(mattress)
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.25, 0.8), white)
  pillow.position.set(0, 0.95, -1.2)
  g.add(pillow)
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 1.9), red)
  blanket.position.set(0, 0.95, 0.6)
  g.add(blanket)
  // Headboard + footboard so it reads as a bed, not a box.
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.15), wood)
  head.position.set(0, 0.7, -1.8)
  g.add(head)
  const foot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 0.15), wood)
  foot.position.set(0, 0.5, 1.8)
  g.add(foot)
  return g
}

// --- Model manifest --------------------------------------------------------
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

// Scenery is scattered per island with a seeded RNG so the layout is
// stable between loads. Props sit on the sand (y = groundY at that spot).
function buildScenerySpecs(): ModelSpec[] {
  const specs: ModelSpec[] = []
  const palmFiles = [
    `${PIRATE}/palm-detailed-straight.glb`,
    `${PIRATE}/palm-bend.glb`,
    `${PIRATE}/palm-straight.glb`,
    `${PIRATE}/palm-detailed-bend.glb`,
  ]
  const rockFiles = [
    `${PIRATE}/rocks-a.glb`,
    `${PIRATE}/rocks-b.glb`,
    `${PIRATE}/rocks-c.glb`,
    `${PIRATE}/rocks-sand-a.glb`,
    `${PIRATE}/rocks-sand-c.glb`,
  ]
  const grassFiles = [
    `${PIRATE}/patch-grass.glb`,
    `${PIRATE}/patch-grass-foliage.glb`,
    `${PIRATE}/grass-patch.glb`,
  ]
  for (const def of ISLAND_DEFS) {
    const rng = mulberry32(def.centre[0] * 31 + def.centre[1] * 17 + 7)
    const [cx, cz] = def.centre
    const R = def.radius
    const spot = (rMin: number, rMax: number): [number, number] => {
      const a = rng() * Math.PI * 2
      const r = R * (rMin + rng() * (rMax - rMin))
      return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]
    }
    // Sand patch in the middle
    specs.push({ file: `${PIRATE}/patch-sand.glb`, pos: [cx, groundY(cx, cz), cz], rotY: rng() * 6, size: R * 1.15, mode: 'ground', color: 0xf2d49b })
    // Palms
    const palmCount = def.home ? 3 : 4
    for (let i = 0; i < palmCount; i++) {
      const [x, z] = spot(0.45, 0.8)
      specs.push({ file: palmFiles[i % palmFiles.length], pos: [x, groundY(x, z), z], rotY: rng() * 6, size: 5 + rng() * 2, mode: 'ground', color: 0x4da64d })
    }
    // Rocks
    for (let i = 0; i < 3; i++) {
      const [x, z] = spot(0.5, 0.9)
      specs.push({ file: rockFiles[i % rockFiles.length], pos: [x, groundY(x, z), z], rotY: rng() * 6, size: 3 + rng() * 1.5, mode: 'ground', color: 0x8a8f99 })
    }
    // Grass patches
    for (let i = 0; i < 3; i++) {
      const [x, z] = spot(0.3, 0.7)
      specs.push({ file: grassFiles[i % grassFiles.length], pos: [x, groundY(x, z), z], rotY: rng() * 6, size: 4 + rng() * 2, mode: 'ground', color: 0x7cc46a })
    }
    // Barrels + crates
    for (let i = 0; i < 2; i++) {
      const [x, z] = spot(0.35, 0.6)
      specs.push({ file: i === 0 ? `${PIRATE}/barrel.glb` : `${PIRATE}/crate.glb`, pos: [x, groundY(x, z), z], rotY: rng() * 6, size: 1.2 + rng() * 0.3, mode: 'ground', color: 0x8a6b45 })
    }
    if (def.home) {
      // Dock at the south shore + row boat by it
      specs.push({ file: `${PIRATE}/structure-platform-dock.glb`, pos: [0, 0.2, 116], rotY: Math.PI, size: 14, mode: 'ground', color: 0x9a7b4f })
      specs.push({ file: `${PIRATE}/boat-row-small.glb`, pos: [12, 0, 124], rotY: 0.4, size: 3.2, mode: 'float', bob: true, color: 0x9a7b4f })
      continue
    }
    // One landmark per treasure island (tower / wreck / structure)
    const landmark = [
      `${PIRATE}/tower-complete-large.glb`,
      `${PIRATE}/tower-watch.glb`,
      `${PIRATE}/ship-wreck.glb`,
      `${PIRATE}/tower-complete-small.glb`,
      `${PIRATE}/structure.glb`,
      `${PIRATE}/tower-watch.glb`,
      `${PIRATE}/ship-wreck.glb`,
    ][islands.findIndex((i) => i.def === def)]
    const [lx, lz] = spot(0.15, 0.3)
    specs.push({ file: landmark, pos: [lx, groundY(lx, lz), lz], rotY: rng() * 6, size: landmark.includes('wreck') ? 10 : 9, mode: 'ground', tilt: landmark.includes('wreck') ? 0.18 : undefined, color: 0x8f9bb5 })
    // A decorative cannon
    const [kx, kz] = spot(0.35, 0.5)
    specs.push({ file: `${PIRATE}/cannon.glb`, pos: [kx, groundY(kx, kz), kz], rotY: rng() * 6, size: 2.4, mode: 'ground', color: 0x333333 })
    // The ship-dig chest at the dig spot
    const isl = islands.find((i) => i.def === def)!
    specs.push({ file: `${PIRATE}/chest.glb`, pos: [isl.digPos[0], groundY(isl.digPos[0], isl.digPos[1]), isl.digPos[1]], rotY: 0.5, size: 1.8, mode: 'ground', color: 0x8a6b45 })
  }
  return specs
}

// Castle specs — the GIANT castle on the home base island. Square walls
// centred (0, 48), half-size 20 (x -20..20, z 28..68), gate on the south
// wall (gap x -2..2), keep tower at the north (0, 32), bedroom room in the
// north-west corner (x -18..-6, z 30..44, door gap on its south wall).
function buildCastleSpecs(): ModelSpec[] {
  const specs: ModelSpec[] = []
  const wall = (x: number, z: number, rotY: number, size = 10): void => {
    specs.push({ file: `${CASTLE}/wall.glb`, pos: [x, groundY(x, z), z], rotY, size, mode: 'ground', color: 0x9aa0b0 })
  }
  // North + west + east walls (full), south wall with a gate gap
  for (const x of [-15, -5, 5, 15]) wall(x, 28, 0)
  for (const x of [-15, -7, 7, 15]) wall(x, 68, 0)
  for (const z of [33, 43, 53, 63]) wall(-20, z, Math.PI / 2)
  for (const z of [33, 43, 53, 63]) wall(20, z, Math.PI / 2)
  // Gate at the south gap
  specs.push({ file: `${CASTLE}/gate.glb`, pos: [0, groundY(0, 68), 68], rotY: 0, size: 10, mode: 'ground', color: 0x8a6b45 })
  // Corner towers: base + roof stacks
  for (const [tx, tz] of [[-20, 28], [20, 28], [-20, 68], [20, 68]] as [number, number][]) {
    specs.push({ file: `${CASTLE}/tower-square-base.glb`, pos: [tx, groundY(tx, tz), tz], rotY: 0, size: 7, mode: 'ground', color: 0x9aa0b0 })
    specs.push({ file: `${CASTLE}/tower-square-roof.glb`, pos: [tx, groundY(tx, tz) + 7, tz], rotY: 0, size: 7, mode: 'ground', color: 0x8f6b4a })
  }
  // Keep: tall tower stack at the north (0, 32)
  specs.push({ file: `${CASTLE}/tower-square-base.glb`, pos: [0, groundY(0, 32), 32], rotY: 0, size: 8, mode: 'ground', color: 0x9aa0b0 })
  specs.push({ file: `${CASTLE}/tower-square-mid.glb`, pos: [0, groundY(0, 32) + 8, 32], rotY: 0, size: 8, mode: 'ground', color: 0x9aa0b0 })
  specs.push({ file: `${CASTLE}/tower-square-top.glb`, pos: [0, groundY(0, 32) + 16, 32], rotY: 0, size: 8, mode: 'ground', color: 0x9aa0b0 })
  specs.push({ file: `${CASTLE}/tower-square-roof.glb`, pos: [0, groundY(0, 32) + 24, 32], rotY: 0, size: 8, mode: 'ground', color: 0x8f6b4a })
  // Bedroom walls (room x -18..-6, z 30..44, door gap on south wall x -13..-11)
  for (const x of [-15, -9]) wall(x, 30, 0, 6)
  for (const x of [-16.5, -7.5]) wall(x, 44, 0, 6)
  for (const z of [33, 39]) wall(-18, z, Math.PI / 2, 6)
  for (const z of [33, 39]) wall(-6, z, Math.PI / 2, 6)
  return specs
}

// Castle collision: wall segments (axis-aligned) + tower circles. The
// walker slides along them; the gate gap (south wall, x -2..2) and the
// bedroom door gap (x -13..-11 on z=44) are the only ways through.
const CASTLE_WALLS: [number, number, number, number][] = [
  [-20, 28, 20, 28], // north
  [-20, 68, -2, 68], // south, west of gate
  [2, 68, 20, 68], // south, east of gate
  [-20, 28, -20, 68], // west
  [20, 28, 20, 68], // east
  [-18, 30, -6, 30], // bedroom north
  [-18, 44, -13, 44], // bedroom south, west of door
  [-11, 44, -6, 44], // bedroom south, east of door
  [-18, 30, -18, 44], // bedroom west
  [-6, 30, -6, 44], // bedroom east
]
const CASTLE_CIRCLES: [number, number, number][] = [
  [0, 32, 5], // keep tower
  [-20, 28, 4], [20, 28, 4], [-20, 68, 4], [20, 68, 4], // corner towers
]
const BED_POS: [number, number] = [-12, 36]

function blockedByCastle(x: number, z: number): boolean {
  for (const [x1, z1, x2, z2] of CASTLE_WALLS) {
    if (z1 === z2) {
      // horizontal wall
      if (Math.abs(z - z1) < 1.2 && x > Math.min(x1, x2) - 1.2 && x < Math.max(x1, x2) + 1.2) return true
    } else {
      // vertical wall
      if (Math.abs(x - x1) < 1.2 && z > Math.min(z1, z2) - 1.2 && z < Math.max(z1, z2) + 1.2) return true
    }
  }
  for (const [cx, cz, r] of CASTLE_CIRCLES) {
    if (Math.hypot(x - cx, z - cz) < r + 0.8) return true
  }
  return false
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
  // Three sky textures (day / sunset / night) — swapped by the day cycle.
  skyDay = makeSkyTexture('#0e8ef5', '#37b6f5', '#c4f0ff')
  skySunset = makeSkyTexture('#3a2a6e', '#ff7a3c', '#ffd94d')
  skyNight = makeSkyTexture('#020a1e', '#0a1a3a', '#25365e')
  s.background = skyDay
  scene = s

  camera = new THREE.PerspectiveCamera(
    50,
    holder.clientWidth / Math.max(holder.clientHeight, 1),
    0.1,
    3000,
  )

  // Light — strong warm sun + bright sky fill so nothing looks dull.
  // The sun follows the player so its shadows stay crisp on a 320-radius map.
  hemi = new THREE.HemisphereLight(0xe2f6ff, 0xffe9a8, 1.4)
  s.add(hemi)
  sun = new THREE.DirectionalLight(0xfff3cf, 2.7)
  sun.position.set(70, 100, 40)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -160
  sun.shadow.camera.right = 160
  sun.shadow.camera.top = 160
  sun.shadow.camera.bottom = -160
  sun.shadow.camera.far = 500
  sun.shadow.bias = -0.0005
  s.add(sun)
  s.add(sun.target)

  // Lantern: warm light around the player at night (on foot and on ship).
  lantern = new THREE.PointLight(0xffb347, 0, 22, 1.5)
  s.add(lantern)

  // Stars: only visible at night.
  const starGeo = new THREE.BufferGeometry()
  const starPos = new Float32Array(250 * 3)
  for (let i = 0; i < 250; i++) {
    const a = Math.random() * Math.PI * 2
    const e = 0.15 + Math.random() * 1.2
    const rad = 900
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * rad
    starPos[i * 3 + 1] = Math.sin(e) * rad
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * rad
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0 })
  stars = new THREE.Points(starGeo, starMat)
  s.add(stars)

  // Sea — big low-poly plane, animated in the loop. Saturated turquoise.
  const seaGeo = new THREE.PlaneGeometry(800, 800, 64, 64)
  seaGeo.rotateX(-Math.PI / 2)
  seaMat = new THREE.MeshStandardMaterial({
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
  sandMat = new THREE.MeshStandardMaterial({ color: 0xffd98c, flatShading: true, roughness: 1 })
  const sandDarkMat = new THREE.MeshStandardMaterial({ color: 0xf5c475, flatShading: true, roughness: 1 })
  for (const [cx, cz, rad, topH] of MOUNDS) {
    const geo = new THREE.SphereGeometry(rad, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)
    const mound = new THREE.Mesh(geo, sandMat)
    mound.scale.y = topH / rad
    mound.position.set(cx, -0.4, cz)
    mound.receiveShadow = true
    mound.castShadow = false
    s.add(mound)
    // A slightly darker wet-sand ring at the waterline
    const ringGeo = new THREE.SphereGeometry(rad * 1.02, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    const ring = new THREE.Mesh(ringGeo, sandDarkMat)
    ring.scale.y = 0.35 / rad
    ring.position.set(cx, -0.55, cz)
    ring.receiveShadow = true
    s.add(ring)
  }

  // Clouds — simple white low-poly puffs drifting overhead, spread wide
  // over the bigger map.
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1 })
  const cloudSpots: [number, number, number][] = [
    [-60, 34, -50],
    [20, 40, -80],
    [70, 32, -30],
    [-10, 44, 40],
    [55, 38, 60],
    [-80, 36, 20],
    [-200, 40, -120],
    [180, 36, -180],
    [220, 42, 120],
    [-150, 38, 200],
    [60, 44, -240],
    [-240, 34, -40],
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

  // Big gold flag by the home castle gate — home base is yours from the start.
  const homeFlag = makeFlag(0xffc233, 6, 3, 2)
  homeFlag.position.set(14, groundY(14, 78), 78)
  s.add(homeFlag)

  // The bed in the castle bedroom.
  const bed = makeBed()
  bed.position.set(BED_POS[0], groundY(BED_POS[0], BED_POS[1]), BED_POS[1])
  s.add(bed)

  // Kenney models (async, with primitive placeholders as fallback)
  const manager = new THREE.LoadingManager()
  manager.onLoad = () => {
    loadingPill.style.display = 'none'
    W.__worldReady = true
  }
  const loader = new GLTFLoader(manager)

  const loadModel = (
    spec: ModelSpec,
    onLoaded: (group: THREE.Group, inner: THREE.Group, animations: THREE.AnimationClip[]) => void,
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
        onLoaded(group, inner, gltf.animations)
      },
      undefined,
      () => {
        // Keep the placeholder so the scene still reads; record the miss.
        W.__kenneyFailed.push(spec.file)
        // eslint-disable-next-line no-console
        console.warn('[Treasure King] Kenney model failed to load:', spec.file)
        onLoaded(group, group, [])
      },
    )
    return group
  }

  // Scenery (generated per island) + castle
  for (const spec of buildScenerySpecs()) {
    const group = loadModel(spec, () => {})
    if (spec.bob) {
      // Only the decorative row boat bobs on its own.
      bobbers.push({ obj: group, phase: Math.random() * Math.PI * 2, baseY: spec.pos[1] })
    }
  }
  for (const spec of buildCastleSpecs()) {
    loadModel(spec, () => {})
  }

  // Loot spots: 4 per treasure island (2 buried X marks to dig on foot,
  // 2 open chests to collect), 1 chest on the home island.
  const lootAmounts = [50, 75, 100, 25]
  const lootAngles = [0.6, 2.1, 3.6, 5.1]
  for (const isl of islands) {
    for (let i = 0; i < 4; i++) {
      const a = lootAngles[i]
      const rr = isl.radius * 0.55
      const x = isl.centre[0] + Math.cos(a) * rr
      const z = isl.centre[1] + Math.sin(a) * rr
      const kind: 'buried' | 'chest' = i % 2 === 0 ? 'buried' : 'chest'
      const spot: LootSpot = { kind, pos: [x, z], amount: lootAmounts[i], taken: false, marker: null, ring: null }
      if (kind === 'buried') {
        const mark = makeXMark()
        mark.scale.setScalar(0.8)
        mark.position.set(x, groundY(x, z) + 0.1, z)
        s.add(mark)
        spot.marker = mark
      } else {
        const spec: ModelSpec = { file: `${PIRATE}/chest.glb`, pos: [x, groundY(x, z), z], rotY: a, size: 1.8, mode: 'ground', color: 0x8a6b45 }
        const g = loadModel(spec, () => {})
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.6, 0.12, 8, 24),
          new THREE.MeshStandardMaterial({ color: 0xffc233, flatShading: true, roughness: 0.35, metalness: 0.35, emissive: 0xc06140 }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.set(x, groundY(x, z) + 0.15, z)
        s.add(ring)
        spot.marker = g
        spot.ring = ring
      }
      isl.loot.push(spot)
    }
  }
  {
    const hx = 24
    const hz = 100
    const spec: ModelSpec = { file: `${PIRATE}/chest.glb`, pos: [hx, groundY(hx, hz), hz], rotY: 0.8, size: 1.8, mode: 'ground', color: 0x8a6b45 }
    const g = loadModel(spec, () => {})
    homeIsland.loot.push({ kind: 'chest', pos: [hx, hz], amount: 50, taken: false, marker: g, ring: null })
  }

  // Player ship — black-sail skull pirate ship, controllable. Scaled 0.85x
  // so it reads small against the much bigger islands.
  const playerSpec: ModelSpec = {
    file: `${PIRATE}/ship-pirate-large.glb`,
    pos: [player.x, 0, player.z],
    rotY: player.heading,
    size: 17 * SHIP_SCALE,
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
  const playerFlag = makeFlag(0xffc233, 14.5 * 0.55, 14.5 * 0.3, 14.5 * 0.2)
  playerFlag.position.set(0, 14.5 * 0.28, -14.5 * 0.05)
  player.group.add(playerFlag)

  // Enemy ships — one guarding each treasure island, each with its own
  // flag colour.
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

  // The on-foot player — Kenney Mini Character (Male A), with a sword.
  // Hidden until the player gets off the ship.
  const walkerSpec: ModelSpec = {
    file: `${MINI}/character-male-a.glb`,
    pos: [0, 0, 0],
    rotY: 0,
    size: 2.4,
    mode: 'ground',
    color: 0x2f6df6,
  }
  walker.group = loadModel(walkerSpec, (_group, _inner, animations) => {
    if (!walker.group) return
    walker.group.visible = false
    const mixer = new THREE.AnimationMixer(_inner)
    walker.mixer = mixer
    for (const clip of animations) {
      walker.actions[clip.name] = mixer.clipAction(clip)
    }
    walker.actions['idle']?.play()
  })
  // Sword in the player's hand (rests at the hip, swings on ATTACK).
  const swordSpec: ModelSpec = {
    file: `${MINI}/weapon-sword.glb`,
    pos: [0.5, 1.15, 0.15],
    rotY: 0,
    size: 1.3,
    mode: 'ground',
    color: 0xcccccc,
  }
  const swordGroup = loadModel(swordSpec, () => {})
  swordGroup.rotation.z = -0.6
  if (walker.group) walker.group.add(swordGroup)
  walker.sword = swordGroup

  // On-foot enemy pirates — Mini Characters in different colours, 2 per
  // treasure island, patrolling between waypoints.
  const footVariants = [
    `${MINI}/character-raider.glb`,
    `${MINI}/character-male-b.glb`,
    `${MINI}/character-male-c.glb`,
    `${MINI}/character-male-d.glb`,
    `${MINI}/character-female-a.glb`,
    `${MINI}/character-female-b.glb`,
  ]
  let variantIdx = 0
  for (const isl of islands) {
    for (let i = 0; i < 2; i++) {
      const a = i === 0 ? 1.3 : 4.5
      const rr = isl.radius * 0.5
      const hx = isl.centre[0] + Math.cos(a) * rr
      const hz = isl.centre[1] + Math.sin(a) * rr
      const waypoints: [number, number][] = []
      for (let w = 0; w < 3; w++) {
        const wa = a + (w - 1) * 0.9
        waypoints.push([
          isl.centre[0] + Math.cos(wa) * (rr + (w === 1 ? 8 : -4)),
          isl.centre[1] + Math.sin(wa) * (rr + (w === 1 ? 8 : -4)),
        ])
      }
      const file = footVariants[variantIdx % footVariants.length]
      variantIdx++
      const spec: ModelSpec = {
        file,
        pos: [hx, groundY(hx, hz), hz],
        rotY: a,
        size: 2.4,
        mode: 'ground',
        color: 0xe23b3b,
      }
      const group = loadModel(spec, (_g, _inner, animations) => {
        const fe = isl.footEnemies.find((f) => f.group === group)
        if (!fe) return
        const mixer = new THREE.AnimationMixer(_inner)
        fe.mixer = mixer
        for (const clip of animations) {
          fe.actions[clip.name] = mixer.clipAction(clip)
        }
        fe.actions['idle']?.play()
      })
      const barCanvas = document.createElement('canvas')
      barCanvas.width = 64
      barCanvas.height = 10
      const barCtx = barCanvas.getContext('2d')!
      const barTex = new THREE.CanvasTexture(barCanvas)
      const barSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: barTex, depthTest: true, transparent: true }),
      )
      barSprite.scale.set(3, 0.5, 1)
      barSprite.position.y = 3.1
      group.add(barSprite)
      const fe: FootEnemy = {
        group,
        mixer: null,
        actions: {},
        hp: FOOT_ENEMY_HP,
        alive: true,
        defeatT: 0,
        home: [hx, hz],
        waypoints,
        wpIndex: 0,
        x: hx,
        z: hz,
        hitTimer: 0,
        barSprite,
        barCanvas,
        barCtx,
        barTex,
        phase: Math.random() * Math.PI * 2,
        moving: false,
      }
      drawFootBar(fe)
      isl.footEnemies.push(fe)
    }
  }

  // Drag to look around (pointer events work for mouse + touch).
  // While playing the drag orbits the camera around the player's ship (or
  // walker on foot) and eases back behind it; on the menu it orbits the
  // home-base overview.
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

function drawFootBar(fe: FootEnemy): void {
  const ctx = fe.barCtx
  const w = fe.barCanvas.width
  const h = fe.barCanvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(10, 30, 50, 0.85)'
  ctx.fillRect(0, 0, w, h)
  const frac = Math.max(0, fe.hp / FOOT_ENEMY_HP)
  ctx.fillStyle = frac > 0.5 ? '#37d67a' : '#ffc233'
  ctx.fillRect(2, 2, (w - 4) * frac, h - 4)
  fe.barTex.needsUpdate = true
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
  if (phase !== 'playing' || paused || mode !== 'ship' || !player.group) return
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
  if (takenCount >= 7) {
    phase = 'won'
    showEnd(true)
  }
}

// --- On foot: get off / board ------------------------------------------------
function nearestShoreIsland(): number {
  // Index into ISLAND_DEFS (0-6 treasure, 7 home) whose shore the ship is
  // close enough to land on, or -1.
  for (let i = 0; i < ISLAND_DEFS.length; i++) {
    const def = ISLAND_DEFS[i]
    const d = Math.hypot(player.x - def.centre[0], player.z - def.centre[1])
    if (d < def.radius + 10) return i
  }
  return -1
}

function setMode(newMode: Mode): void {
  mode = newMode
  document.body.classList.toggle('mode-foot', mode === 'foot')
  footWrapEl.classList.toggle('hidden', mode !== 'foot')
  hideActionButtons()
  updateObjective()
}

function getOffShip(): void {
  if (phase !== 'playing' || paused || mode !== 'ship' || !walker.group) return
  const idx = nearestShoreIsland()
  if (idx < 0) return
  const def = ISLAND_DEFS[idx]
  // Step ashore: land just inside the island, facing its centre.
  const dx = def.centre[0] - player.x
  const dz = def.centre[1] - player.z
  const len = Math.hypot(dx, dz) || 1
  walker.x = def.centre[0] - (dx / len) * (def.radius - 3)
  walker.z = def.centre[1] - (dz / len) * (def.radius - 3)
  walker.islandIndex = idx
  walker.heading = Math.atan2(dx, dz)
  walker.group.position.set(walker.x, groundY(walker.x, walker.z), walker.z)
  walker.group.rotation.y = walker.heading
  walker.group.visible = true
  walker.actions['idle']?.play()
  setMode('foot')
  dragAz = 0
  dragPolar = 0
}

function boardShip(): void {
  if (phase !== 'playing' || paused || mode !== 'foot' || !walker.group) return
  const d = Math.hypot(walker.x - player.x, walker.z - player.z)
  if (d > 10) return
  walker.group.visible = false
  setMode('ship')
  dragAz = 0
  dragPolar = 0
}

// --- On foot: treasure -------------------------------------------------------
function currentIslandLoot(): LootSpot[] {
  if (walker.islandIndex === 7) return homeIsland.loot
  return islands[walker.islandIndex].loot
}

function nearestFootLoot(): LootSpot | null {
  let best: LootSpot | null = null
  let bestD = 4.5
  for (const spot of currentIslandLoot()) {
    if (spot.taken) continue
    const d = Math.hypot(walker.x - spot.pos[0], walker.z - spot.pos[1])
    if (d < bestD) {
      bestD = d
      best = spot
    }
  }
  return best
}

function collectFootLoot(): void {
  const spot = nearestFootLoot()
  if (!spot || phase !== 'playing' || paused || mode !== 'foot') return
  spot.taken = true
  gold += spot.amount
  if (spot.marker) spot.marker.visible = false
  if (spot.ring) spot.ring.visible = false
  spawnCoins(new THREE.Vector3(spot.pos[0], groundY(spot.pos[0], spot.pos[1]) + 1, spot.pos[1]))
  walker.actions['pick-up']?.play()
  window.setTimeout(() => {
    if (mode === 'foot') walker.actions['idle']?.play()
  }, 700)
  updateHUD()
  updateObjective()
}

// --- On foot: fighting -------------------------------------------------------
function attackFoot(): void {
  if (phase !== 'playing' || paused || mode !== 'foot') return
  if (walker.attackTimer > 0) return
  walker.attackTimer = ATTACK_COOLDOWN
  walker.swingT = 0.0001 // sword swing animation
  walker.actions['attack-melee-right']?.play()
  window.setTimeout(() => {
    if (mode === 'foot' && !walker.moving) walker.actions['idle']?.play()
    else if (mode === 'foot') walker.actions['walk']?.play()
  }, 500)
  const isl = walker.islandIndex === 7 ? null : islands[walker.islandIndex]
  if (!isl) return
  for (const fe of isl.footEnemies) {
    if (!fe.alive) continue
    const d = Math.hypot(fe.x - walker.x, fe.z - walker.z)
    if (d < ATTACK_RANGE) damageFootEnemy(fe, 1)
  }
}

function damageFootEnemy(fe: FootEnemy, dmg: number): void {
  if (!fe.alive) return
  fe.hp -= dmg
  drawFootBar(fe)
  fe.group.scale.setScalar(1.15)
  window.setTimeout(() => fe.group.scale.setScalar(1), 120)
  if (fe.hp <= 0) defeatFootEnemy(fe)
}

function defeatFootEnemy(fe: FootEnemy): void {
  fe.alive = false
  fe.defeatT = 0.0001
  fe.barSprite.visible = false
  fe.actions['die']?.play()
  gold += FOOT_ENEMY_DROP_GOLD
  spawnCoins(new THREE.Vector3(fe.x, groundY(fe.x, fe.z) + 1, fe.z))
  updateHUD()
  updateObjective()
}

function damageWalker(dmg: number): void {
  if (phase !== 'playing' || mode !== 'foot') return
  walker.health = Math.max(0, walker.health - dmg)
  footTextEl.textContent = `${walker.health}`
  footFillEl.style.width = `${(walker.health / PLAYER_FOOT_MAX_HEALTH) * 100}%`
  footFillEl.style.background = '#ff5a3c'
  window.setTimeout(() => {
    footFillEl.style.background = ''
  }, 180)
  if (walker.health <= 0) knockoutWalker()
}

function resetFootEnemies(): void {
  for (const isl of islands) {
    for (const fe of isl.footEnemies) {
      fe.hp = FOOT_ENEMY_HP
      fe.alive = true
      fe.defeatT = 0
      fe.hitTimer = 0
      fe.wpIndex = 0
      fe.x = fe.home[0]
      fe.z = fe.home[1]
      fe.group.position.set(fe.x, groundY(fe.x, fe.z), fe.z)
      fe.group.rotation.set(0, 0, 0)
      fe.group.visible = true
      fe.barSprite.visible = true
      drawFootBar(fe)
      fe.actions['idle']?.play()
    }
  }
}

function fadeBlack(cb: () => void): void {
  fadeEl.classList.add('show')
  window.setTimeout(() => {
    cb()
    fadeEl.classList.remove('show')
  }, 550)
}

function knockoutWalker(): void {
  if (phase !== 'playing') return
  gold = Math.max(0, gold - KNOCKOUT_GOLD_LOSS)
  fadeBlack(() => {
    walker.health = PLAYER_FOOT_MAX_HEALTH
    walker.islandIndex = 7
    walker.x = BED_POS[0]
    walker.z = BED_POS[1] + 5
    walker.heading = Math.PI
    if (walker.group) {
      walker.group.position.set(walker.x, groundY(walker.x, walker.z), walker.z)
      walker.group.rotation.y = walker.heading
      walker.group.visible = true
    }
    resetFootEnemies()
    updateHUD()
    objectiveEl.textContent = '😵 Knocked out! You woke up at home. -50 gold.'
  })
}

// --- Sleep -------------------------------------------------------------------
function nearBed(): boolean {
  return mode === 'foot' && walker.islandIndex === 7 && Math.hypot(walker.x - BED_POS[0], walker.z - BED_POS[1]) < 6
}

function sleep(): void {
  if (phase !== 'playing' || paused || !nearBed()) return
  hideActionButtons()
  fadeBlack(() => {
    day++
    dayTime = 0
    hull = maxHull
    walker.health = PLAYER_FOOT_MAX_HEALTH
    walker.x = BED_POS[0]
    walker.z = BED_POS[1] + 5
    walker.heading = Math.PI
    if (walker.group) {
      walker.group.position.set(walker.x, groundY(walker.x, walker.z), walker.z)
      walker.group.rotation.y = walker.heading
    }
    resetFootEnemies()
    updateHUD()
    updateObjective()
  })
}

// --- Day / night ---------------------------------------------------------------
const COL_DAY_SUN = new THREE.Color(0xfff3cf)
const COL_SUNSET_SUN = new THREE.Color(0xff8a3c)
const COL_NIGHT_SUN = new THREE.Color(0x8fb0ff)
const COL_DAY_SEA = new THREE.Color(0x0fb8e8)
const COL_SUNSET_SEA = new THREE.Color(0x2a7fd8)
const COL_NIGHT_SEA = new THREE.Color(0x0a2a4d)
const COL_DAY_SAND = new THREE.Color(0xffd98c)
const COL_NIGHT_SAND = new THREE.Color(0x6a5a3a)
const tmpColor = new THREE.Color()

function updateDayNight(dt: number): void {
  if (phase === 'playing' && !paused) {
    dayTime += dt
    if (dayTime >= DAY_LENGTH) {
      // A new morning breaks — quick fade so the jump is not jarring.
      dayTime -= DAY_LENGTH
      day++
      fadeEl.classList.add('show')
      window.setTimeout(() => fadeEl.classList.remove('show'), 550)
      updateHUD()
    }
  }
  const t = dayTime
  const dp = currentDayPhase()
  // dayF: 1 = full day, 0.22 = deep night. sunsetF peaks mid-sunset.
  let dayF = 1
  let sunsetF = 0
  if (t >= DAY_DAY_END && t < DAY_SUNSET_END) {
    const k = (t - DAY_DAY_END) / (DAY_SUNSET_END - DAY_DAY_END)
    dayF = 1 - k * 0.78
    sunsetF = Math.sin(k * Math.PI)
  } else if (t >= DAY_SUNSET_END) {
    dayF = 0.22
  }
  if (scene) {
    const wantSky = dp === 'day' ? skyDay : dp === 'sunset' ? skySunset : skyNight
    if (wantSky && skyCurrent !== dp) {
      scene.background = wantSky
      skyCurrent = dp
    }
  }
  if (sun) {
    sun.intensity = 0.3 + 2.4 * dayF
    tmpColor.copy(COL_DAY_SUN).lerp(COL_NIGHT_SUN, 1 - dayF)
    tmpColor.lerp(COL_SUNSET_SUN, sunsetF * 0.6)
    sun.color.copy(tmpColor)
  }
  if (hemi) hemi.intensity = 0.35 + 1.05 * dayF
  if (seaMat) {
    seaMat.color.copy(COL_DAY_SEA).lerp(COL_NIGHT_SEA, 1 - dayF)
    seaMat.color.lerp(COL_SUNSET_SEA, sunsetF * 0.5)
  }
  if (sandMat) sandMat.color.copy(COL_DAY_SAND).lerp(COL_NIGHT_SAND, 1 - dayF)
  if (stars) {
    const mat = stars.material as THREE.PointsMaterial
    mat.opacity = THREE.MathUtils.clamp((0.55 - dayF) / 0.55, 0, 1) * 0.9
  }
  if (lantern) {
    lantern.intensity = (1 - dayF) * 1.8
    if (mode === 'foot') {
      lantern.position.set(walker.x, groundY(walker.x, walker.z) + 2.5, walker.z)
    } else {
      lantern.position.set(player.x, 3, player.z)
    }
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

function hideActionButtons(): void {
  digBtn.classList.remove('show')
  getoffBtn.classList.remove('show')
  boardBtn.classList.remove('show')
  collectBtn.classList.remove('show')
  sleepBtn.classList.remove('show')
  fireBtn.classList.remove('ready')
}

function openShop(): void {
  if (phase !== 'playing') return
  paused = true
  hideActionButtons()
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
  hideActionButtons()
  endTitle.textContent = won ? '🏆 PIRATE KING!' : '💥 SUNK!'
  endSub.textContent = won
    ? `You took all 7 islands and ruled the seas — with ${gold} gold!`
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
  day = 1
  dayTime = 0
  player.x = PLAYER_SPAWN[0]
  player.z = PLAYER_SPAWN[1]
  player.heading = PLAYER_SPAWN_HEADING
  player.speed = 0
  player.fireTimer = 0
  player.sinkT = 0
  playTime = 0
  walker.health = PLAYER_FOOT_MAX_HEALTH
  walker.attackTimer = 0
  walker.swingT = 0
  if (walker.group) walker.group.visible = false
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
    for (const spot of isl.loot) {
      spot.taken = false
      if (spot.marker) spot.marker.visible = true
      if (spot.ring) spot.ring.visible = true
    }
  }
  for (const spot of homeIsland.loot) {
    spot.taken = false
    if (spot.marker) spot.marker.visible = true
    if (spot.ring) spot.ring.visible = true
  }
  resetFootEnemies()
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
  setMode('ship')
  endOverlay.classList.add('hidden')
  shopPanel.classList.add('hidden')
  dragAz = 0
  dragPolar = 0
  camRadius = 42
  updateHUD()
  updateObjective()
}

// --- HUD -----------------------------------------------------------------------
function updateHUD(): void {
  goldEl.textContent = `${gold}`
  const taken = islands.filter((i) => i.taken).length
  islandsEl.textContent = `${taken}/7`
  hullFillEl.style.width = `${Math.max(0, (hull / maxHull) * 100)}%`
  hullTextEl.textContent = `${hull}`
  const dp = currentDayPhase()
  dayEl.textContent = dp === 'day' ? `☀️ Day ${day}` : dp === 'sunset' ? `🌇 Day ${day}` : `🌙 Day ${day} · night!`
  footTextEl.textContent = `${walker.health}`
  footFillEl.style.width = `${Math.max(0, (walker.health / PLAYER_FOOT_MAX_HEALTH) * 100)}%`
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
  const dp = currentDayPhase()
  if (mode === 'foot') {
    if (dp === 'night' && walker.islandIndex === 7) {
      objectiveEl.textContent = '🌙 Night! Find your bedroom in the castle and SLEEP!'
      return
    }
    if (dp === 'night') {
      objectiveEl.textContent = '🌙 Night is coming — sail home and sleep in your castle!'
      return
    }
    const loot = nearestFootLoot()
    if (loot) {
      objectiveEl.textContent = loot.kind === 'buried' ? '⛏ Dig here! Tap DIG for treasure!' : '🎁 A chest! Tap COLLECT!'
      return
    }
    objectiveEl.textContent = '🚶 Find treasure on this island — watch out for pirates!'
    return
  }
  if (dp === 'night') {
    objectiveEl.textContent = '🌙 Night! Sail home to your castle and sleep!'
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
  if (mode === 'foot') {
    // The ship is anchored while the player walks — it just bobs.
    g.position.y = Math.sin(t * 0.9 + player.phase) * 0.12
    g.rotation.z = Math.sin(t * 0.7 + player.phase) * 0.02
    g.rotation.x = Math.sin(t * 0.55 + player.phase) * 0.012
    return
  }
  // Steering — bites harder with speed, like a real ship, but never zero:
  // at rest the ship still turns slowly (0.35 × 0.9 rad/s ≈ 18°/s) so
  // holding steer while stopped gives visible feedback instead of nothing.
  const turnFactor = Math.max(0.35, THREE.MathUtils.clamp(Math.abs(player.speed) / 4, 0, 1))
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
  // World bounds — the open sea ends here.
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
    // Shoot back at the player — slowly and fairly, and only while the
    // player is actually on the ship. No firing during the 5s grace period
    // after PLAY, and the in-range timer only counts once grace is over,
    // so the 2.5s first-shot delay starts fresh after it.
    const distP = Math.hypot(player.x - x, player.z - z)
    if (phase === 'playing' && mode === 'ship' && playTime > ENEMY_FIRE_GRACE && distP < ENEMY_FIRE_RANGE) {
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

function walkerOnLand(x: number, z: number): boolean {
  // The walker stays on the island they landed on — no walking into the sea.
  const def = ISLAND_DEFS[walker.islandIndex]
  return Math.hypot(x - def.centre[0], z - def.centre[1]) < def.radius - 2.5
}

function updateWalker(dt: number, t: number): void {
  const g = walker.group
  if (!g || mode !== 'foot') return
  walker.attackTimer = Math.max(0, walker.attackTimer - dt)
  // Sword swing animation
  if (walker.swingT > 0) {
    walker.swingT += dt / 0.25
    if (walker.swingT >= 1) {
      walker.swingT = 0
      if (walker.sword) walker.sword.rotation.z = -0.6
    } else if (walker.sword) {
      walker.sword.rotation.z = -0.6 - Math.sin(walker.swingT * Math.PI) * 1.6
    }
  }
  // Camera-relative movement: joystick + WASD/arrows.
  let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0) + joyVec.x
  let iy = (input.fwd ? 1 : 0) - (input.back ? 1 : 0) + joyVec.y
  const len = Math.hypot(ix, iy)
  if (len > 1) {
    ix /= len
    iy /= len
  }
  walker.moving = len > 0.1
  if (walker.moving && camera) {
    // Forward = away from the camera, right = camera-right.
    const fx = (walker.x - camera.position.x)
    const fz = (walker.z - camera.position.z)
    const fl = Math.hypot(fx, fz) || 1
    const fwdX = fx / fl
    const fwdZ = fz / fl
    const rightX = -fwdZ
    const rightZ = fwdX
    const mx = fwdX * iy + rightX * ix
    const mz = fwdZ * iy + rightZ * ix
    walker.heading = Math.atan2(mx, mz)
    const step = WALK_SPEED * Math.min(1, len) * dt
    const nx = walker.x + mx * step
    const nz = walker.z + mz * step
    // Slide along castle walls + stay on land (axis-separated, like the ship).
    if (walkerOnLand(nx, walker.z) && !blockedByCastle(nx, walker.z)) walker.x = nx
    if (walkerOnLand(walker.x, nz) && !blockedByCastle(walker.x, nz)) walker.z = nz
  }
  // Walk bob + facing
  const bob = walker.moving ? Math.abs(Math.sin(t * 9)) * 0.12 : 0
  g.position.set(walker.x, groundY(walker.x, walker.z) + bob, walker.z)
  g.rotation.y = walker.heading
  // Idle / walk animation
  const want = walker.moving ? 'walk' : 'idle'
  const current = walker.actions[want]
  if (current && !current.isRunning()) {
    for (const key of Object.keys(walker.actions)) {
      if (key !== want) walker.actions[key].stop()
    }
    current.play()
  }
  if (walker.mixer) walker.mixer.update(dt)
}

function updateFootEnemies(dt: number, t: number): void {
  const dp = currentDayPhase()
  for (const isl of islands) {
    for (const fe of isl.footEnemies) {
      const g = fe.group
      if (!fe.alive) {
        // Fall flat, then disappear.
        if (fe.defeatT > 0 && fe.defeatT < 1.2) {
          fe.defeatT += dt
          g.rotation.x = -Math.min(1.4, fe.defeatT * 2)
          if (fe.defeatT >= 1.2) g.visible = false
        }
        continue
      }
      fe.hitTimer = Math.max(0, fe.hitTimer - dt)
      const distToWalker = Math.hypot(walker.x - fe.x, walker.z - fe.z)
      const chasing = mode === 'foot' && walker.islandIndex === isl.index && distToWalker < FOOT_ENEMY_CHASE_RANGE
      let mx = 0
      let mz = 0
      let moving = false
      if (chasing) {
        const speed = dp === 'night' ? FOOT_ENEMY_NIGHT_SPEED : FOOT_ENEMY_CHASE_SPEED
        mx = ((walker.x - fe.x) / (distToWalker || 1)) * speed * dt
        mz = ((walker.z - fe.z) / (distToWalker || 1)) * speed * dt
        moving = true
      } else {
        const wp = fe.waypoints[fe.wpIndex]
        const d = Math.hypot(wp[0] - fe.x, wp[1] - fe.z)
        if (d < 1.5) {
          fe.wpIndex = (fe.wpIndex + 1) % fe.waypoints.length
        } else {
          mx = ((wp[0] - fe.x) / d) * 2.5 * dt
          mz = ((wp[1] - fe.z) / d) * 2.5 * dt
          moving = true
        }
      }
      if (moving) {
        const nx = fe.x + mx
        const nz = fe.z + mz
        // Stay on their island.
        if (Math.hypot(nx - isl.centre[0], nz - isl.centre[1]) < isl.radius - 2.5) {
          fe.x = nx
          fe.z = nz
        }
        g.rotation.y = Math.atan2(mx, mz)
      }
      fe.moving = moving
      // Touch the player and it hurts (1s between hits).
      if (chasing && distToWalker < 1.8 && fe.hitTimer <= 0) {
        damageWalker(FOOT_ENEMY_TOUCH_DAMAGE)
        fe.hitTimer = FOOT_ENEMY_TOUCH_COOLDOWN
      }
      g.position.set(fe.x, groundY(fe.x, fe.z) + (moving ? Math.abs(Math.sin(t * 9 + fe.phase)) * 0.1 : 0), fe.z)
      const want = moving ? 'walk' : 'idle'
      const current = fe.actions[want]
      if (current && !current.isRunning()) {
        for (const key of Object.keys(fe.actions)) {
          if (key !== want) fe.actions[key].stop()
        }
        current.play()
      }
      if (fe.mixer) fe.mixer.update(dt)
    }
  }
}

// --- Minimap -------------------------------------------------------------------
const minimapCtx = minimapEl.getContext('2d')!
function updateMinimap(): void {
  const ctx = minimapCtx
  const S = 130
  const k = S / 680 // world ±340 -> 130px
  const px = (x: number): number => S / 2 + x * k
  const py = (z: number): number => S / 2 + z * k
  ctx.clearRect(0, 0, S, S)
  ctx.fillStyle = 'rgba(6, 42, 74, 0.6)'
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2)
  ctx.clip()
  for (let i = 0; i < ISLAND_DEFS.length; i++) {
    const def = ISLAND_DEFS[i]
    const r = Math.max(2.5, def.radius * k)
    ctx.beginPath()
    ctx.arc(px(def.centre[0]), py(def.centre[1]), r, 0, Math.PI * 2)
    if (def.home) {
      ctx.fillStyle = '#ffd94d'
      ctx.fill()
      ctx.strokeStyle = '#b97d0e'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = '#5b3a00'
      ctx.font = 'bold 9px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('H', px(def.centre[0]), py(def.centre[1]))
    } else {
      const taken = islands[i].taken
      ctx.fillStyle = taken ? '#ffd94d' : '#ffe9b0'
      ctx.fill()
      ctx.strokeStyle = taken ? '#b97d0e' : 'rgba(90, 60, 0, 0.4)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }
  // Enemy ships (red dots)
  ctx.fillStyle = '#e23b3b'
  for (const e of enemies) {
    if (e.sunk) continue
    ctx.beginPath()
    ctx.arc(px(e.group.position.x), py(e.group.position.z), 2.5, 0, Math.PI * 2)
    ctx.fill()
  }
  // You: gold dot on the ship, white dot on foot.
  ctx.beginPath()
  ctx.arc(px(mode === 'foot' ? walker.x : player.x), py(mode === 'foot' ? walker.z : player.z), 4, 0, Math.PI * 2)
  ctx.fillStyle = mode === 'foot' ? '#ffffff' : '#ffd94d'
  ctx.fill()
  ctx.strokeStyle = '#14425e'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.restore()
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
digBtn.addEventListener('click', () => {
  if (mode === 'ship') digTreasure()
  else collectFootLoot()
})
collectBtn.addEventListener('click', () => collectFootLoot())
getoffBtn.addEventListener('click', () => getOffShip())
boardBtn.addEventListener('click', () => boardShip())
attackBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  attackFoot()
})
sleepBtn.addEventListener('click', () => sleep())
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

// Virtual joystick (on foot): drag to walk, camera-relative.
let joyPointer: number | null = null
function joySet(e: PointerEvent): void {
  const rect = joystickEl.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  let dx = e.clientX - cx
  let dy = e.clientY - cy
  const len = Math.hypot(dx, dy)
  const max = 45
  if (len > max) {
    dx = (dx / len) * max
    dy = (dy / len) * max
  }
  joyVec.x = dx / max
  joyVec.y = -dy / max
  joyKnobEl.style.transform = `translate(${dx}px, ${dy}px)`
}
joystickEl.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  joyPointer = e.pointerId
  try {
    joystickEl.setPointerCapture(e.pointerId)
  } catch {
    // ignore
  }
  joySet(e)
})
joystickEl.addEventListener('pointermove', (e) => {
  if (joyPointer !== e.pointerId) return
  joySet(e)
})
const joyEnd = (e: PointerEvent) => {
  if (joyPointer !== e.pointerId) return
  joyPointer = null
  joyVec.x = 0
  joyVec.y = 0
  joyKnobEl.style.transform = ''
}
joystickEl.addEventListener('pointerup', joyEnd)
joystickEl.addEventListener('pointercancel', joyEnd)
joystickEl.addEventListener('contextmenu', (e) => e.preventDefault())

window.addEventListener('keydown', (e) => {
  if (e.repeat) {
    if (e.code === 'Space') e.preventDefault()
    return
  }
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.sail = true
      input.fwd = true
      break
    case 'KeyS':
    case 'ArrowDown':
      input.reverse = true
      input.back = true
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
      if (mode === 'ship') firePlayer()
      else attackFoot()
      break
    case 'KeyE':
      if (mode === 'ship') digTreasure()
      else collectFootLoot()
      break
    case 'KeyF':
      if (mode === 'ship') getOffShip()
      else boardShip()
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
      input.fwd = false
      break
    case 'KeyS':
    case 'ArrowDown':
      input.reverse = false
      input.back = false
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
  let minimapTimer = 0
  const animate = () => {
    requestAnimationFrame(animate)
    if (!renderer || !scene || !camera) return
    const dt = Math.min(clock.getDelta(), 0.1)
    const t = clock.elapsedTime
    const playing = phase === 'playing' && !paused

    // Day / night always updates its visuals; the clock only advances
    // while actually playing (not on the menu, not in the shop).
    updateDayNight(dt)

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

    // Clouds drift across the bigger map
    for (let i = 0; i < clouds.length; i++) {
      clouds[i].position.x += dt * (0.4 + (i % 3) * 0.2)
      if (clouds[i].position.x > 320) clouds[i].position.x = -320
    }

    // Treasure X marks pulse gently.
    for (const isl of islands) {
      if (isl.xMark && isl.xMark.visible) {
        const s = 1 + Math.sin(t * 2) * 0.07
        isl.xMark.scale.setScalar(s)
      }
      for (const spot of isl.loot) {
        if (spot.kind === 'buried' && spot.marker && spot.marker.visible) {
          const s = 0.8 * (1 + Math.sin(t * 2) * 0.07)
          spot.marker.scale.setScalar(s)
        }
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
      updateWalker(dt, t)
      updateFootEnemies(dt, t)
      // Drag offset eases back to zero so the camera settles behind the ship.
      dragAz *= Math.pow(0.25, dt)
      dragPolar *= Math.pow(0.25, dt)
      // Button states
      const target = nearestEnemyInRange()
      fireBtn.classList.toggle('ready', mode === 'ship' && target !== null && player.fireTimer <= 0)
      const dig = mode === 'ship' ? nearestDigIsland() : null
      if (dig) digBtn.textContent = '⛏ DIG (+100)'
      const footLoot = mode === 'foot' ? nearestFootLoot() : null
      if (mode === 'foot' && footLoot && footLoot.kind === 'buried') {
        digBtn.textContent = '⛏ DIG'
        digBtn.classList.add('show')
      } else if (dig) {
        digBtn.classList.add('show')
      } else {
        digBtn.classList.remove('show')
      }
      collectBtn.classList.toggle('show', mode === 'foot' && footLoot !== null && footLoot.kind === 'chest')
      getoffBtn.classList.toggle('show', mode === 'ship' && nearestShoreIsland() >= 0)
      boardBtn.classList.toggle('show', mode === 'foot' && Math.hypot(walker.x - player.x, walker.z - player.z) < 10)
      sleepBtn.classList.toggle('show', nearBed())
    } else if (phase === 'lost' || phase === 'won') {
      // Keep the sinking animation + particles running on the end screens.
      if (phase === 'lost') updatePlayer(dt, t)
      updateBalls(dt)
    }
    updateParticles(dt)

    // Minimap, ~4x a second.
    minimapTimer += dt
    if (minimapTimer > 0.25) {
      minimapTimer = 0
      updateMinimap()
    }

    // Sun follows the focus point so shadows stay crisp on a 320-radius map.
    if (sun) {
      const fx = phase === 'menu' ? 0 : mode === 'foot' ? walker.x : player.x
      const fz = phase === 'menu' ? 55 : mode === 'foot' ? walker.z : player.z
      sun.position.set(fx + 70, 100, fz + 40)
      sun.target.position.set(fx, 0, fz)
      sun.target.updateMatrixWorld()
    }

    // Camera: dead-still overview of the home base on the menu; smooth
    // follow behind the player's ship (closer follow on foot) while
    // playing (drag offsets it, then it settles back).
    const aspect = holder.clientWidth / Math.max(holder.clientHeight, 1)
    if (phase === 'menu') {
      const menuRadius = 55 * (aspect < 1 ? 1.7 : 1)
      const az = dragAz
      const polar = 0.98 + dragPolar
      const target = new THREE.Vector3(0, 2, 55)
      camera.position.set(
        target.x + menuRadius * Math.sin(polar) * Math.sin(az),
        target.y + menuRadius * Math.cos(polar),
        target.z + menuRadius * Math.sin(polar) * Math.cos(az),
      )
      camera.lookAt(target)
    } else {
      const onFoot = mode === 'foot'
      const focusX = onFoot ? walker.x : player.x
      const focusZ = onFoot ? walker.z : player.z
      const focusY = onFoot ? groundY(walker.x, walker.z) + 1.5 : 2
      const focusHeading = onFoot ? walker.heading : player.heading
      // On foot the camera is closer and looks down more steeply, so the
      // little walker reads big and the ship behind does not fill the frame.
      // Inside the castle the camera goes higher and steeper still, so it
      // looks OVER the 10-tall walls into the courtyard instead of staring
      // at the outside of the south wall.
      const inCastle =
        onFoot && walker.x > -21 && walker.x < 21 && walker.z > 27 && walker.z < 69
      const baseRadius = onFoot ? (inCastle ? 16 : 13) : camRadius
      const viewRadius = baseRadius * (aspect < 1 ? 1.7 : 1)
      const az = focusHeading + Math.PI + dragAz
      const polar = (onFoot ? (inCastle ? 0.5 : 0.72) : 0.98) + dragPolar
      const target = new THREE.Vector3(focusX, focusY, focusZ)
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
    let lootLeft = 0
    const lootState: { x: number; z: number; kind: string; taken: boolean }[] = []
    for (const isl of islands) {
      lootLeft += isl.loot.filter((s) => !s.taken).length
      for (const s of isl.loot) lootState.push({ x: Math.round(s.pos[0] * 10) / 10, z: Math.round(s.pos[1] * 10) / 10, kind: s.kind, taken: s.taken })
    }
    lootLeft += homeIsland.loot.filter((s) => !s.taken).length
    for (const s of homeIsland.loot) lootState.push({ x: Math.round(s.pos[0] * 10) / 10, z: Math.round(s.pos[1] * 10) / 10, kind: s.kind, taken: s.taken })
    let footAlive = 0
    const footState: { x: number; z: number; hp: number; alive: boolean }[] = []
    for (const isl of islands) {
      footAlive += isl.footEnemies.filter((f) => f.alive).length
      for (const f of isl.footEnemies) footState.push({ x: Math.round(f.x * 10) / 10, z: Math.round(f.z * 10) / 10, hp: f.hp, alive: f.alive })
    }
    W.__state = {
      phase,
      mode,
      gold,
      hull,
      maxHull,
      islands: islands.filter((i) => i.taken).length,
      day,
      dayPhase: currentDayPhase(),
      dayTime: Math.round(dayTime * 10) / 10,
      footHealth: walker.health,
      playerPos: [Math.round(player.x * 10) / 10, Math.round(player.z * 10) / 10],
      footPos: [Math.round(walker.x * 10) / 10, Math.round(walker.z * 10) / 10],
      speed: Math.round(player.speed * 10) / 10,
      enemies: enemies.map((e) => ({
      hp: e.hp,
      sunk: e.sunk,
      pos: [Math.round(e.group.position.x * 10) / 10, Math.round(e.group.position.z * 10) / 10] as [number, number],
    })),
      footEnemiesAlive: footAlive,
      footEnemies: footState,
      loot: lootState,
      lootLeft,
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
W.__setFootHealth = (n: number) => {
  walker.health = Math.max(0, n)
  updateHUD()
  if (walker.health <= 0 && phase === 'playing' && mode === 'foot') knockoutWalker()
}
W.__setDayTime = (t: number) => {
  dayTime = THREE.MathUtils.clamp(t, 0, DAY_LENGTH - 1)
  updateHUD()
  updateObjective()
}
W.__teleport = (x: number, z: number) => {
  player.x = x
  player.z = z
  player.speed = 0
  if (player.group) player.group.position.set(x, 0, z)
}
W.__setHeading = (h: number) => {
  player.heading = h
}
W.__teleportFoot = (x: number, z: number) => {
  // Force on-foot mode at the given spot (finds which island it is on).
  let idx = 7
  let bestD = Infinity
  for (let i = 0; i < ISLAND_DEFS.length; i++) {
    const d = Math.hypot(x - ISLAND_DEFS[i].centre[0], z - ISLAND_DEFS[i].centre[1])
    if (d < bestD) {
      bestD = d
      idx = i
    }
  }
  walker.x = x
  walker.z = z
  walker.islandIndex = idx
  walker.heading = 0
  if (walker.group) {
    walker.group.position.set(x, groundY(x, z), z)
    walker.group.rotation.y = 0
    walker.group.visible = true
  }
  if (mode !== 'foot') setMode('foot')
}

updateHUD()
updateObjective()
buildWorld()
