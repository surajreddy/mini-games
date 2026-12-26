// Checks the rules and the computer players. Run with: node tic-tac-toe/test.js
"use strict";

var assert = require("assert");
var T = require("./logic.js");

var passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

function b(str) {
  // "XO.X....O" -> board array
  return str.split("").map(function (ch) { return ch === "." ? null : ch; });
}

test("result finds rows, columns and diagonals", function () {
  assert.deepStrictEqual(T.result(b("XXX......")), { winner: "X", line: [0, 1, 2] });
  assert.deepStrictEqual(T.result(b(".O..O..O.")), { winner: "O", line: [1, 4, 7] });
  assert.deepStrictEqual(T.result(b("..X.X.X..")), { winner: "X", line: [2, 4, 6] });
  assert.strictEqual(T.result(b("XO.......")), null);
});

test("result calls a full board with no line a draw", function () {
  assert.deepStrictEqual(T.result(b("XOXXOOOXX")), { winner: "draw" });
});

test("a win on the last square counts as a win, not a draw", function () {
  assert.strictEqual(T.result(b("XOXOXOOXX")).winner, "X");
});

test("every level only picks empty squares", function () {
  ["easy", "medium", "hard"].forEach(function (level) {
    for (var n = 0; n < 200; n++) {
      var board = b(".........");
      var turn = "X";
      while (!T.result(board)) {
        var m = T.computerMove(board, turn, level);
        assert.ok(m >= 0 && m < 9 && board[m] === null, level + " picked a bad square " + m);
        board[m] = turn;
        turn = T.other(turn);
      }
    }
  });
});

test("computerMove returns -1 when the game is over", function () {
  assert.strictEqual(T.computerMove(b("XXXOO...."), "O", "hard"), -1);
  assert.strictEqual(T.computerMove(b("XOXXOOOXX"), "X", "easy"), -1);
});

test("medium takes a win and blocks yours", function () {
  // O can win at 2
  assert.strictEqual(T.computerMove(b("OO.XX...."), "O", "medium"), 2);
  // X threatens 2; O must block
  assert.strictEqual(T.computerMove(b("XX..O...."), "O", "medium"), 2);
});

test("unbeatable takes a win over a block", function () {
  // O can win at 5 (3,4,5); X also threatens 2. Winning comes first.
  for (var n = 0; n < 20; n++) assert.strictEqual(T.computerMove(b("XX.OO...X"), "O", "hard"), 5);
});

// Walk every possible game where the opponent tries every move, and the
// unbeatable computer plays every move it considers best. It must never lose.
function neverLoses(computer) {
  var games = 0;
  function walk(board, turn) {
    var r = T.result(board);
    if (r) {
      games++;
      assert.notStrictEqual(r.winner, T.other(computer),
        "unbeatable lost as " + computer + ": " + board.map(function (c) { return c || "."; }).join(""));
      return;
    }
    var moves = turn === computer ? T.bestMoves(board, computer) : T.emptyCells(board);
    moves.forEach(function (m) {
      board[m] = turn;
      walk(board, T.other(turn));
      board[m] = null;
    });
  }
  walk(b("........."), "X");
  return games;
}

test("unbeatable never loses moving first (as X)", function () {
  var games = neverLoses("X");
  assert.ok(games > 0);
  console.log("   checked " + games + " complete games");
});

test("unbeatable never loses moving second (as O)", function () {
  var games = neverLoses("O");
  assert.ok(games > 0);
  console.log("   checked " + games + " complete games");
});

test("medium can be beaten with a fork", function () {
  // X takes a corner, medium takes the centre; find any line of play where X wins.
  var found = false;
  for (var n = 0; n < 500 && !found; n++) {
    var board = b(".........");
    var turn = "X";
    while (!T.result(board)) {
      var m = turn === "X" ? T.computerMove(board, "X", "hard") : T.computerMove(board, "O", "medium");
      board[m] = turn;
      turn = T.other(turn);
    }
    if (T.result(board).winner === "X") found = true;
  }
  assert.ok(found, "medium never lost in 500 games against perfect play");
});

console.log(passed + " tests passed");
