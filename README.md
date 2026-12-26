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

## Games

| Game | Folder | Tech | Controls |
| --- | --- | --- | --- |
| 2048 | [`2048/`](2048/) | Plain HTML, CSS, JS | Swipe, arrow keys or WASD |
| Snake | [`snake/`](snake/) | Canvas, plain JS | Swipe, arrow keys, WASD or on-screen buttons |

2048 saves your best score and your current game in the browser, so a reload picks up where you left off.

Snake saves your best score. It speeds up a little with each bite and pauses when you switch away. Tap **Show buttons** for an on-screen d-pad.

## Running it

Open `index.html` in a browser, or serve the folder locally:

```
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Hosting

Everything is static, so GitHub Pages works as is: in the repo's **Settings > Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`. The site would then be at `https://surajreddy.github.io/mini-games/`. The empty `.nojekyll` file tells Pages to serve the files as they are.
