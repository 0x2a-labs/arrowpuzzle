# Gentle Arrows

A calm arrow puzzle for the browser that installs on a phone like an app.
Tap an arrow and it slides out the way it points. Clear them all.

- No time limits, lives, stars, scores, leaderboard, ads or accounts
- Playing time and mistakes appear only after a board is finished, with a kind word either way
- Hints and path lines are free and unlimited
- Optional easier tapping (Settings → Advanced) for small, crowded boards
- Each finished level grows a South Indian flower: jasmine, marigold, lotus and more
- Endless levels, and every board can always be finished: no move can get you stuck
- Soft music and sounds, played live by the phone, each with its own volume
- Works without internet, and remembers half-finished boards

## Put it online

In the repository on GitHub: **Settings → Pages → Deploy from a branch → `main`, `/ (root)` → Save**.
After a minute or two the game is at <https://0x2a-labs.github.io/arrowpuzzle/>.

## Install on an Android phone

1. Open the address above in **Chrome**.
2. Tap **Install on this phone** on the first screen. If the button is not there,
   open Chrome's ⋮ menu and choose **Add to Home screen**, then **Install**.
3. Open **Gentle Arrows** from the home screen.

Progress is kept on the phone itself. Clearing Chrome's site data erases it.

## Changing the game

There is nothing to build; the files are served as they are.

```bash
python3 -m http.server 8000
```

```bash
npm test
```

The test plays the first 1000 levels to the end.

After changing any file, raise `VERSION` in `sw.js`, or phones will keep their
saved copy. An update shows up the second time the app is opened. If a change to
`js/levels.js` alters existing boards, raise `GENERATOR_VERSION` there too.
