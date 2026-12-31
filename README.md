# Chroma Escape

**[Play Chroma Escape](https://atifrather001.github.io/chroma-escape/)**

![Chroma Escape](preview.png)

Chroma Escape is a free color block puzzle game for your browser, on a computer or phone. Slide every block out through the door of its color before the clock runs out. There are no ads, purchases or accounts, and it can be added to a phone's home screen and played offline. Blocks crunch through their door row by row, and Android phones vibrate along with it. iPhone browsers do not allow vibration.

It is inspired by the color-block genre. The artwork, sound, name and levels are original, and it is not affiliated with Rollic or Color Block Jam.

## What's in it

- **200 campaign levels** in ten worlds, with hard and super hard levels along the way, plus **60 daily puzzles** in rotation from level 20.
- **25 obstacles**, each introduced on its own level with a short animated card: arrows, ice, layers, stars, chains and keys, joined blocks, frozen, shutter, switching, locked, color-queue and pressure-plate doors, ropes and scissors, bombs, time blocks, mystery crates, curtains, ivy, lifts, dynamite, color paths, barriers, color boxes, chameleons and stones.
- **Four boosters**: Freeze, Hammer, Rocket and Vacuum. They unlock at levels 6, 10, 14 and 18 and are bought with coins earned by playing.
- **Hearts, coins, first-try streaks** with a head start, daily quests, daily gifts, a rainbow block after every ten wins from level 40, and a 36-brick album.
- **Relaxed mode** (no clock, no hearts), color symbols for color-blind play, and keyboard controls: Q and E choose a block, the arrow keys slide it, P pauses.
- The **original 48 levels** (Classic, Advanced, Nightmare, Inferno) are kept as they were in [`classic/`](classic/), with their saved progress. Open them from Settings.

Progress is stored in the browser and does not sync between devices.

## Every level can be beaten

Levels are built by `tools/make.js` and solved by `src/solver.js`. Only boards the solver can finish without boosters are kept, and the full solution to each is stored in `tests/solutions.json`. The tests replay every solution through the same rules the game uses. Clocks and difficulty labels come from the length of those solutions, not from measured play.

## Run locally

Needs Node.js 22 or newer. There is nothing to install.

```sh
npm start        # http://127.0.0.1:4173
npm test
npm run levels   # rebuild all levels; takes several minutes
```

`node tools/generate.js 12 d3` rebuilds only level 12 and daily puzzle 3. Adding `?dev&level=90` to the address opens any level for testing. `tests/playtest.js` plays every stored solution through the real page with touch events; its first lines say how to run it.

## Files

| Path | What it does |
| --- | --- |
| `src/engine.js` | Rules: movement, doors, obstacles, boosters |
| `src/solver.js` | Finds and replays solutions |
| `src/render.js`, `src/audio.js`, `src/confetti.js` | Canvas drawing, synthesized sound, effects |
| `src/main.js`, `src/save.js`, `src/info.js` | Screens, progress, obstacle guide |
| `src/levels.js` | Generated levels |
| `sw.js`, `manifest.webmanifest` | Offline play and home-screen install |

The site is the `main` branch served by GitHub Pages. All paths are relative.
