# Treasure King

Open-world pirate game. Sail a bright low-poly sea, sink enemy ships with
cannons, dig up treasure, spend gold on crew and ship upgrades, and take over
every island until you are Pirate King.

**Phase 1 (this build): homepage + the 3D world only. No gameplay yet.**
Tap PLAY and look around the world — ships bob gently, water moves, the
camera stays dead still, drag to look. No characters, no people anywhere.
Phase 2 adds the gameplay, only after Dawud confirms Phase 1.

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
- No physics in Phase 1 (nothing moves but the sea, the ships and the clouds;
  the camera never moves unless the user drags it)

## Assets — all free, CC0, real Kenney GLBs

Downloaded from kenney.nl (signed download links from the asset pages):

- **Kenney Pirate Kit** — https://kenney.nl/assets/pirate-kit — 70 assets, CC0.
  Ships (`ship-pirate-large`, `ship-large`, `ship-ghost`, `ship-pirate-small`,
  `ship-wreck`, `boat-row-small`), towers (`tower-complete-large` with the
  blue roof, `tower-complete-small`, `tower-watch`), palms, rocks, sand/grass
  patches, chest, cannons, barrels, crates, flags, dock platform, hut.
  All models share one texture atlas: `Textures/colormap.png`.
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
