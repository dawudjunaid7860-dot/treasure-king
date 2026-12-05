# Treasure King

Open-world pirate game. Sail a bright low-poly sea, sink enemy ships with
cannons, dig up treasure, spend gold on crew and ship upgrades, and take over
every island until you are Pirate King.

**Phase 1 (this build): homepage + the 3D world only. No gameplay yet.**
Tap PLAY and look around the world — ships bob, water moves, the camera
slowly orbits, drag to look. Phase 2 adds the gameplay, only after Dawud
confirms Phase 1.

## How to run

```bash
npm install
npm run build   # tsc + vite, must pass with zero errors
npm run preview # serves dist/ on http://localhost:4173
```

## Stack

- Vite 5 + TypeScript + three (GLTFLoader)
- No physics in Phase 1 (nothing moves but the sea, ships and camera)

## Assets — all free, CC0, real Kenney GLBs

Downloaded from kenney.nl (signed download links from the asset pages):

- **Kenney Pirate Kit** — https://kenney.nl/assets/pirate-kit — 70 assets, CC0.
  Ships (`ship-pirate-large`, `ship-large`, `ship-ghost`, `ship-pirate-small`,
  `ship-wreck`, `boat-row-small`), towers (`tower-complete-large` with the
  blue roof, `tower-complete-small`, `tower-watch`), palms, rocks, sand/grass
  patches, chest, cannons, barrels, crates, flags, dock platform, hut.
  All models share one texture atlas: `Textures/colormap.png`.
- **Kenney Blocky Characters** — https://kenney.nl/assets/blocky-characters —
  CC0. The Pirate Kit has **no character models**, so the pirates standing on
  the islands and docks come from this pack (`character-a/c/e/g/k/m`), each
  with its own texture (`Textures/texture-a/c/e/g/k/m.png`).

The two packs have **different** texture atlases, so they live in separate
folders — `public/assets/kenney/pirate/` and
`public/assets/kenney/blocky-characters/` — and are never flattened together,
or models render white.

The island sand mounds, sea and clouds are simple low-poly shapes made in
code (terrain/scenery, not models). Every ship, tower, palm, rock, chest and
person is a real Kenney GLB. If a GLB fails to load, a plain coloured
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
