// Checks the memory match rules. Run with: node memory-match/test.js
"use strict";

var assert = require("assert");
var M = require("./logic.js");

var passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

// Index of another card with the same face as card i.
function partner(game, i) {
  for (var j = 0; j < game.cards.length; j++) {
    if (j !== i && game.cards[j].face === game.cards[i].face) return j;
  }
  return -1;
}
// Index of a face-down card whose face differs from card i.
function nonPartner(game, i) {
  for (var j = 0; j < game.cards.length; j++) {
    if (j !== i && game.cards[j].state === "down" && game.cards[j].face !== game.cards[i].face) return j;
  }
  return -1;
}

test("every size deals each face exactly twice", function () {
  Object.keys(M.SIZES).forEach(function (key) {
    for (var n = 0; n < 50; n++) {
      var g = M.newGame(key);
      var s = M.SIZES[key];
      assert.strictEqual(g.cards.length, s.cols * s.rows);
      assert.strictEqual(g.pairs, g.cards.length / 2);
      var counts = {};
      g.cards.forEach(function (c) {
        assert.strictEqual(c.state, "down");
        counts[c.face] = (counts[c.face] || 0) + 1;
      });
      assert.strictEqual(Object.keys(counts).length, g.pairs);
      Object.keys(counts).forEach(function (f) { assert.strictEqual(counts[f], 2); });
    }
  });
});

test("there are enough faces for the biggest board", function () {
  var unique = new Set(M.FACES);
  assert.strictEqual(unique.size, M.FACES.length);
  Object.keys(M.SIZES).forEach(function (key) {
    var s = M.SIZES[key];
    assert.ok(M.FACES.length >= (s.cols * s.rows) / 2);
  });
});

test("shuffle keeps every item and leaves the input alone", function () {
  var input = [1, 2, 3, 4, 5, 6];
  var out = M.shuffle(input, Math.random);
  assert.deepStrictEqual(input, [1, 2, 3, 4, 5, 6]);
  assert.deepStrictEqual(out.slice().sort(), [1, 2, 3, 4, 5, 6]);
});

test("a matching pair stays up and counts one move", function () {
  var g = M.newGame("4x4");
  assert.strictEqual(M.flip(g, 0), "flipped");
  assert.strictEqual(g.moves, 0);
  assert.strictEqual(M.flip(g, partner(g, 0)), "match");
  assert.strictEqual(g.moves, 1);
  assert.strictEqual(g.matches, 1);
  assert.strictEqual(g.cards[0].state, "matched");
  assert.deepStrictEqual(g.open, []);
});

test("a mismatch shows both cards, then the next tap hides them", function () {
  var g = M.newGame("4x4");
  var other = nonPartner(g, 0);
  M.flip(g, 0);
  assert.strictEqual(M.flip(g, other), "mismatch");
  assert.strictEqual(g.moves, 1);
  assert.ok(M.needsHide(g));
  assert.strictEqual(g.cards[0].state, "up");
  assert.strictEqual(g.cards[other].state, "up");

  var third = nonPartner(g, 0);
  if (third === other) third = g.cards.findIndex(function (c, j) { return c.state === "down" && j !== other; });
  assert.strictEqual(M.flip(g, third), "flipped");
  assert.strictEqual(g.cards[0].state, "down");
  assert.strictEqual(g.cards[other].state, "down");
  assert.deepStrictEqual(g.open, [third]);
});

test("hideMismatch turns a shown pair back down", function () {
  var g = M.newGame("4x5");
  M.flip(g, 0);
  M.flip(g, nonPartner(g, 0));
  assert.strictEqual(M.hideMismatch(g), true);
  assert.ok(g.cards.every(function (c) { return c.state === "down"; }));
  assert.strictEqual(M.hideMismatch(g), false);
});

test("tapping the same card twice, or a matched card, does nothing", function () {
  var g = M.newGame("4x4");
  M.flip(g, 0);
  assert.strictEqual(M.flip(g, 0), "ignored");
  assert.strictEqual(g.moves, 0);
  var p = partner(g, 0);
  M.flip(g, p);
  assert.strictEqual(M.flip(g, p), "ignored");
  assert.strictEqual(M.flip(g, 99), "ignored");
});

test("tapping a shown mismatched card doesn't flip it again", function () {
  var g = M.newGame("4x4");
  var other = nonPartner(g, 0);
  M.flip(g, 0);
  M.flip(g, other);
  assert.strictEqual(M.flip(g, other), "ignored");
  assert.ok(M.needsHide(g));
});

test("matching every pair wins, in pairs moves at best", function () {
  Object.keys(M.SIZES).forEach(function (key) {
    var g = M.newGame(key);
    for (var i = 0; i < g.cards.length; i++) {
      if (g.cards[i].state !== "down") continue;
      M.flip(g, i);
      M.flip(g, partner(g, i));
    }
    assert.ok(M.isWon(g));
    assert.strictEqual(g.moves, g.pairs);
    assert.strictEqual(M.flip(g, 0), "ignored");
  });
});

test("random play always finishes and moves only count pairs", function () {
  for (var n = 0; n < 200; n++) {
    var g = M.newGame(n % 2 ? "4x4" : "4x5");
    var taps = 0;
    var results = { flipped: 0, match: 0, mismatch: 0, ignored: 0 };
    while (!M.isWon(g) && taps < 100000) {
      results[M.flip(g, Math.floor(Math.random() * g.cards.length))]++;
      taps++;
    }
    assert.ok(M.isWon(g), "game finished");
    assert.strictEqual(g.moves, results.match + results.mismatch);
    assert.strictEqual(results.match, g.pairs);
  }
});

test("best score prefers fewer moves, then a faster time", function () {
  assert.ok(M.isBetter({ moves: 10, seconds: 50 }, null));
  assert.ok(M.isBetter({ moves: 9, seconds: 90 }, { moves: 10, seconds: 30 }));
  assert.ok(M.isBetter({ moves: 10, seconds: 29 }, { moves: 10, seconds: 30 }));
  assert.ok(!M.isBetter({ moves: 10, seconds: 30 }, { moves: 10, seconds: 30 }));
  assert.ok(!M.isBetter({ moves: 11, seconds: 5 }, { moves: 10, seconds: 30 }));
});

test("formatTime shows minutes and seconds", function () {
  assert.strictEqual(M.formatTime(0), "0:00");
  assert.strictEqual(M.formatTime(9), "0:09");
  assert.strictEqual(M.formatTime(75), "1:15");
  assert.strictEqual(M.formatTime(600), "10:00");
});

console.log("\n" + passed + " checks passed");
