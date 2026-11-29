# Tumble Yard — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yandreload/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yandreload/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Entry for the make.fun bounty
[Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
($100 USDC, 50 paid places, entries close Mon 30 Nov 2026 10:00 WIB).

**Tumble Yard** is a 2D physics sandbox that plays offline in a desktop
browser from its own static files — no network requests, no libraries, no
build step. Build it. Break it. Launch it.

## The game

A hand-written verlet physics engine (particles + distance constraints,
6 substeps a frame) drives beams, crates, balls, wheels and ropes. Joints
snap under strain or a hard hit, dust flies, and the structure comes down
for real — a wrecking ball does not bounce off a tower, it breaks through it.

- **Build:** beams (snap to joints), crates, balls, wheels and ropes, plus
  an eraser. Drag to place; everything you build is simulated live.
- **Launch:** the slingshot fires a heavy wrecking ball with a power meter
  and a predicted flight path.
- **Star Tower challenge:** press T (or the ★ Tower button) to raise a
  pyramid of crates with a gold star on top. Knock the star to the ground
  for +500 points. Every snapped joint scores +10.
- **Quake:** press Q to shake the whole yard. Pause with Space, clear with C.

## Controls

| Input | Does |
| --- | --- |
| Mouse drag | Place the selected tool (beam, crate, ball, wheel, rope, slingshot) |
| Click a part with the Eraser | Remove it |
| Keys 1–7 | Pick a tool: Beam, Block, Ball, Wheel, Rope, Launch, Eraser |
| Space | Pause / resume (also starts from the title screen) |
| T | Build the Star Tower |
| Q | Quake |
| C | Clear everything |

Score and best score are shown in the top bar; the best survives in
localStorage. Sounds are small synthesised WebAudio blips (thud, snap,
twang, win) with a mute toggle — no audio files.

## The screenshots

All four are real renders of the game's own code, staged by `game/src/shots.js`
with `?shot=` and a fixed seed:

1. `1-build.jpg` — a truss bridge of beams and piers with balls rolling
   across it, a wheel and a ball on the ground, toolbar below.
2. `2-collapse.jpg` — the Star Tower mid-collapse: crates leaning, the star
   sliding off, 3 joints broken, the wrecking ball just spent.
3. `3-launch.jpg` — a car (chassis + two wheels) mid-flight off the ramp.
4. `4-result.jpg` — the result: "STAR DOWN! +500", the fallen tower, the
   star on the ground.

## Run it

```sh
node serve.ts
# open http://localhost:8080/
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library (`vendor/makefun-game.ts`, the kit's copy,
unchanged).

## Layout

```
main.ts            hand-in program (Node 22)
serve.ts           tiny static server for local play
game/
  index.html       page, top bar, toolbar
  src/
    config.js      constants and the toolbar's tools
    random.js      seeded RNG (mulberry32)
    physics.js     verlet engine: particles, constraints, collisions
    world.js       parts, tools, Star Tower, scoring, dust
    render.js      canvas drawing: sky, parts, ghost, aim, banners
    input.js       mouse placement and keyboard shortcuts
    sound.js       synthesised WebAudio effects
    shots.js       the four staged screenshot scenes
    main.js        boot, game loop, HUD, title screen
vendor/
  makefun-game.ts  the kit's dossier library, unchanged
screenshots/      the four real renders above
shots.json         the four ?shot scenes
tools/             take-shots.mjs, probe-shots.mjs, play-test.mjs, probe-step.mjs
```

## Licence

MIT — see `LICENSE`.

## Verified

- `node serve.ts` + headless Chromium play test: title screen, mouse beam
  build, Star Tower (T), quake (Q) — no page errors.
- The four screenshots are real renders of the game's own code
  (`?shot=build|collapse|launch|result&seed=7`), each 1280×720 JPEG under
  the 256 KiB gate cap, visually checked frame by frame.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `dossier.json` (532,649
  bytes, under the 1.5 MiB cap); `game/` is 10 files, 56,856 bytes, with no
  external references.
- The kit's local check passes everything it can check without transcripts
  (`competition_open`, `snapshot`, `license_osi`, `entrypoint`); the
  transcript checks run after the parent bundles the sessions.
