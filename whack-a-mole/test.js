// Checks the whack-a-mole rules. Run with: node whack-a-mole/test.js
"use strict";

var assert = require("assert");
var W = require("./logic.js");

var passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

// A repeatable random number source.
function seeded(seed) {
  var s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Run a whole round in 16 ms frames, calling onFrame(game, t, events) each frame.
function play(rand, onFrame) {
  var g = W.newGame(rand);
  for (var t = 0; t <= W.ROUND_MS + 16; t += 16) {
    var ev = W.step(g, t);
    if (onFrame) onFrame(g, t, ev);
  }
  return g;
}

test("a new game has 9 empty holes and no score", function () {
  var g = W.newGame();
  assert.strictEqual(g.holes.length, 9);
  assert.ok(g.holes.every(function (h) { return h === null; }));
  assert.strictEqual(g.score, 0);
  assert.strictEqual(g.over, false);
  assert.strictEqual(W.timeLeft(g, 0), 30000);
});

test("the pace speeds up over the round", function () {
  var start = W.paceAt(0), mid = W.paceAt(15000), end = W.paceAt(30000);
  assert.ok(start.up > mid.up && mid.up > end.up, "critters stay up for less time");
  assert.ok(start.gap > mid.gap && mid.gap > end.gap, "pop-ups come more often");
  assert.strictEqual(start.maxUp, 1);
  assert.strictEqual(mid.maxUp, 2);
  assert.strictEqual(end.maxUp, 3);
  assert.ok(end.bomb > start.bomb, "more decoys later on");
});

test("critters pop out and never exceed the limit for that moment", function () {
  for (var seed = 1; seed <= 30; seed++) {
    var shows = 0;
    play(seeded(seed), function (g, t, ev) {
      ev.forEach(function (e) { if (e.type === "show") shows++; });
      assert.ok(W.upCount(g) <= W.paceAt(t).maxUp, "too many up at " + t);
    });
    assert.ok(shows > 30, "only " + shows + " pop-ups in a round");
  }
});

test("more pop-ups happen in the last 10 seconds than the first 10", function () {
  var early = 0, late = 0;
  for (var seed = 1; seed <= 20; seed++) {
    play(seeded(seed), function (g, t, ev) {
      ev.forEach(function (e) {
        if (e.type !== "show") return;
        if (t < 10000) early++;
        else if (t >= 20000) late++;
      });
    });
  }
  assert.ok(late > early * 1.5, "early " + early + ", late " + late);
});

test("every kind turns up across rounds", function () {
  var seen = {};
  for (var seed = 1; seed <= 20; seed++) {
    play(seeded(seed), function (g, t, ev) {
      ev.forEach(function (e) { if (e.type === "show") seen[e.kind] = true; });
    });
  }
  assert.deepStrictEqual(Object.keys(seen).sort(), ["bomb", "gold", "mole"]);
});

test("an untapped critter hides when its time is up", function () {
  var g = W.newGame(seeded(3));
  var ev = W.step(g, 400);
  var shown = ev.filter(function (e) { return e.type === "show"; })[0];
  assert.ok(shown, "first critter shows at 400 ms");
  var until = g.holes[shown.hole].until;
  W.step(g, until - 1);
  assert.ok(g.holes[shown.hole], "still up just before its time");
  var later = W.step(g, until);
  assert.ok(later.some(function (e) { return e.type === "hide" && e.id === shown.id; }));
  assert.strictEqual(g.holes[shown.hole], null);
});

test("tapping a mole scores 1 and clears the hole", function () {
  var g = W.newGame();
  g.holes[4] = { id: 1, kind: "mole", until: 2000 };
  var r = W.tap(g, 4, 1000);
  assert.strictEqual(r.result, "hit");
  assert.strictEqual(r.points, 1);
  assert.strictEqual(g.score, 1);
  assert.strictEqual(g.holes[4], null);
  assert.strictEqual(W.tap(g, 4, 1001).result, "miss", "a second tap finds an empty hole");
});

test("the bonus critter scores 3", function () {
  var g = W.newGame();
  g.holes[0] = { id: 1, kind: "gold", until: 2000 };
  assert.strictEqual(W.tap(g, 0, 500).points, 3);
  assert.strictEqual(g.score, 3);
  assert.strictEqual(g.hits, 1);
});

test("the decoy takes 2 points away but never below 0", function () {
  var g = W.newGame();
  g.score = 5;
  g.holes[1] = { id: 1, kind: "bomb", until: 2000 };
  var r = W.tap(g, 1, 500);
  assert.strictEqual(r.result, "bomb");
  assert.strictEqual(r.points, -2);
  assert.strictEqual(g.score, 3);
  g.score = 1;
  g.holes[2] = { id: 2, kind: "bomb", until: 2000 };
  assert.strictEqual(W.tap(g, 2, 500).points, -1);
  assert.strictEqual(g.score, 0);
  assert.strictEqual(g.bombs, 2);
});

test("a tap after a critter's time is up is a miss", function () {
  var g = W.newGame();
  g.holes[3] = { id: 1, kind: "mole", until: 1000 };
  assert.strictEqual(W.tap(g, 3, 1000).result, "miss");
  assert.strictEqual(g.score, 0);
});

test("the round ends at 30 seconds, clears the holes and ignores taps", function () {
  var g = W.newGame(seeded(9));
  W.step(g, 29990);
  var ev = W.step(g, 30000);
  assert.ok(ev.some(function (e) { return e.type === "end"; }));
  assert.ok(g.over);
  assert.strictEqual(W.upCount(g), 0);
  assert.strictEqual(W.tap(g, 0, 30001).result, "ignored");
  assert.deepStrictEqual(W.step(g, 31000), [], "nothing happens after the end");
});

test("bad hole numbers are ignored", function () {
  var g = W.newGame();
  [-1, 9, 1.5, NaN].forEach(function (i) {
    assert.strictEqual(W.tap(g, i, 100).result, "ignored");
  });
  assert.strictEqual(g.taps, 0);
});

test("a long pause between frames doesn't burst many critters out at once", function () {
  var g = W.newGame(seeded(5));
  W.step(g, 0);
  var ev = W.step(g, 12000); // one big jump
  var shows = ev.filter(function (e) { return e.type === "show"; }).length;
  assert.ok(shows <= W.paceAt(12000).maxUp, shows + " shown at once");
});

test("a perfect player who taps every critter as it shows scores well", function () {
  var g = play(seeded(11), function (g, t, ev) {
    ev.forEach(function (e) {
      if (e.type === "show" && e.kind !== "bomb") W.tap(g, e.hole, t);
    });
  });
  assert.ok(g.score > 30, "score " + g.score);
  assert.strictEqual(g.bombs, 0);
  assert.strictEqual(W.accuracy(g), 100);
});

test("accuracy and best score", function () {
  var g = W.newGame();
  assert.strictEqual(W.accuracy(g), 0);
  g.taps = 4; g.hits = 3;
  assert.strictEqual(W.accuracy(g), 75);
  assert.ok(W.isBest(5, null));
  assert.ok(W.isBest(6, 5));
  assert.ok(!W.isBest(5, 5));
  assert.ok(!W.isBest(0, null), "a zero score isn't saved as a best");
});

console.log(passed + " passed");
