(function () {
  "use strict";

  var SIZE = 4;
  var WIN_VALUE = 2048;
  var BEST_KEY = "mini-games.2048.best";
  var SAVE_KEY = "mini-games.2048.game";
  var SWIPE_MIN = 24; // px a finger must travel to count as a swipe

  var boardEl = document.getElementById("board");
  var tilesEl = document.getElementById("tiles");
  var scoreEl = document.getElementById("score");
  var bestEl = document.getElementById("best");
  var overlayEl = document.getElementById("overlay");
  var overlayTitle = document.getElementById("overlay-title");
  var overlayText = document.getElementById("overlay-text");
  var keepGoingBtn = document.getElementById("keep-going");

  var moveMs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--move")) || 0;

  // Background cells
  var cellsEl = boardEl.querySelector(".cells");
  for (var i = 0; i < SIZE * SIZE; i++) cellsEl.appendChild(document.createElement("span"));

  var grid;          // grid[r][c] = tile or null
  var score;
  var best = readNumber(BEST_KEY);
  var won;           // reached WIN_VALUE at least once
  var keepPlaying;   // chose to continue after winning
  var over;
  var nextId = 1;
  var elements = new Map(); // tile id -> DOM element

  // ---------- Storage ----------

  function readNumber(key) {
    try { return parseInt(localStorage.getItem(key), 10) || 0; } catch (e) { return 0; }
  }

  function save() {
    try {
      localStorage.setItem(BEST_KEY, String(best));
      if (over) {
        localStorage.removeItem(SAVE_KEY);
        return;
      }
      var values = grid.map(function (row) {
        return row.map(function (t) { return t ? t.value : 0; });
      });
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        values: values, score: score, won: won, keepPlaying: keepPlaying
      }));
    } catch (e) { /* storage may be unavailable (private mode) */ }
  }

  function loadSaved() {
    try {
      var data = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!data || !Array.isArray(data.values) || data.values.length !== SIZE) return false;
      grid = emptyGrid();
      var count = 0;
      for (var r = 0; r < SIZE; r++) {
        for (var c = 0; c < SIZE; c++) {
          var v = data.values[r] && data.values[r][c];
          if (v) { grid[r][c] = makeTile(v, r, c); count++; }
        }
      }
      if (!count) return false;
      score = data.score || 0;
      won = !!data.won;
      keepPlaying = !!data.keepPlaying;
      over = false;
      return true;
    } catch (e) { return false; }
  }

  // ---------- Game state ----------

  function emptyGrid() {
    var g = [];
    for (var r = 0; r < SIZE; r++) g.push(new Array(SIZE).fill(null));
    return g;
  }

  function makeTile(value, r, c) {
    return { id: nextId++, value: value, r: r, c: c, isNew: true, merged: false };
  }

  function emptyCells() {
    var cells = [];
    for (var r = 0; r < SIZE; r++)
      for (var c = 0; c < SIZE; c++)
        if (!grid[r][c]) cells.push({ r: r, c: c });
    return cells;
  }

  function addRandomTile() {
    var cells = emptyCells();
    if (!cells.length) return;
    var spot = cells[Math.floor(Math.random() * cells.length)];
    grid[spot.r][spot.c] = makeTile(Math.random() < 0.9 ? 2 : 4, spot.r, spot.c);
  }

  function newGame() {
    tilesEl.innerHTML = "";
    elements.clear();
    grid = emptyGrid();
    score = 0;
    won = false;
    keepPlaying = false;
    over = false;
    addRandomTile();
    addRandomTile();
    hideOverlay();
    render([]);
    save();
  }

  function canMove() {
    if (emptyCells().length) return true;
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var v = grid[r][c].value;
        if (c + 1 < SIZE && grid[r][c + 1].value === v) return true;
        if (r + 1 < SIZE && grid[r + 1][c].value === v) return true;
      }
    }
    return false;
  }

  var VECTORS = {
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 }
  };

  function move(direction) {
    if (over || (won && !keepPlaying)) return;
    var v = VECTORS[direction];
    var rows = [0, 1, 2, 3];
    var cols = [0, 1, 2, 3];
    if (v.dr === 1) rows.reverse();
    if (v.dc === 1) cols.reverse();

    var moved = false;
    var wasWon = won;
    var removed = []; // tiles absorbed by a merge: { tile, r, c }

    for (var r = 0; r < SIZE; r++)
      for (var c = 0; c < SIZE; c++)
        if (grid[r][c]) { grid[r][c].isNew = false; grid[r][c].merged = false; }

    rows.forEach(function (r) {
      cols.forEach(function (c) {
        var tile = grid[r][c];
        if (!tile) return;

        // Slide as far as possible
        var tr = r, tc = c;
        while (true) {
          var nr = tr + v.dr, nc = tc + v.dc;
          if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || grid[nr][nc]) break;
          tr = nr; tc = nc;
        }

        var br = tr + v.dr, bc = tc + v.dc;
        var blocker = (br >= 0 && br < SIZE && bc >= 0 && bc < SIZE) ? grid[br][bc] : null;

        if (blocker && blocker.value === tile.value && !blocker.merged) {
          // Merge into the blocker
          grid[r][c] = null;
          blocker.value *= 2;
          blocker.merged = true;
          score += blocker.value;
          if (blocker.value >= WIN_VALUE && !won) won = true;
          removed.push({ tile: tile, r: br, c: bc });
          moved = true;
        } else if (tr !== r || tc !== c) {
          grid[r][c] = null;
          grid[tr][tc] = tile;
          tile.r = tr; tile.c = tc;
          moved = true;
        }
      });
    });

    if (!moved) return;

    addRandomTile();
    if (score > best) best = score;
    if (!canMove()) over = true;

    render(removed);
    save();

    if (won && !wasWon) {
      setTimeout(function () { showOverlay("win"); }, moveMs + 200);
    } else if (over) {
      setTimeout(function () { showOverlay("lose"); }, moveMs + 300);
    }
  }

  // ---------- Rendering ----------

  function place(el, r, c) {
    el.style.setProperty("--r", r);
    el.style.setProperty("--c", c);
  }

  function setValue(el, value) {
    el.dataset.value = value;
    el.dataset.len = String(value).length;
    el.classList.toggle("super", value > WIN_VALUE);
    el.firstChild.textContent = value;
  }

  function createElement(tile) {
    var el = document.createElement("div");
    el.className = "tile";
    var inner = document.createElement("div");
    inner.className = "tile-inner";
    el.appendChild(inner);
    place(el, tile.r, tile.c);
    setValue(el, tile.value);
    tilesEl.appendChild(el);
    elements.set(tile.id, el);
    return el;
  }

  function render(removed) {
    var live = new Set();

    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var tile = grid[r][c];
        if (!tile) continue;
        live.add(tile.id);
        var el = elements.get(tile.id);
        if (!el) {
          el = createElement(tile);
          if (tile.isNew) el.classList.add("new");
          continue;
        }
        el.classList.remove("new");
        place(el, tile.r, tile.c);
        if (tile.merged) {
          // Show the doubled value once the sliding tile arrives
          (function (el, value) {
            setTimeout(function () {
              setValue(el, value);
              el.classList.remove("merged");
              void el.offsetWidth; // restart the pop animation
              el.classList.add("merged");
            }, moveMs);
          })(el, tile.value);
        }
      }
    }

    // Slide absorbed tiles onto their target, then remove them
    removed.forEach(function (item) {
      var el = elements.get(item.tile.id);
      if (!el) return;
      elements.delete(item.tile.id);
      el.style.zIndex = "0";
      place(el, item.r, item.c);
      setTimeout(function () { el.remove(); }, moveMs);
    });

    // Drop any stray elements (e.g. after loading a saved game)
    elements.forEach(function (el, id) {
      if (!live.has(id)) { el.remove(); elements.delete(id); }
    });

    scoreEl.textContent = score;
    bestEl.textContent = best;
  }

  function showOverlay(kind) {
    if (kind === "win") {
      overlayTitle.textContent = "You made 2048!";
      overlayText.textContent = "Keep going for a bigger tile, or start fresh.";
      keepGoingBtn.hidden = false;
    } else {
      overlayTitle.textContent = "No moves left";
      overlayText.textContent = "Final score: " + score;
      keepGoingBtn.hidden = true;
    }
    overlayEl.hidden = false;
  }

  function hideOverlay() {
    overlayEl.hidden = true;
  }

  // ---------- Input ----------

  var KEYS = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    w: "up", s: "down", a: "left", d: "right",
    W: "up", S: "down", A: "left", D: "right"
  };

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var dir = KEYS[e.key];
    if (!dir) return;
    e.preventDefault();
    move(dir);
  });

  // Swipes: track a single pointer on the board.
  var start = null;

  boardEl.addEventListener("pointerdown", function (e) {
    if (!e.isPrimary || e.target.closest("button")) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
  });

  function endSwipe(e) {
    if (!start || e.pointerId !== start.id) return;
    var dx = e.clientX - start.x;
    var dy = e.clientY - start.y;
    start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
    else move(dy > 0 ? "down" : "up");
  }

  boardEl.addEventListener("pointerup", endSwipe);
  boardEl.addEventListener("pointercancel", function () { start = null; });

  // Belt and braces: stop the page from scrolling or bouncing while swiping
  // on the board, for browsers that ignore touch-action.
  boardEl.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });

  document.getElementById("new-game").addEventListener("click", newGame);
  document.getElementById("try-again").addEventListener("click", newGame);
  keepGoingBtn.addEventListener("click", function () {
    keepPlaying = true;
    hideOverlay();
    save();
    if (over) showOverlay("lose");
  });

  // ---------- Start ----------

  if (loadSaved()) {
    render([]);
    if (!canMove()) { over = true; showOverlay("lose"); }
    else if (won && !keepPlaying) showOverlay("win");
  } else {
    newGame();
  }
})();
