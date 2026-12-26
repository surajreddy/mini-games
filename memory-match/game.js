(function () {
  "use strict";

  var M = window.MemoryMatch;
  var SETTINGS_KEY = "mini-games.memory-match.settings";
  var BEST_KEY = "mini-games.memory-match.best";
  var HIDE_DELAY = 900; // ms a mismatched pair stays up before turning back

  var boardEl = document.getElementById("board");
  var statusEl = document.getElementById("status");
  var movesEl = document.getElementById("moves");
  var timeEl = document.getElementById("time");
  var bestEl = document.getElementById("best");
  var sizeBtns = document.querySelectorAll("[data-size]");

  var settings = readJSON(SETTINGS_KEY) || {};
  if (!M.SIZES[settings.size]) settings.size = "4x4";
  var bests = readJSON(BEST_KEY) || {};

  var game, cardEls, hideTimer, clockTimer, startedAt, seconds;

  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }

  function startGame() {
    clearTimeout(hideTimer);
    stopClock();
    seconds = 0;
    startedAt = null;
    game = M.newGame(settings.size);

    boardEl.style.setProperty("--cols", game.cols);
    boardEl.style.setProperty("--rows", game.rows);
    boardEl.innerHTML = "";
    cardEls = game.cards.map(function (card, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card";
      btn.setAttribute("role", "gridcell");
      btn.dataset.index = i;
      btn.innerHTML = '<span class="inner"><span class="side back"></span><span class="side front"></span></span>';
      btn.querySelector(".front").textContent = card.face;
      btn.addEventListener("click", onCardTap);
      boardEl.appendChild(btn);
      return btn;
    });

    sizeBtns.forEach(function (b) {
      b.setAttribute("aria-checked", String(b.dataset.size === settings.size));
    });
    statusEl.textContent = "Find all " + game.pairs + " pairs";
    render();
  }

  function render() {
    game.cards.forEach(function (card, i) {
      var el = cardEls[i];
      el.classList.toggle("up", card.state === "up");
      el.classList.toggle("matched", card.state === "matched");
      if (card.state !== "up") el.classList.remove("miss");
      el.disabled = card.state === "matched";
      el.setAttribute("aria-label", card.state === "down" ? "Hidden card" : card.face);
    });
    movesEl.textContent = game.moves;
    timeEl.textContent = M.formatTime(seconds);
    var best = bests[game.size];
    bestEl.textContent = best ? best.moves + " · " + M.formatTime(best.seconds) : "–";
  }

  function onCardTap(e) {
    var i = Number(e.currentTarget.dataset.index);
    var hadMismatch = M.needsHide(game);
    var what = M.flip(game, i);
    if (what === "ignored") return;
    if (hadMismatch) clearTimeout(hideTimer);
    if (!startedAt) startClock();

    render();

    if (what === "mismatch") {
      game.open.forEach(function (j) { cardEls[j].classList.add("miss"); });
      hideTimer = setTimeout(function () {
        if (M.hideMismatch(game)) render();
      }, HIDE_DELAY);
    } else if (what === "match") {
      if (M.isWon(game)) win();
      else statusEl.textContent = (game.pairs - game.matches) + " pairs to go";
    }
  }

  function startClock() {
    startedAt = Date.now();
    clockTimer = setInterval(function () {
      seconds = Math.floor((Date.now() - startedAt) / 1000);
      timeEl.textContent = M.formatTime(seconds);
    }, 250);
  }
  function stopClock() {
    clearInterval(clockTimer);
    clockTimer = null;
  }

  function win() {
    stopClock();
    seconds = Math.floor((Date.now() - startedAt) / 1000);
    var score = { moves: game.moves, seconds: seconds };
    var newBest = M.isBetter(score, bests[game.size]);
    if (newBest) {
      bests[game.size] = score;
      writeJSON(BEST_KEY, bests);
    }
    render();
    statusEl.textContent = (newBest ? "New best! " : "You did it! ") +
      game.moves + " moves in " + M.formatTime(seconds);
  }

  sizeBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      if (b.dataset.size === settings.size) return;
      settings.size = b.dataset.size;
      writeJSON(SETTINGS_KEY, settings);
      startGame();
    });
  });
  document.getElementById("new-game").addEventListener("click", startGame);

  startGame();
})();
