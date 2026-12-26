/*
  Whack-a-mole rules. No DOM here, so it can be tested with Node:
  `node whack-a-mole/test.js`.

  Time is game time in milliseconds since the round started. The page only
  counts time while the tab is visible, so a round pauses when you switch
  away. Call step(game, t) every frame to hide critters whose time is up and
  pop new ones out, and tap(game, hole, t) when a hole is tapped.

  Three kinds pop out:
    mole  - the usual critter, +1
    gold  - rare bonus critter, +3, hides faster
    bomb  - the decoy, -2 (the score never drops below 0)

  Over the 30-second round critters stay up for less time, pop out more
  often, and more of them can be up at once.
*/
(function (root) {
  "use strict";

  var HOLES = 9;
  var ROUND_MS = 30000;

  var KINDS = {
    mole: { face: "🐹", points: 1 },
    gold: { face: "🌟", points: 3 },
    bomb: { face: "💣", points: -2 }
  };

  // How the round speeds up, from the start (0) to the end (1) of a round.
  var PACE = {
    upStart: 1150, upEnd: 520,      // ms a critter stays up
    gapStart: 850, gapEnd: 330,     // ms between pop-ups
    maxUpStart: 1, maxUpEnd: 3,     // critters up at once
    goldChance: 0.08,
    bombStart: 0.06, bombEnd: 0.2,  // chance a pop-up is the decoy
    goldUpFactor: 0.7               // bonus critters hide sooner
  };

  function lerp(a, b, k) { return a + (b - a) * k; }

  // 0 at the start of the round, 1 at the end.
  function progress(t) {
    return Math.max(0, Math.min(1, t / ROUND_MS));
  }

  // The pace at game time t.
  function paceAt(t) {
    var k = progress(t);
    return {
      up: Math.round(lerp(PACE.upStart, PACE.upEnd, k)),
      gap: Math.round(lerp(PACE.gapStart, PACE.gapEnd, k)),
      maxUp: Math.min(PACE.maxUpEnd, Math.floor(lerp(PACE.maxUpStart, PACE.maxUpEnd + 1, k))),
      bomb: lerp(PACE.bombStart, PACE.bombEnd, k)
    };
  }

  function newGame(rand) {
    var holes = [];
    for (var i = 0; i < HOLES; i++) holes.push(null);
    return {
      rand: rand || Math.random,
      holes: holes,      // each is null or { id, kind, until }
      nextId: 1,
      nextSpawn: 400,    // first critter pops out shortly after the start
      score: 0,
      hits: 0,           // moles and bonus critters tapped
      bombs: 0,          // decoys tapped
      taps: 0,           // every tap on a hole while the round runs
      over: false
    };
  }

  function timeLeft(game, t) {
    return Math.max(0, ROUND_MS - t);
  }

  function upCount(game) {
    var n = 0;
    game.holes.forEach(function (h) { if (h) n++; });
    return n;
  }

  function pickKind(game, t) {
    var r = game.rand();
    var pace = paceAt(t);
    if (r < PACE.goldChance) return "gold";
    if (r < PACE.goldChance + pace.bomb) return "bomb";
    return "mole";
  }

  /*
    Advance the round to game time t. Returns a list of events:
      { type: "hide", hole, id, kind }  a critter went back down untapped
      { type: "show", hole, id, kind }  a critter popped out
      { type: "end" }                   time ran out
  */
  function step(game, t) {
    var events = [];
    if (game.over) return events;

    game.holes.forEach(function (h, i) {
      if (h && t >= h.until) {
        game.holes[i] = null;
        events.push({ type: "hide", hole: i, id: h.id, kind: h.kind });
      }
    });

    if (t >= ROUND_MS) {
      game.holes.forEach(function (h, i) {
        if (h) events.push({ type: "hide", hole: i, id: h.id, kind: h.kind });
        game.holes[i] = null;
      });
      game.over = true;
      events.push({ type: "end" });
      return events;
    }

    // Catch up on spawns that are due. Each one is timed from when it was due,
    // so a slow frame doesn't change the pace.
    while (t >= game.nextSpawn && game.nextSpawn < ROUND_MS) {
      var at = game.nextSpawn;
      var pace = paceAt(at);
      game.nextSpawn = at + pace.gap;
      if (upCount(game) >= pace.maxUp) continue;

      var empty = [];
      game.holes.forEach(function (h, i) { if (!h) empty.push(i); });
      if (!empty.length) continue;

      var hole = empty[Math.floor(game.rand() * empty.length)];
      var kind = pickKind(game, at);
      var up = kind === "gold" ? Math.round(pace.up * PACE.goldUpFactor) : pace.up;
      var until = Math.min(at + up, ROUND_MS);
      if (until <= t) continue; // already gone by now
      var critter = { id: game.nextId++, kind: kind, until: until };
      game.holes[hole] = critter;
      events.push({ type: "show", hole: hole, id: critter.id, kind: kind });
    }
    return events;
  }

  /*
    Tap hole i at game time t. Returns { result, points, kind }:
      result "hit"     - tapped a mole or bonus critter
      result "bomb"    - tapped the decoy
      result "miss"    - tapped an empty hole
      result "ignored" - the round is over or i isn't a hole
  */
  function tap(game, i, t) {
    if (game.over || t >= ROUND_MS || i < 0 || i >= HOLES || i !== Math.floor(i)) {
      return { result: "ignored", points: 0 };
    }
    game.taps++;
    var h = game.holes[i];
    if (!h || t >= h.until) return { result: "miss", points: 0 };

    game.holes[i] = null;
    var points = KINDS[h.kind].points;
    var before = game.score;
    game.score = Math.max(0, game.score + points);
    if (h.kind === "bomb") game.bombs++;
    else game.hits++;
    return {
      result: h.kind === "bomb" ? "bomb" : "hit",
      points: game.score - before,
      kind: h.kind,
      id: h.id
    };
  }

  // Share of taps that hit a mole or bonus critter, 0 to 100.
  function accuracy(game) {
    return game.taps ? Math.round((game.hits / game.taps) * 100) : 0;
  }

  function isBest(score, best) {
    return score > 0 && (best == null || score > best);
  }

  var api = {
    HOLES: HOLES,
    ROUND_MS: ROUND_MS,
    KINDS: KINDS,
    PACE: PACE,
    paceAt: paceAt,
    newGame: newGame,
    step: step,
    tap: tap,
    timeLeft: timeLeft,
    upCount: upCount,
    accuracy: accuracy,
    isBest: isBest
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WhackAMole = api;
})(this);
