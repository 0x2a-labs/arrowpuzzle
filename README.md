# Gentle Arrows

A calm arrow puzzle for the browser that installs on a phone like an app.
Tap an arrow and it slides out the way it points. Clear them all.

The board is written in [Blood](https://github.com/anomalyco/blood), compiled to
WebAssembly, and drawn with WebGL shaders: glass arrows over flowing silk, coloured
the way light colours a soap film.

- No timers, lives, stars, scores, leaderboard, ads or accounts
- Playing time and mistakes appear only after a board is finished, with a kind word either way
- Four difficulties (Settings), each bigger and tighter than the one before
- Above Easy: mango leaves that turn arrows, a gold key that opens locked arrows, and pairs tied with jasmine
- Two fingers zoom in on big boards
- English and Telugu (Settings → Language / భాష)
- Hints and path lines are free and unlimited
- Optional easier tapping (Settings → Advanced) for small, crowded boards
- Optional time limit (Settings → Advanced), off by default: it never interrupts a board, and the garden then rests for 5 hours. The first screen then counts down to when it opens. **Reset now** in the same place ends the rest at once
- Each finished level grows a South Indian flower, 21 kinds in all: jasmine, marigold, lotus and more
- Every third level also brings an animal, 12 kinds in all, from a rabbit to an elephant
- An animal comes to see a board finished without a mistake; do it in under 30 seconds and two come or, one time in ten, a cloud of butterflies fills the screen
- The garden moves: flowers sway, and the animals stroll across the first screen (still if the phone is set to reduce motion)
- Endless levels, and every board can always be finished: no move can get you stuck
- Soft music and sounds, made by the phone itself, each with its own volume
- Works without internet, and remembers half-finished boards

## Put it online

In the repository on GitHub: **Settings → Pages → Deploy from a branch → `main`, `/ (root)` → Save**.
After a minute or two the game is at <https://arrowpuzzle.0x2a.cfd/>, the address in `CNAME`.

Keep that address. An installed app only gets updates from the address it was
installed from, and progress is stored per address too.

## Install on an Android phone

1. Open the address above in **Chrome**.
2. Tap **Install on this phone** on the first screen. If the button is not there,
   open Chrome's ⋮ menu and choose **Add to Home screen**, then **Install**.
3. Open **Gentle Arrows** from the home screen.

## Get a new version

The app updates itself, from version 2 on: it fetches the new version when it is
opened and switches over on the first screen or while it is out of sight.
**Settings → Check for updates** does it at once and shows the version number.

Version 1 cannot switch by itself. Open the app with internet on, wait about ten
seconds, swipe it away from the recent apps list, and open it again.

Progress is kept on the phone itself. Clearing Chrome's site data erases it.

It needs a browser with WebGL 2, which every current one has.

## Changing the game

```bash
npm start
```

Then open <http://localhost:8000>. `arrows.wasm` is in the repository, so this
works without Blood, and GitHub Pages has nothing to build.

| Where | What |
| --- | --- |
| `game/levels.blood`, `rules.blood` | makes the boards, decides what may leave |
| `game/game.blood`, `track.blood` | taps, hints, zoom, movement |
| `game/draw.blood`, `scene.blood` | shapes and the order they are drawn in |
| `game/shaders.blood` | the look: silk, glass, soap-film colours |
| `game/web.blood` | what JavaScript can call |
| `js/board.js` | starts the wasm and lends it WebGL |
| `js/words.js` | everything the game says, one list per language |
| the rest of `js/` | pages, settings, saving, sound, flowers, animals |

After changing anything in `game/`, build it again. This needs
[Blood](https://github.com/anomalyco/blood) 0.0.26 or newer, and `wasm-ld`, which comes with Rust or
`brew install lld`:

```bash
npm run build
```

```bash
npm test
```

The test plays 1000 levels on every difficulty to the end inside `arrows.wasm`,
checks that boards have not changed, and checks the list of files that phones
download.

After changing any file, raise `VERSION` in both `sw.js` and `js/main.js`, or
phones will keep their saved copy. If a change to `game/levels.blood` alters
existing boards, raise `BOARDS` in `js/main.js` too, and put the new
fingerprints in the test.
