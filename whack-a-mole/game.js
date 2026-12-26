(function () {
  "use strict";

  var W = window.WhackAMole;
  var BEST_KEY = "mini-games.whack-a-mole.best";
  var MAX_FRAME = 250; // ms; longer gaps (a throttled tab) count as this much

  var boardEl = document.getElementById("board");
  var statusEl = document.getElementById("status");
  var scoreEl = document.getElementById("score");
  var timeEl = document.getElementById("time");
  var bestEl = document.getElementById("best");
  var barEl = document.getElementById("timebar");
  var overlayEl = document.getElementById("overlay");
  var overlayTitle = document.getElementById("overlay-title");
  var overlayDetail = document.getElementById("overlay-detail");
  var startBtn = document.getElementById("start");

  var best = readBest();
  var game = null;
  var elapsed = 0;      // game time in ms, only counted while playing
  var lastFrame = null;
  var rafId = null;
  var paused = false;

  var holeEls = [];
  for (var i = 0; i < W.HOLES; i++) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hole";
    btn.dataset.index = i;
    btn.setAttribute("aria-label", "Hole " + (i + 1));
    btn.innerHTML = '<span class="critter"></span>';
    btn.addEventListener("pointerdown", onPointerDown);
    btn.addEventListener("click", onClick);
    boardEl.appendChild(btn);
    holeEls.push(btn);
  }

  function readBest() {
    try {
      var n = Number(localStorage.getItem(BEST_KEY));
      return n > 0 ? n : null;
    } catch (e) { return null; }
  }
  function saveBest(n) {
    try { localStorage.setItem(BEST_KEY, String(n)); } catch (e) { /* private mode */ }
  }

  function buzz(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) { /* not allowed */ }
    }
  }

  function showOverlay(title, detail, button) {
    overlayTitle.textContent = title;
    overlayDetail.textContent = detail || "";
    startBtn.textContent = button;
    overlayEl.hidden = false;
    startBtn.focus({ preventScroll: true });
  }

  function renderHud() {
    var left = game ? W.timeLeft(game, elapsed) : W.ROUND_MS;
    scoreEl.textContent = game ? game.score : 0;
    timeEl.textContent = Math.ceil(left / 1000);
    barEl.style.transform = "scaleX(" + (left / W.ROUND_MS) + ")";
    barEl.parentNode.classList.toggle("low", left <= 5000 && game && !game.over);
    bestEl.textContent = best == null ? "–" : best;
  }

  function clearHoles() {
    holeEls.forEach(function (el, i) {
      el.className = "hole";
      delete el.dataset.id;
      el.setAttribute("aria-label", "Hole " + (i + 1));
    });
  }

  function showCritter(e) {
    var el = holeEls[e.hole];
    el.className = "hole up " + e.kind;
    el.dataset.id = e.id;
    el.querySelector(".critter").textContent = W.KINDS[e.kind].face;
    el.setAttribute("aria-label", "Hole " + (e.hole + 1) + ", " + e.kind);
  }

  function hideCritter(hole, id) {
    var el = holeEls[hole];
    if (String(id) !== el.dataset.id) return;
    el.classList.remove("up");
    delete el.dataset.id;
    el.setAttribute("aria-label", "Hole " + (hole + 1));
  }

  function startRound() {
    game = W.newGame();
    elapsed = 0;
    paused = false;
    clearHoles();
    overlayEl.hidden = true;
    statusEl.textContent = "Go!";
    renderHud();
    run();
  }

  function run() {
    lastFrame = null;
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frame);
  }

  function frame(now) {
    if (lastFrame != null) elapsed += Math.min(now - lastFrame, MAX_FRAME);
    lastFrame = now;
    var events = W.step(game, elapsed);
    events.forEach(function (e) {
      if (e.type === "show") showCritter(e);
      else if (e.type === "hide") hideCritter(e.hole, e.id);
    });
    renderHud();
    if (game.over) endRound();
    else rafId = requestAnimationFrame(frame);
  }

  function endRound() {
    rafId = null;
    clearHoles();
    var newBest = W.isBest(game.score, best);
    if (newBest) {
      best = game.score;
      saveBest(best);
    }
    renderHud();
    statusEl.textContent = newBest ? "New best!" : "Time's up!";
    var detail = game.hits + (game.hits === 1 ? " hit" : " hits") +
      (game.bombs ? " · " + game.bombs + (game.bombs === 1 ? " bomb" : " bombs") : "") +
      " · " + W.accuracy(game) + "% accuracy";
    showOverlay((newBest ? "New best! " : "Time's up! ") + "Score " + game.score, detail, "Play again");
    buzz(newBest ? [30, 60, 30, 60, 60] : 60);
  }

  function pause() {
    if (!game || game.over || paused || !overlayEl.hidden) return;
    paused = true;
    cancelAnimationFrame(rafId);
    rafId = null;
    statusEl.textContent = "Paused";
    showOverlay("Paused", W.timeLeft(game, elapsed) > 0 ? Math.ceil(W.timeLeft(game, elapsed) / 1000) + " seconds left" : "", "Resume");
  }

  function resume() {
    paused = false;
    overlayEl.hidden = true;
    statusEl.textContent = "Go!";
    run();
  }

  function whack(i) {
    if (!game || game.over || paused || !overlayEl.hidden) return;
    var el = holeEls[i];
    var r = W.tap(game, i, elapsed);
    if (r.result === "ignored" || r.result === "miss") return;

    el.classList.add("whacked");
    el.classList.remove("up");
    delete el.dataset.id;
    setTimeout(function () { el.classList.remove("whacked"); }, 160);

    var pop = document.createElement("span");
    var good = r.result === "hit";
    pop.className = "pop " + (good ? "good" : "bad");
    var shown = good ? W.KINDS[r.kind].points : W.KINDS.bomb.points;
    pop.textContent = (shown > 0 ? "+" : "−") + Math.abs(shown);
    el.appendChild(pop);
    setTimeout(function () { pop.remove(); }, 600);

    if (good) {
      buzz(r.kind === "gold" ? [15, 30, 15] : 15);
      statusEl.textContent = r.kind === "gold" ? "Bonus! +3" : "Nice!";
    } else {
      buzz([50, 40, 50]);
      boardEl.classList.remove("shake");
      void boardEl.offsetWidth; // restart the animation
      boardEl.classList.add("shake");
      statusEl.textContent = "Ouch! That was a bomb.";
    }
    renderHud();
  }

  // pointerdown answers the moment a finger lands; click covers keyboards.
  function onPointerDown(e) {
    if (e.button > 0) return;
    e.preventDefault();
    whack(Number(e.currentTarget.dataset.index));
  }
  function onClick(e) {
    if (e.detail === 0) whack(Number(e.currentTarget.dataset.index));
  }

  // Keys 1-9 hit the holes in reading order (1 is top left).
  document.addEventListener("keydown", function (e) {
    if (e.key >= "1" && e.key <= "9" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      whack(Number(e.key) - 1);
    }
  });

  startBtn.addEventListener("click", function () {
    if (paused) resume();
    else startRound();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) pause();
  });
  window.addEventListener("blur", pause);

  renderHud();
})();
