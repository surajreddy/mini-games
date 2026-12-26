(function () {
  "use strict";

  var L = window.SnakeLogic;
  var COLS = 15;
  var ROWS = 15;
  var BEST_KEY = "mini-games.snake.best";
  var DPAD_KEY = "mini-games.snake.dpad";
  var SWIPE_MIN = 18; // px a finger must travel to count as a turn

  var boardEl = document.getElementById("board");
  var canvas = document.getElementById("canvas");
  var ctx = canvas.getContext("2d");
  var scoreEl = document.getElementById("score");
  var bestEl = document.getElementById("best");
  var pauseBtn = document.getElementById("pause");
  var overlayEl = document.getElementById("overlay");
  var overlayTitle = document.getElementById("overlay-title");
  var overlayText = document.getElementById("overlay-text");
  var overlayBtn = document.getElementById("overlay-btn");
  var dpadEl = document.getElementById("dpad");
  var dpadToggle = document.getElementById("dpad-toggle");

  var game;
  var mode;          // "ready" | "playing" | "paused" | "over"
  var best = readNumber(BEST_KEY);
  var bestBefore = best; // best when this game began, to spot a new record
  var acc = 0;       // ms waiting to be turned into steps
  var lastTime = 0;
  var cell = 0;      // cell size in device pixels

  // ---------- Storage ----------

  function readNumber(key) {
    try { return parseInt(localStorage.getItem(key), 10) || 0; } catch (e) { return 0; }
  }
  function readRaw(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (e) { /* private mode */ }
  }

  // ---------- Game flow ----------

  function newGame() {
    game = L.createGame(COLS, ROWS);
    bestBefore = best;
    acc = 0;
    setMode("ready");
    updateScore();
    draw();
  }

  function setMode(next) {
    mode = next;
    pauseBtn.disabled = mode !== "playing" && mode !== "paused";
    pauseBtn.textContent = mode === "paused" ? "Resume" : "Pause";

    if (mode === "playing") {
      overlayEl.hidden = true;
      lastTime = 0;
      return;
    }
    overlayEl.hidden = false;
    if (mode === "ready") {
      overlayTitle.textContent = "Snake";
      overlayText.textContent = "Swipe or press an arrow key to start.";
      overlayBtn.textContent = "Start";
    } else if (mode === "paused") {
      overlayTitle.textContent = "Paused";
      overlayText.textContent = "Tap to keep going.";
      overlayBtn.textContent = "Resume";
    } else if (mode === "over") {
      overlayTitle.textContent = game.won ? "You filled the board!" : "Game over";
      overlayText.textContent = "Score " + game.score + (game.score > bestBefore ? " · new best" : "");
      overlayBtn.textContent = "Play again";
    }
  }

  function start() {
    if (mode === "ready" || mode === "paused") setMode("playing");
    else if (mode === "over") { newGame(); setMode("playing"); }
  }

  function pause() {
    if (mode === "playing") setMode("paused");
  }

  function turn(dir) {
    if (mode === "over") return;
    L.queueTurn(game, dir);
    if (mode === "ready" || mode === "paused") setMode("playing");
  }

  function updateScore() {
    if (game.score > best) {
      best = game.score;
      write(BEST_KEY, best);
    }
    scoreEl.textContent = game.score;
    bestEl.textContent = best;
  }

  // Fixed-step loop: steps happen every stepMs(score), drawing every frame.
  function frame(now) {
    requestAnimationFrame(frame);
    if (mode !== "playing") return;
    if (!lastTime) lastTime = now;
    acc += Math.min(now - lastTime, 250); // don't jump ahead after a stall
    lastTime = now;

    var changed = false;
    while (mode === "playing" && acc >= L.stepMs(game.score)) {
      acc -= L.stepMs(game.score);
      var result = L.step(game);
      changed = true;
      if (result === "eat" || result === "won") updateScore();
      if (result === "dead" || result === "won") {
        updateScore();
        setMode("over");
        if (navigator.vibrate && result === "dead") navigator.vibrate(60);
      }
    }
    if (changed) draw();
  }

  // ---------- Drawing ----------

  function resize() {
    var dpr = window.devicePixelRatio || 1;
    var px = Math.round(boardEl.clientWidth * dpr);
    cell = Math.floor(px / COLS);
    canvas.width = cell * COLS;
    canvas.height = cell * ROWS;
    draw();
  }

  function css(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw() {
    if (!game || !cell) return;
    var dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;

    ctx.fillStyle = css("--board") || "#cbd5e1";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Faint checkerboard so speed and position are easy to read.
    ctx.fillStyle = dark ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.25)";
    for (var y = 0; y < ROWS; y++) {
      for (var x = (y % 2); x < COLS; x += 2) ctx.fillRect(x * cell, y * cell, cell, cell);
    }

    var pad = Math.max(1, Math.round(cell * 0.08));
    var r = Math.round(cell * 0.28);

    if (game.food) {
      var fx = game.food.x * cell + cell / 2;
      var fy = game.food.y * cell + cell / 2;
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(fx - cell * 0.04, fy - cell * 0.48, cell * 0.08, cell * 0.16);
    }

    var len = game.snake.length;
    for (var i = len - 1; i >= 0; i--) {
      var s = game.snake[i];
      // Head is bright green, the tail fades a little.
      var t = len > 1 ? i / (len - 1) : 0;
      var light = Math.round(45 - t * 12);
      ctx.fillStyle = i === 0 ? "#16a34a" : "hsl(142, 70%, " + light + "%)";
      roundRect(s.x * cell + pad, s.y * cell + pad, cell - pad * 2, cell - pad * 2, r);
      ctx.fill();
    }

    drawEyes(game.snake[0], L.DIRS[game.dir]);
  }

  function drawEyes(head, d) {
    var cx = head.x * cell + cell / 2;
    var cy = head.y * cell + cell / 2;
    var ahead = cell * 0.14;
    var side = cell * 0.18;
    var eyes = [
      { x: cx + d.x * ahead - d.y * side, y: cy + d.y * ahead + d.x * side },
      { x: cx + d.x * ahead + d.y * side, y: cy + d.y * ahead - d.x * side }
    ];
    eyes.forEach(function (e) {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(e.x, e.y, cell * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(e.x + d.x * cell * 0.04, e.y + d.y * cell * 0.04, cell * 0.05, 0, Math.PI * 2);
      ctx.fill();
    });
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
    if (dir) {
      e.preventDefault();
      turn(dir);
      return;
    }
    if (e.key === " " || e.key === "p" || e.key === "P") {
      if (e.target.closest && e.target.closest("button")) return; // let Space press the button
      e.preventDefault();
      if (mode === "playing") pause(); else start();
    } else if (e.key === "Enter" && mode === "over") {
      e.preventDefault();
      start();
    }
  });

  // Swipes: turn as soon as the finger has moved far enough, then measure the
  // next turn from there, so one long gesture can make several turns.
  var swipe = null;
  boardEl.addEventListener("pointerdown", function (e) {
    if (e.target.closest("button")) return;
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, turned: false };
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
  });
  boardEl.addEventListener("pointermove", function (e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    var dx = e.clientX - swipe.x;
    var dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
    turn(dir);
    swipe.x = e.clientX;
    swipe.y = e.clientY;
    swipe.turned = true;
  });
  boardEl.addEventListener("pointerup", function (e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    // A plain tap starts, resumes or restarts.
    if (!swipe.turned && mode !== "playing") start();
    swipe = null;
  });
  boardEl.addEventListener("pointercancel", function () { swipe = null; });
  // Stop the page from scrolling or bouncing under the board, for browsers
  // that ignore touch-action.
  boardEl.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });

  overlayBtn.addEventListener("click", start);
  pauseBtn.addEventListener("click", function () {
    if (mode === "playing") pause(); else start();
  });

  // On-screen buttons react on press, not on release, so turns feel instant.
  dpadEl.addEventListener("pointerdown", function (e) {
    var btn = e.target.closest("[data-dir]");
    if (!btn) return;
    e.preventDefault();
    turn(btn.getAttribute("data-dir"));
  });
  dpadEl.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });

  function setDpad(on) {
    dpadEl.hidden = !on;
    dpadToggle.setAttribute("aria-pressed", on ? "true" : "false");
    dpadToggle.textContent = on ? "Hide buttons" : "Show buttons";
    write(DPAD_KEY, on ? 1 : 0);
  }
  dpadToggle.addEventListener("click", function () { setDpad(dpadEl.hidden); });

  // Pause when the tab is hidden or the window loses focus.
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) pause();
  });
  window.addEventListener("blur", pause);

  window.addEventListener("resize", resize);
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", draw);
  }

  // ---------- Start ----------

  // Buttons show unless the player has hidden them.
  setDpad(readRaw(DPAD_KEY) !== "0");
  newGame();
  resize();
  requestAnimationFrame(frame);
})();
