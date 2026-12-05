# Treasure King

Open-world pirate game. Sail a bright low-poly sea, sink enemy ships with
cannons, get off the ship and find treasure on foot, spend gold on crew
and ship upgrades, take over every island, and go home to sleep in your
castle — until you are Pirate King.

**Phase 3 (this build): the big world is in.** 8 islands (1 home base +
7 treasure islands), islands way bigger, on-foot play with Kenney Mini
Characters, a day → sunset → night cycle, and a giant castle home base.
Tap PLAY at the home dock and sail out: steer with ◀ ▶ (or A/D), hold
SAIL (or W) to move, FIRE cannons (or Space) at the enemy ships, GET OFF
at an island shore to walk around (virtual joystick or WASD), COLLECT
chests and DIG buried X marks for gold, ATTACK the enemy pirates on foot
(or Space), BOARD your ship to sail on, and at night sail home, walk into
your castle, find the bedroom and SLEEP to start a new day. Take over all
7 treasure islands to become Pirate King. No timer — chill pace, except
night pushes you home.

- **Green ghost ship: removed** (Dawud's order 2026-12-05). The 7 enemy
  ships are other pirate ships, each with a different flag colour so you
  can tell them apart: red, blue and purple guard the first 3 islands
  (Phase 2), green, orange, pink and white guard the 4 new islands.
  Each patrols its island and shoots back — slowly and fairly, never an
  instant sink.
- **Bigger map, bigger islands (Phase 3):** world bound radius 320
  (was 110); island radii 36–42, home base 55 (was 11–17); ships scaled
  ~0.85x so they read small against the land; sailing max speed 12
  (was 10). A minimap (top-left) shows the islands as dots, your ship
  as a gold dot, home base marked H, enemy ships as red dots.
- **On foot (Phase 3):** GET OFF appears when your ship is near an
  island shore — your character (Kenney Mini Character, Male A) walks
  on the island with a touch joystick (bottom-left) or WASD/arrows;
  the camera follows close and steep so he reads big. 4 loot spots per
  treasure island (buried X marks you DIG on foot, open chests you
  COLLECT) worth 25–100 gold, plus 1 chest on the home island (+50).
  BOARD near your ship gets you back on. Walking stays on land (circle
  clamp) and out of castle walls.
- **On-foot enemies (Phase 3):** 2 enemy pirates per treasure island
  (Mini Characters, different colours) patrol and chase you when close
  (slower than you, so you can outrun them); touch does 10 damage with
  a 1s cooldown. ATTACK (or Space) swings your sword — 2 hits beats one,
  defeated enemy drops +25 gold. Your on-foot health is 100, shown in
  the HUD while on foot. Knocked out = wake up at home, lose 50 gold,
  that island's enemies reset.
- **Home base + castle (Phase 3):** the home island has a GIANT castle
  from the Kenney Castle Kit — outer walls, corner towers with blue
  roofs, a gate, and a keep. Your gold flag flies there, with a dock at
  the shore. The player starts at the home dock. Inside the keep is a
  bedroom with a bed (built from boxes: frame, mattress, pillow, red
  blanket) — walk in through the gate and the bedroom door.
- **Day / night cycle (Phase 3):** a full day is ~3.5 min — day (~120s,
  bright sun) → sunset (~30s, orange sky) → night (~60s, dark blue,
  stars, a warm lantern light around you, on-foot enemies faster).
  The HUD shows ☀️/🌇/🌙 + Day 1, Day 2… At night the objective tells
  you to go home and sleep. SLEEP appears near the bed → screen fades,
  morning comes: day +1, hull and on-foot health fully healed, gold
  kept, you wake in the bedroom. Staying out at night is allowed but
  harder (dark + faster enemies). The cycle pauses while the shop is
  open and on the homepage.
- **Takeover + win (Phase 3):** sink an island's guard AND dig its
  treasure and the island is yours — a gold flag is planted on it. 7/7
  treasure islands = 🏆 PIRATE KING! win screen. Hull 0 = 💥 SUNK!
  retry screen.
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
- **Kenney Mini Characters** (Phase 3) — https://kenney.nl/assets/mini-characters
  — 40 assets, CC0. Small animated people, own folder
  `public/assets/kenney/mini-characters/` (own `Textures/colormap.png`,
  never flattened with the other packs). Used: `character-male-a`
  (you, with idle/walk/attack-melee-right/pick-up clips),
  `character-male-b/c/d` + `character-female-a/b` + `character-raider`
  (enemy pirates, tinted differently), `weapon-sword` (your sword).
  Plain characters only — no mobility-aid props. The Kenney Blocky
  Characters pack that was used for the first build was **removed
  entirely at Dawud's order (2026-12-05)** and stays removed — the
  6 character models are deleted from the code and from
  `public/assets/kenney/blocky-characters/`, and 0 requests for it are
  made. Only 8 Mini Character GLBs + its texture are copied in
  (1.8 MB), not the whole pack.
- **Kenney Castle Kit** (Phase 3) — https://kenney.nl/assets/castle-kit
  — 75 pieces, CC0. Own folder `public/assets/kenney/castle/` (own
  `Textures/colormap.png`). Used: `wall`, `wall-corner`, `gate`,
  `tower-square-base/mid/top/roof`, `flag-banner-long`. Only the pieces
  actually built into the castle are copied in (116 KB), not the
  whole pack.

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

## Phase 3 verification (2026-12-05, headless Chromium probe — harness-checked, not phone-verified)

- `npm run build` passes, zero TS errors. dist 4.6 MB (JS 629 kB, + Kenney
  GLBs/textures: pirate 2.2 MB, mini-characters 1.8 MB, castle 116 KB).
- Landscape 844×390 and portrait 390×844: zero console/page errors,
  zero failed requests, 202 Kenney model loads (16 mini-characters,
  37 castle, 149 pirate), 0 fallbacks, **0 requests for
  blocky-characters** (stays deleted) and 0 for `ship-ghost.glb`.
- **On-foot loop played end-to-end by the probe bot (scripted,
  teleports used to travel):** PLAY → GET OFF at Island 1 (mode foot,
  walker on the shore) → walk (walker moved 4.2 units on keyboard W)
  → COLLECT a chest (gold 0→75, loot 29→28) → DIG a buried X (gold
  75→125, loot 28→27) → ATTACK a foot enemy twice (hp 2→1→0, defeated,
  +25 gold, alive 14→13; the enemy hit the walker twice on the way in,
  foot health 100→80 — chase + touch damage work) → BOARD the ship
  (mode ship) → FIRE hit the red guard once (hp 3→2).
- **Day/night visuals confirmed in screenshots:** sunset (dayTime 125)
  shows a warm orange sky/sand; night (dayTime 165) is dark blue with
  the 🌙 objective ("Night! Find your bedroom in the castle and
  SLEEP!") and 🌙 day pill. The cycle advances dayTime and the sky,
  sea and sand colours shift with it.
- **Minimap, HUD, shop:** minimap canvas 130×130 renders islands,
  home H, red enemy dots and the gold player dot; day pill reads
  "☀️ Day 1"; foot-health bar shows while on foot; shop opens and
  closes (SHOP visible: true).
- **Collider verified on the bigger islands:** sailing at Island 1
  stops the ship 51.8 units from the centre (limit is radius + 5 = 47)
  — the ship never passes through the bigger islands.
- **Bugs found in probing and fixed:** (1) the player spawned 2 units
  from the home island's collider ring while facing the island, so
  holding SAIL at spawn moved the ship only 2 units — spawn moved to
  (0, 140), 15 units clear of the ring, facing OPEN SEA (+z) so SAIL
  moves the ship from the first press (guard start angles re-checked:
  all still on the far side of their islands from the new spawn);
  (2) the HUD objective pill overlapped the day/gold pills in
  landscape — objective moved below the top row (top 60px), hull bar
  to 104px, foot bar to 148px, minimap to 110px; (3) the on-foot camera
  (radius 20) let the ship fill the frame right after GET OFF and the
  castle walls blocked the view of the walker inside — foot camera now
  radius 13, steeper (polar 0.72), and higher/steeper again inside the
  castle (radius 16, polar 0.5) so it looks over the walls;
  (4) SLEEP radius widened 5→6 so the bed is easier to reach.
- **Re-probe after the fixes (2026-12-05, same harness):** SAIL from
  the new spawn moves the ship 5.5 units (speed 8.4, heading out to
  sea) ✓; the red guard SUNK end-to-end (hp 3→2→1→0 over 5 shots with
  re-aiming before each shot — the two timeouts in between were the
  slow harness waiting on cannonball flight, not misses); ship DIG at
  Island 1 → **islands 1/7, gold +100**, objective advances to "Sink
  the blue-flag ship guarding Island 2!" ✓; SLEEP button appears near
  the bed ✓ → **Day 2, hull 82→100 healed, foot health 100, gold 100
  kept, walker wakes in the bedroom** ✓; day pill reads "☀️ Day 2" ✓.
  Zero console/page errors in the whole re-probe run. Screenshots
  confirm the fixed HUD (no overlaps, objective on its own row) and
  the in-castle camera (bedroom with the red bed visible from above
  the walls, walker + SLEEP button). The full 7/7 win is the same code
  as Phase 2's proven 3/3 win with only the island count changed, and
  1/7 is now proven live in the harness; the remaining 6 islands use
  the identical sink + dig path.
- **Steer/spawn fix round (2026-12-05, live-probe defects, built +
  probed, NOT yet pushed/deployed):** (1) the steer buttons used the
  Unicode ◀/▶ glyphs, which render from an unpredictable fallback
  font and were misread as ▶ ▶ — both buttons are now inline SVG
  triangles (left points left, right points right) that render the
  same on every device and can never flip; (2) the ship spawned
  facing open sea (+z, heading 0), away from every island — spawn
  heading is now computed toward Island 1's centre (atan2(dx, dz),
  ≈ −2.68 rad); (3) steering did nothing at rest because the turn
  factor was |speed|/4 — it now has a 0.35 floor, so the ship turns
  ~18°/s while stopped and exactly as before once sailing. Probe
  (844×390, headless): spawn heading −2.680 rad vs −2.678 toward
  Island 1 (0.1° off); buttons read ◀ / ▶ in the chase view AND
  after dragging the camera to the front (DOM polygon check +
  screenshot pixel analysis); holding left steer while stopped turned
  the ship 37.8° in 3 game-seconds with speed 0 and no movement;
  sailing afterwards still works (speed 4.9). Zero console/page
  errors, zero failed requests. Parent to push/deploy.
- **Headless speed note:** SwiftShader renders the bigger Phase 3
  world at ~0.04× game time (each frame ~2.5s of wall time; ~200 model
  instances vs 43 in Phase 2). That is a headless software-renderer
  number, not a phone number — a real iPhone GPU handles low-poly draw
  calls far better, and Phase 2 ran fine on Dawud's phone. Real-phone
  fps/feel/fun is for Dawud to confirm — label everything
  harness-checked, never phone-verified.
