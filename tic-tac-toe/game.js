(function () {
  "use strict";

  var T = window.TicTacToe;
  var SETTINGS_KEY = "mini-games.tic-tac-toe.settings";
  var COMPUTER_DELAY = 380; // ms, so the computer's move doesn't feel instant

  var boardEl = document.getElementById("board");
  var statusEl = document.getElementById("status");
  var levelsEl = document.getElementById("levels");
  var labelX = document.getElementById("label-x");
  var labelO = document.getElementById("label-o");
  var scoreEls = {
    X: document.getElementById("score-x"),
    O: document.getElementById("score-o"),
    draw: document.getElementById("score-draw")
  };
  var modeBtns = document.querySelectorAll("[data-mode]");
  var levelBtns = document.querySelectorAll("[data-level]");

  var settings = readSettings();
  var board, turn, starter, finished, timer;
  var scores = { X: 0, O: 0, draw: 0 };

  // The person is always X against the computer; who moves first swaps each game.
  var HUMAN = "X";
  var COMPUTER = "O";

  var cells = [];
  for (var i = 0; i < 9; i++) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cell";
    btn.setAttribute("role", "gridcell");
    btn.dataset.index = i;
    btn.addEventListener("click", onCellTap);
    boardEl.appendChild(btn);
    cells.push(btn);
  }

  function readSettings() {
    var s = { mode: "computer", level: "medium" };
    try {
      var saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      if (saved && (saved.mode === "computer" || saved.mode === "friend")) s.mode = saved.mode;
      if (saved && /^(easy|medium|hard)$/.test(saved.level)) s.level = saved.level;
    } catch (e) { /* private mode or bad JSON: use defaults */ }
    return s;
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }

  function vsComputer() {
    return settings.mode === "computer";
  }

  function newGame(resetStarter) {
    clearTimeout(timer);
    board = [null, null, null, null, null, null, null, null, null];
    starter = (resetStarter || !starter) ? "X" : T.other(starter);
    turn = starter;
    finished = false;
    boardEl.classList.remove("done");
    render();
    if (vsComputer() && turn === COMPUTER) queueComputer();
  }

  function resetScores() {
    scores = { X: 0, O: 0, draw: 0 };
    renderScores();
  }

  function onCellTap(e) {
    var i = Number(e.currentTarget.dataset.index);
    if (finished || board[i]) return;
    if (vsComputer() && turn !== HUMAN) return;
    play(i);
    if (!finished && vsComputer()) queueComputer();
  }

  function queueComputer() {
    render();
    timer = setTimeout(function () {
      var move = T.computerMove(board, COMPUTER, settings.level);
      if (move !== -1) play(move);
    }, COMPUTER_DELAY);
  }

  function play(i) {
    board[i] = turn;
    var r = T.result(board);
    if (r) {
      finished = true;
      scores[r.winner] += 1;
      renderScores();
      render(r);
      return;
    }
    turn = T.other(turn);
    render();
  }

  function nameOf(player) {
    if (!vsComputer()) return player;
    return player === HUMAN ? "You" : "Computer";
  }

  function statusText(r) {
    if (r) {
      if (r.winner === "draw") return "It's a draw.";
      if (vsComputer()) return r.winner === HUMAN ? "You win!" : "The computer wins.";
      return r.winner + " wins!";
    }
    if (vsComputer()) return turn === HUMAN ? "Your turn (X)" : "Computer is thinking…";
    return turn + "'s turn";
  }

  function render(r) {
    var waiting = vsComputer() && turn === COMPUTER && !finished;
    for (var i = 0; i < 9; i++) {
      var c = cells[i];
      var mark = board[i];
      if (c.dataset.mark !== (mark || "")) {
        c.dataset.mark = mark || "";
        c.innerHTML = mark ? '<span class="mark">' + mark + "</span>" : "";
      }
      c.disabled = finished || !!mark || waiting;
      c.classList.toggle("win", !!(r && r.line && r.line.indexOf(i) !== -1));
      var row = Math.floor(i / 3) + 1, col = (i % 3) + 1;
      c.setAttribute("aria-label", "Row " + row + ", column " + col + ": " + (mark || "empty"));
    }
    boardEl.classList.toggle("done", finished);
    statusEl.textContent = statusText(r);
  }

  function renderScores() {
    scoreEls.X.textContent = scores.X;
    scoreEls.O.textContent = scores.O;
    scoreEls.draw.textContent = scores.draw;
  }

  function renderControls() {
    modeBtns.forEach(function (b) {
      b.setAttribute("aria-checked", String(b.dataset.mode === settings.mode));
    });
    levelBtns.forEach(function (b) {
      b.setAttribute("aria-checked", String(b.dataset.level === settings.level));
    });
    levelsEl.hidden = !vsComputer();
    labelX.textContent = vsComputer() ? nameOf(HUMAN) + " (X)" : "Player X";
    labelO.textContent = vsComputer() ? nameOf(COMPUTER) + " (O)" : "Player O";
  }

  // Changing who you play starts fresh: new scores and X moves first.
  modeBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      if (settings.mode === b.dataset.mode) return;
      settings.mode = b.dataset.mode;
      saveSettings();
      renderControls();
      resetScores();
      newGame(true);
    });
  });
  levelBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      if (settings.level === b.dataset.level) return;
      settings.level = b.dataset.level;
      saveSettings();
      renderControls();
      resetScores();
      newGame(true);
    });
  });

  document.getElementById("new-game").addEventListener("click", function () { newGame(false); });
  document.getElementById("reset-scores").addEventListener("click", function () {
    resetScores();
    newGame(true);
  });

  renderControls();
  renderScores();
  newGame(true);
})();
