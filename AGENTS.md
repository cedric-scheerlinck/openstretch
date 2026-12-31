# Guide for AI agents

A static web app: no server, no build step, no dependencies. Keep it that way, and keep it small.

- `app/`: the app itself. `ending/`: the treat after the last stretch. `images/`: the icons and the QR code. `font/`: the font. `tools/`: checks to run by hand, not part of the page.
- `index.html`, `sw.js` and `manifest.webmanifest` stay in the top folder: `sw.js` can only keep files beside or below it for offline, and home screens and saved copies count on these addresses. `preview-3.jpg` stays too, and so does the older `preview-2.jpg`, because links already shared use their addresses.

| To change                                               | Edit                                                                                                      |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Stretches: which, order, wording, times, poses          | `app/stretches.js` (format at the top)                                                                    |
| Drawing colors, body and clothes                        | `LOOK` at the top of `app/figure.js`, and the shapes in `NET` below                                       |
| The QR code on the start card                           | `images/qr.svg`, made for the live address: make a new one if the app moves                               |
| Page colors, type, layout                               | `app/style.css` (colors at the top)                                                                       |
| Areas and how a routine is picked                       | `app/mix.js`                                                                                              |
| Times on the start card                                 | `TIMES` in `app/app.js`                                                                                   |
| End-of-hold chimes                                      | `CHIMES` in `app/chimes.js`                                                                               |
| Timer, gaps between stretches, swipes, keys, chime menu | `app/app.js`                                                                                              |
| The endings: which for how many minutes, length, words  | `ENDINGS` in `ending/ending.js`                                                                           |
| What he does in an ending                               | `SCRIPTS` in `ending/moves.js`, then run `node tools/hands.js`, which writes `ending/holds.js`            |
| The streak: its rule, colors and star on the start card | `app/streak.js` |
| The stars it adds at the end of an ending               | `ending/stars.js`                                                                                         |
| Fireworks, sky and disco lights                         | `SHOWS` in `ending/sky.js`. They are timed to the music                                                   |
| Music and firework sounds                               | `ending/tune.js`                                                                                          |
| The visit count: what it sends, and when                | the end of `app/app.js`. An empty `COUNTER` turns it off                                                  |
| Name                                                    | the first lines of `index.html`, `manifest.webmanifest`, `README.md`                                      |
| Icon                                                    | `images/icon.png` and `images/icon-android.png` (smaller figure, as Android crops to a circle), 512 x 512 |
| Picture on shared links                                 | `preview-3.jpg`, 1200 x 630, under a new name, and the `og:image` lines in `index.html`                   |

- To add a stretch, copy the entry closest to it in `stretches.js` and change it. The 3D figure is drawn from the pose, so every stretch keeps the same style.
- The floor stretches come first (Legs, Hips, Back), then the standing ones (Standing, Arms, Neck), so people get up only once. Put a new stretch on its side of that line, next to one in the same position. Its `place` and `near` set how long people get to move into it: 4, 6 or 8 seconds, and 10 to get up from the floor (`MOVE` in `app.js`). It is better to be ready a second early than late.
- Give every new stretch an area and a place in `TURNS` in `mix.js`, with the areas taking turns. A routine takes the stretches gone longest without: one for every area first, then what still fits. The order in `TURNS` only decides between equals, so its first few are what a new person gets.
- Two leans in one leg position are one stretch: give the pose a `second`, as in 90/90 hips. It counts as one stretch everywhere.
- Don't count repetitions for people. A stretch is one hold, or slow movement at their own pace, for one plain time.
- After changing a pose, look at the start, the middle, the full stretch and the other side. Limbs should not jump or pass through each other, and hands should stay within arm's reach.
- A hand or forearm that would sink into the body is moved out to its surface, and the fingers bend until they touch (`keepOn` in `figure.js`). Place hands close to where they belong; it does the last bit.
- The scripts share one scope, so two files can't use the same top-level name.
- The figure is drawn by the graphics chip (`NET` and `PAINT` in `figure.js`): a net of points round every bone, fitted to the body's soft shapes for each picture. More points or shapes cost time on a phone. Three quick taps on the section's name, or the d key, show the real size and speed.
- To check a change, run `python3 -m http.server` here and open http://localhost:8000 at phone size and computer size. Each stretch must fit its screen without scrolling. `#cat-cow` at the end of the address opens that stretch.
- **With every release, raise each `v=` in `index.html` by one.** Browsers keep files for a while, and a new page with an old script breaks.
- If you add a file the page needs, list it in `sw.js` too, or it won't work offline.
- The endings are fetched as the last stretch begins. `spent` in `app.js` counts the seconds the timer ran, and nine tenths of a level is enough for its ending. `node tools/check.js twenty` lists the worst moments of a dance: hands inside the body, feet that slide, joints that bend too far.
- Nothing in an ending may flash: large parts of the screen change brightness less than 3 times a second.
- To look at an ending without a whole routine, put `?ending=30` (or 5, 10, 15, 20) at the end of the address and tap. Nothing in the app shows this.
