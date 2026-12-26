/*
  Memory match rules. No DOM here, so it can be tested with Node:
  `node memory-match/test.js`.

  A game holds a deck of cards laid out row by row. Each card has a `face`
  (which picture it shows) and a `state`: "down", "up" (flipped this turn)
  or "matched". Tap two cards: if their faces match they stay up, otherwise
  they turn back down on the next tap or after a short pause.
*/
(function (root) {
  "use strict";

  var FACES = [
    "🐶", "🐱", "🦊", "🐼", "🐸", "🐵", "🦁", "🐯", "🐨", "🐷",
    "🐙", "🦄", "🐢", "🐝", "🦋", "🐳", "🦉", "🐧", "🍉", "🌵"
  ];

  var SIZES = {
    "4x4": { cols: 4, rows: 4 },
    "4x5": { cols: 4, rows: 5 }
  };

  function shuffle(list, rand) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  // A new game for a size key such as "4x4".
  function newGame(sizeKey, rand) {
    rand = rand || Math.random;
    var size = SIZES[sizeKey];
    if (!size) throw new Error("Unknown size: " + sizeKey);
    var pairs = (size.cols * size.rows) / 2;
    var faces = shuffle(FACES, rand).slice(0, pairs);
    var deck = shuffle(faces.concat(faces), rand).map(function (face) {
      return { face: face, state: "down" };
    });
    return {
      size: sizeKey,
      cols: size.cols,
      rows: size.rows,
      cards: deck,
      open: [],       // indexes of cards flipped up this turn (0, 1 or 2)
      moves: 0,       // one move = one pair of cards turned over
      matches: 0,
      pairs: pairs
    };
  }

  // A mismatched pair is still showing and needs to turn back down.
  function needsHide(game) {
    return game.open.length === 2;
  }

  // Turn a mismatched pair back down.
  function hideMismatch(game) {
    if (!needsHide(game)) return false;
    game.open.forEach(function (i) { game.cards[i].state = "down"; });
    game.open = [];
    return true;
  }

  function isWon(game) {
    return game.matches === game.pairs;
  }

  /*
    Tap card `i`. Returns what happened:
      "ignored"  - the tap did nothing (card already up, game won, bad index)
      "flipped"  - first card of a turn is now up
      "match"    - second card matched the first; both stay up
      "mismatch" - second card didn't match; both stay up until hidden
    Tapping while a mismatch is showing hides it first, then flips the new card.
  */
  function flip(game, i) {
    if (isWon(game)) return "ignored";
    var card = game.cards[i];
    if (!card) return "ignored";
    if (needsHide(game)) {
      if (game.open.indexOf(i) !== -1) return "ignored";
      hideMismatch(game);
    }
    if (card.state !== "down") return "ignored";

    card.state = "up";
    game.open.push(i);
    if (game.open.length === 1) return "flipped";

    game.moves++;
    var a = game.cards[game.open[0]];
    var b = game.cards[game.open[1]];
    if (a.face === b.face) {
      a.state = "matched";
      b.state = "matched";
      game.open = [];
      game.matches++;
      return "match";
    }
    return "mismatch";
  }

  // Is `score` ({ moves, seconds }) better than `best` (or null)? Fewer moves wins, then faster time.
  function isBetter(score, best) {
    if (!best) return true;
    if (score.moves !== best.moves) return score.moves < best.moves;
    return score.seconds < best.seconds;
  }

  function formatTime(seconds) {
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  var api = {
    FACES: FACES,
    SIZES: SIZES,
    shuffle: shuffle,
    newGame: newGame,
    flip: flip,
    needsHide: needsHide,
    hideMismatch: hideMismatch,
    isWon: isWon,
    isBetter: isBetter,
    formatTime: formatTime
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MemoryMatch = api;
})(this);
