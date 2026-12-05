# Treasure King

Open-world pirate game. Sail a bright low-poly sea, sink enemy ships with
cannons, dig up treasure, spend gold on crew and ship upgrades, and take over
every island until you are Pirate King.

**Phase 2 (this build): the full gameplay loop is in.**
Tap PLAY and sail the black-sail pirate ship: steer with ◀ ▶ (or A/D),
hold SAIL (or W) to move, FIRE cannons (or Space) at the enemy ships,
dig up treasure (E or the DIG button), spend gold on upgrades, and take
over all 3 islands to become Pirate King. No characters, no people
anywhere. No timer — chill pace.

- **Green ghost ship: removed** (Dawud's order 2026-12-05). The 3 enemy
  ships are other pirate ships, each with a different flag colour so you
  can tell them apart: red guards Island 1, blue guards Island 2,
  purple guards Island 3. Each patrols its island and shoots back —
  slowly and fairly, never an instant sink.
- **Sailing:** speed builds while SAIL is held, ship turns with steer.
  Island shores and the edge of the sea block the ship (simple circle
  colliders, no physics engine). The camera follows behind your ship;
  drag to look around and it settles back.
- **Cannons:** FIRE shoots at the nearest enemy in range (3 hits to sink
  one). Enemy ships shoot back only when you are close, first shot after
  a few seconds, one shot every ~3.5s, 9 damage a hit. Your hull is 100.
- **Digging:** when an island's guard ship is sunk, sail to its shore
  and a DIG button appears at the gold X mark — +100 gold, chest dug.
- **Upgrades:** tap 🛒 UPGRADES (game pauses): Faster Ship, Stronger
  Cannons, More Hull — each up to Lv 3, prices 50 / 100 / 200 gold.
- **Takeover + win:** sink an island's guard AND dig its treasure and
  the island is yours — a gold flag is planted on it. 3/3 islands =
  🏆 PIRATE KING! win screen with your gold total. Hull hits 0 = 💥 SUNK!
  retry screen. PLAY AGAIN / RETRY restarts the run.

**Phase 1 fixes (2026-12-05, Dawud's verdict on the first live build):**
characters removed, islands/camera dead steady, fog removed, camera closer,
full texture anisotropy, brighter Kenney-bright colours, homepage rebuilt
as an overlay on the live 3D world. See the verification section below.

## How to run

```bash
npm install
npm run build   # tsc + vite, must pass with zero errors
npm run preview # serves dist/ on http://localhost:4173
```

## Stack

- Vite 5 + TypeScript + three (GLTFLoader)
- No physics engine — plain-math movement, circle colliders for islands,
  patrol orbits and cannonball hit checks. The camera follows the player's
  ship; islands never move; the sea, ships and clouds are the only motion.

## Assets — all free, CC0, real Kenney GLBs

Downloaded from kenney.nl (signed download links from the asset pages):

- **Kenney Pirate Kit** — https://kenney.nl/assets/pirate-kit — 70 assets, CC0.
  Ships (`ship-pirate-large` = your ship, `ship-medium` = red-flag enemy,
  `ship-pirate-small` = blue-flag enemy, `ship-large` = purple-flag enemy,
  `ship-wreck`, `boat-row-small`), towers (`tower-complete-large` with the
  blue roof, `tower-complete-small`, `tower-watch`), palms, rocks, sand/grass
  patches, chest, cannons, barrels, crates, flags, dock platform, hut.
  All models share one texture atlas: `Textures/colormap.png`.
  **The green ghost ship (`ship-ghost.glb`) is NOT loaded anymore**
  (removed in Phase 2 at Dawud's order) — it makes zero requests.
- **No characters:** the Pirate Kit has no character models, and the
  Kenney Blocky Characters pack that was used for the first build was
  **removed entirely at Dawud's order (2026-12-05)** — the 6 character
  models are deleted from the code and from
  `public/assets/kenney/blocky-characters/`, and nothing in the world is a
  person. Only the Pirate Kit ships in the game now (42 GLBs + its
  `Textures/colormap.png` under `public/assets/kenney/pirate/`).

The island sand mounds, sea and clouds are simple low-poly shapes made in
code (terrain/scenery, not models). Every ship, tower, palm, rock, chest and
barrel is a real Kenney GLB. If a GLB fails to load, a plain coloured
placeholder stays in its place and the failure is logged to
`window.__kenneyFailed` — nothing in the scene is a fake lookalike ship.

Credit shown in the game homepage: "3D models: Kenney (kenney.nl), CC0".

## Phase 1 verification (2026-12-05, headless Chromium probe — harness-checked, not phone-verified)

- `npm run build` passes, zero TS errors. dist 3.5 MB (JS 575 kB, + 2.9 MB Kenney GLBs/textures).
- Landscape 844×390 and portrait 390×844: zero console/page errors,
  zero failed requests, 48/48 Kenney models loaded, 0 fallbacks used.
- Homepage renders (title, tagline, PLAY, Kenney credit), PLAY opens the
  world, back-to-menu works, drag-to-look works, camera auto-orbits,
  no horizontal overflow. Portrait shows the "rotate your phone" hint.
- Headless fps 10–13 (SwiftShader software rendering — a headless number,
  not a phone number). Real-phone fps/feel is for Dawud to confirm.
- Bugs found and fixed in probing: homepage title clipped on short
  landscape screens (compact layout added); Phase 1 note overlapped the
  Menu button in portrait (note moved below it); missing favicon 404.

## Phase 1 fixes verification (2026-12-05, headless Chromium probe — harness-checked, not phone-verified)

- `npm run build` passes, zero TS errors. dist 3.5 MB (JS 575 kB, + 2.9 MB Kenney GLBs/textures).
- Landscape 844×390 and portrait 390×844: zero console/page errors,
  zero failed requests, 42/42 Kenney models loaded, 0 fallbacks used,
  **0 requests for blocky-characters** (characters fully removed).
- **Steady islands, proven:** camera position is byte-identical between
  two reads 6s apart with no input, in both orientations. Pixel-diff of
  two screenshots 6s apart: only 4.7% (landscape) / 2.0% (portrait) of
  pixels changed, all of it water facets, bobbing ships and drifting
  clouds — every island, palm, tower and rock is pixel-identical. One
  very faint 1px shoreline shading shimmer remains, visible only in a
  6× amplified diff image; the islands themselves do not move.
- **Sharper:** fog removed, camera closer (radius 52→42, FOV 55→50,
  high ~45° angle like the reference picture), full anisotropy on every
  loaded GLB texture, pixelRatio capped at 2. Sails, tower edges and palm
  leaves read crisp in screenshots.
- **Brighter:** saturated turquoise sea (0x0fb8e8), vivid blue sky
  gradient, warm bright sand, sun 2.0→2.7, hemisphere 1.0→1.4,
  ACES tone mapping at 1.25 exposure. Screenshots read sunny/cheerful.
- **Homepage:** rebuilt as an overlay on the live 3D world (world builds
  on page load behind the menu) — chunky gold TREASURE KING title with a
  navy outline, big gold PLAY button, tagline, Kenney credit. No generic
  gradient, no fake CSS sun/clouds. World UI (back button, note, hint)
  hides while the menu is up.
- Drag-to-look still works; back-to-menu works; portrait shows the
  "rotate your phone" hint. Headless fps 14 (SwiftShader — a headless
  number, not a phone number). Real-phone fps/look is for Dawud to confirm.
- Bugs found and fixed in probing: the world's back button and Phase 1
  note showed through the transparent menu overlay (now hidden while the
  menu is up); the big pirate ship sat dead-centre in front of the camera
  (default view re-aimed to a high ~45° angle); a faint shoreline shimmer
  from wave triangles near the islands (wave damping widened, amplitude
  lowered).

## Phase 2 verification (2026-12-05, headless Chromium probe — harness-checked, not phone-verified)

- `npm run build` passes, zero TS errors. dist 2.8 MB (JS 595 kB, + Kenney GLBs/textures).
- Landscape 844×390 and portrait 390×844: zero console/page errors,
  zero failed requests, 43 Kenney model loads, 0 fallbacks, **0 requests
  for `ship-ghost.glb` and 0 for blocky-characters** (ghost ship gone, no
  characters). Headless fps 12 (SwiftShader — a headless number, not a
  phone number). Real-phone fps/feel is for Dawud to confirm.
- **Full loop played end-to-end by the probe bot (scripted, teleports
  used to travel):** PLAY → sail → sink red-flag enemy (16 shots, hull
  100→91) → DIG (+100 gold, islands 1/3) → buy Faster Ship in the shop
  (gold 100→50) → sink blue-flag enemy → DIG (islands 2/3) → sink
  purple-flag enemy → DIG (islands 3/3) → **🏆 PIRATE KING! win screen**
  (250 gold, PLAY AGAIN works) → RETRY resets the run (hull 100, gold 0,
  islands 0/3) → forced hull 0 → **💥 SUNK! lose screen**. Screenshots
  confirm the win screen, the DIG button, the shop and the bright world.
- **Movement verified in a second focused probe:** keyboard SAIL reaches
  max speed 9.6 (~10), steering turns the ship (heading −2.53 → −1.99),
  reverse reaches −3.4, touch-and-hold SAIL works (speed 5.6+), touch
  FIRE drops an enemy 3 → 2 hp. Screenshot confirms the ship sails
  bow-first (stern to camera, bow pointing away). Note: headless
  SwiftShader runs at only ~2–4 real fps, so wall-clock timings in the
  probe are slow — game-time logic is correct; on a real phone it will
  feel much faster.
- **Balance (as built):** player hull 100, enemy balls 9 damage, enemy
  fire interval 3.5s with a 2.5s first-shot delay, only in range (40).
  Across the full 3-island scripted run the player took 27 damage total
  (9 per island fight) — never close to sinking. Enemy hp 3 (2 hits at
  cannon Lv 3). Dig +100 gold, upgrade prices 50 / 100 / 200.
- **Collider verified:** sailing straight at island A stops the ship at
  29.4 units from the centre (limit is radius + 5 = 22) — the ship never
  passes through an island.
- **Bug fixed during probing:** the DIG button stayed visible behind the
  win/lose overlay and the shop panel — now hidden when an end screen or
  the shop opens.
- Still NOT verified: real-phone touch feel, fps and fun — only Dawud's
  iPhone can confirm those. The bigger map (~1000x, more islands) is
  still a later phase, NOT built.
- **Player-flag fix (2026-12-05, small fix, NOT yet pushed/deployed):** the
  live probe found the player's ship looked like the red-flag enemy it has
  to sink. Cause: the red-flag enemy spawns ~8 units from the player, so
  its big red flag read as the player's flag; the player's own model flags
  (`flag-c` meshes in `ship-pirate-large.glb`, dark-grey in the shared
  colormap atlas) were unreadable. Fix: the model's little flags are
  recoloured solid black in code, and a big GOLD flag (same size as the
  enemy flags) flies from the player's mast — gold is already the player's
  colour (X marks, takeover flags, coins). Black was tried first and
  vanished against the player's own black sails. Enemy flags (red/blue/
  purple) and the objective text are unchanged. Verified in the headless
  probe (844×390, zero errors, 43/43 models): at normal play zoom the
  player's mast flies a big gold flag next to the enemy's big red flag —
  clearly different at a glance.
- **Spawn + grace fix (2026-12-05, small fix, NOT yet pushed/deployed):**
  the live probe found the red-flag enemy spawned ~8 units from the
  player, so the two ships overlapped and the player was shot at
  point-blank range (hull 100→19 before doing anything). Fix: Island 1's
  guard now starts on the FAR side of Island A from the player
  (startAngle 0.6→4.1), ~50 units away; blue 36, purple 77 — no enemy
  spawns within 25 units of the player. Plus a 5s grace period after PLAY:
  no enemy fires for the first 5 game-seconds, and the 2.5s first-shot
  delay starts fresh after grace (playTime is exposed in the probe state).
  Verified in the headless probe (844×390, zero errors, 43/43 models):
  spawn distances red 50.4 / blue 36.0 / purple 77.4; hull stayed 100
  through playTime 11.7 while sitting in range of the red enemy, first
  damage was one 9-dmg hit (hull 91) at playTime 11.9 — slow, not
  instant. Screenshots show the gold-flag player ship and the red-flag
  enemy clearly separate in the same frame. No other balance or gameplay
  changes.
