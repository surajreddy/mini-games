// Snake rules with no DOM, so they can be tested on their own.
// Works as a browser script (window.SnakeLogic) and as a Node module.
(function (root) {
  "use strict";

  var DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  var OPPOSITE = { up: "down", down: "up", left: "right", right: "left" };

  var START_MS = 480; // time per step at the start (about 2 moves a second)
  var MIN_MS = 240;   // fastest the game gets (about 4 moves a second)
  var SPEED_UP = 4;   // ms taken off per food eaten (top speed after 60 bites)
  var MAX_QUEUE = 2;  // turns remembered between steps, so quick swipes aren't lost

  function createGame(cols, rows, rng) {
    rng = rng || Math.random;
    var midY = Math.floor(rows / 2);
    var headX = Math.floor(cols / 2);
    var state = {
      cols: cols,
      rows: rows,
      rng: rng,
      // Head first. Starts three long, heading right.
      snake: [
        { x: headX, y: midY },
        { x: headX - 1, y: midY },
        { x: headX - 2, y: midY }
      ],
      dir: "right",
      queue: [],
      food: null,
      score: 0,
      over: false,
      won: false
    };
    state.food = placeFood(state);
    return state;
  }

  // Queue a turn. Ignores turns that reverse into the snake or repeat the last one.
  function queueTurn(state, dir) {
    if (!DIRS[dir] || state.over) return false;
    var last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
    if (dir === last || dir === OPPOSITE[last]) return false;
    if (state.queue.length >= MAX_QUEUE) return false;
    state.queue.push(dir);
    return true;
  }

  function occupied(snake, x, y) {
    for (var i = 0; i < snake.length; i++) {
      if (snake[i].x === x && snake[i].y === y) return true;
    }
    return false;
  }

  // Pick a random empty cell, or null when the board is full.
  function placeFood(state) {
    var free = [];
    for (var y = 0; y < state.rows; y++) {
      for (var x = 0; x < state.cols; x++) {
        if (!occupied(state.snake, x, y)) free.push({ x: x, y: y });
      }
    }
    if (!free.length) return null;
    return free[Math.floor(state.rng() * free.length) % free.length];
  }

  // Advance one step. Returns "move", "eat", "dead", "won" or "idle" (already over).
  function step(state) {
    if (state.over) return "idle";
    if (state.queue.length) state.dir = state.queue.shift();

    var d = DIRS[state.dir];
    var head = state.snake[0];
    var next = { x: head.x + d.x, y: head.y + d.y };
    var eating = !!state.food && next.x === state.food.x && next.y === state.food.y;

    if (next.x < 0 || next.y < 0 || next.x >= state.cols || next.y >= state.rows) {
      state.over = true;
      return "dead";
    }
    // The tail moves out of the way this step unless the snake is growing.
    var body = eating ? state.snake : state.snake.slice(0, -1);
    if (occupied(body, next.x, next.y)) {
      state.over = true;
      return "dead";
    }

    state.snake.unshift(next);
    if (!eating) {
      state.snake.pop();
      return "move";
    }

    state.score += 1;
    state.food = placeFood(state);
    if (!state.food) {
      state.over = true;
      state.won = true;
      return "won";
    }
    return "eat";
  }

  function stepMs(score) {
    return Math.max(MIN_MS, START_MS - score * SPEED_UP);
  }

  var api = {
    DIRS: DIRS,
    createGame: createGame,
    queueTurn: queueTurn,
    step: step,
    stepMs: stepMs,
    placeFood: placeFood
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SnakeLogic = api;
})(this);
