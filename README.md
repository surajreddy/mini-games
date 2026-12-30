# mini-games

Small games made for phones. Open the home page, tap a game, play.

## How it's organised

```
index.html     the games dashboard (plain HTML and CSS, no build step)
2048/          one folder per game
  index.html
  style.css
  game.js
```

- **The dashboard** (`index.html`) is a list of cards, one per game. It stays light on purpose: no framework, no build step.
- **Each game lives in its own folder** with its own `index.html`. A game can use whatever tech suits it (plain JS, a canvas engine, a framework with its own build). Only the folder's `index.html` needs to open in a browser.
- Games link back to the dashboard with `../`, so everything works from any static host.

## Adding a game

1. Make a folder, for example `snake/`, with an `index.html` inside.
2. In the root `index.html`, copy one `<li>` card and point its link at `snake/`.
3. Keep it playable on a phone: touch controls, no page scroll while playing, works in portrait.

## App icon and install

The dashboard has a web app manifest (`manifest.webmanifest`), so it can be added to a phone's home screen and opens full screen like an app. The icon is the 🎳 bowling emoji (Noto Color Emoji), saved as PNGs in `icons/` (192 and 512, plain and maskable, plus a 180 Apple touch icon) and as `favicon.ico`. Every game page uses the same favicon. All paths are relative, so it works on GitHub Pages and on a custom domain.

## Games

| Game | Folder | Tech | Controls |
| --- | --- | --- | --- |
| 2048 | [`2048/`](2048/) | Plain HTML, CSS, JS | Swipe, arrow keys or WASD |
| Tic-tac-toe | [`tic-tac-toe/`](tic-tac-toe/) | Plain HTML, CSS, JS | Tap a square |
| Snake | [`snake/`](snake/) | Canvas, plain JS | Swipe, arrow keys, WASD or on-screen buttons |
| Memory match | [`memory-match/`](memory-match/) | Plain HTML, CSS, JS | Tap a card |
| Whack-a-mole | [`whack-a-mole/`](whack-a-mole/) | Plain HTML, CSS, JS | Tap a hole, or keys 1 to 9 |

2048 saves your best score and your current game in the browser, so a reload picks up where you left off.

Tic-tac-toe plays the computer at Easy (random), Medium (wins and blocks, but misses forks) or Unbeatable (full minimax search), or two people on one phone. You are always X against the computer, and who moves first swaps each game. Its rules and computer players are in `tic-tac-toe/logic.js`, with checks you can run with `node tic-tac-toe/test.js`.

Snake saves your best score. It speeds up a little with each bite and pauses when you switch away. On-screen arrow buttons show under the board; tap **Hide buttons** to swipe only.

Memory match deals a 4 × 4 or 4 × 5 board of picture cards. It counts moves (one move is two cards turned over) and time, and keeps a best score for each board size, fewest moves first, then fastest time. Its rules are in `memory-match/logic.js`, with checks you can run with `node memory-match/test.js`.

Whack-a-mole plays 30-second rounds on a 3 × 3 grid. Tap 🐹 for 1 point and the rare 🌟 for 3, but a 💣 costs 2. Critters pop up faster, hide sooner and come out more at a time as the round goes on. It saves your best score, pauses when you switch away, and buzzes on a hit where the phone supports it. Its rules are in `whack-a-mole/logic.js`, with checks you can run with `node whack-a-mole/test.js`.

## Running it

Open `index.html` in a browser, or serve the folder locally:

```
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Hosting

Everything is static, so GitHub Pages works as is: in the repo's **Settings > Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`. The site would then be at `https://surajreddy.github.io/mini-games/`. The empty `.nojekyll` file tells Pages to serve the files as they are.
