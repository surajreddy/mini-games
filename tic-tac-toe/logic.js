/*
  Tic-tac-toe rules and computer players. No DOM here, so it can be tested
  with Node: `node tic-tac-toe/test.js`.

  A board is an array of 9 cells, each "X", "O" or null, read left to right,
  top to bottom:
    0 | 1 | 2
    3 | 4 | 5
    6 | 7 | 8
*/
(function (root) {
  "use strict";

  var LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
    [0, 4, 8], [2, 4, 6]             // diagonals
  ];
  var CORNERS = [0, 2, 6, 8];

  function other(player) {
    return player === "X" ? "O" : "X";
  }

  function emptyCells(board) {
    var cells = [];
    for (var i = 0; i < 9; i++) if (!board[i]) cells.push(i);
    return cells;
  }

  // Returns { winner: "X" | "O", line: [a, b, c] }, { winner: "draw" }, or null while play goes on.
  function result(board) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      var v = board[l[0]];
      if (v && v === board[l[1]] && v === board[l[2]]) return { winner: v, line: l.slice() };
    }
    if (emptyCells(board).length === 0) return { winner: "draw" };
    return null;
  }

  function pick(list, rand) {
    return list[Math.floor(rand() * list.length)];
  }

  // A cell where `player` would complete a line right now, or -1.
  function winningMove(board, player) {
    var cells = emptyCells(board);
    for (var i = 0; i < cells.length; i++) {
      var b = board.slice();
      b[cells[i]] = player;
      var r = result(b);
      if (r && r.winner === player) return cells[i];
    }
    return -1;
  }

  // Score a position for `me`, with `turn` to move. Faster wins and slower losses score higher.
  function minimax(board, turn, me, depth) {
    var r = result(board);
    if (r) {
      if (r.winner === "draw") return 0;
      return r.winner === me ? 10 - depth : depth - 10;
    }
    var cells = emptyCells(board);
    var best = turn === me ? -Infinity : Infinity;
    for (var i = 0; i < cells.length; i++) {
      board[cells[i]] = turn;
      var s = minimax(board, other(turn), me, depth + 1);
      board[cells[i]] = null;
      if (turn === me ? s > best : s < best) best = s;
    }
    return best;
  }

  // Every move that scores as well as the best one, so the computer doesn't always play the same game.
  function bestMoves(board, player) {
    var cells = emptyCells(board);
    var top = -Infinity;
    var moves = [];
    for (var i = 0; i < cells.length; i++) {
      var b = board.slice();
      b[cells[i]] = player;
      var s = minimax(b, other(player), player, 1);
      if (s > top) { top = s; moves = [cells[i]]; }
      else if (s === top) moves.push(cells[i]);
    }
    return moves;
  }

  /*
    Choose a move for `player`.
    - easy:   any empty square at random.
    - medium: wins if it can, blocks your win, otherwise likes the centre and
              corners. It can't see forks, so it can be beaten.
    - hard:   full minimax search. It never loses.
  */
  function computerMove(board, player, level, rand) {
    rand = rand || Math.random;
    var cells = emptyCells(board);
    if (cells.length === 0 || result(board)) return -1;

    if (level === "easy") return pick(cells, rand);

    if (level === "medium") {
      var win = winningMove(board, player);
      if (win !== -1) return win;
      var block = winningMove(board, other(player));
      if (block !== -1) return block;
      if (!board[4]) return 4;
      var corners = CORNERS.filter(function (c) { return !board[c]; });
      if (corners.length && rand() < 0.7) return pick(corners, rand);
      return pick(cells, rand);
    }

    return pick(bestMoves(board, player), rand);
  }

  var api = {
    LINES: LINES,
    other: other,
    emptyCells: emptyCells,
    result: result,
    winningMove: winningMove,
    bestMoves: bestMoves,
    computerMove: computerMove
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TicTacToe = api;
})(this);
