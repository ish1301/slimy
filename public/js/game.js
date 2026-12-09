export const COLS = 20;
export const ROWS = 20;

export const CAUSES = {
  self: "You bit yourself",
  tooMuch: "Shrunk too much",
  tooFast: "Shrunk too fast",
};

const HEALTHY = ["berry", "leaf", "seed"];
const JUNK = ["candy", "soda", "grease"];
const POWERS = ["slip", "sprint", "shield", "gobble"];

const SHOCK_SECONDS = 5;
const POWER_SECONDS = 4.5;
const MIN_LENGTH = 3;

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function createGame() {
  const state = {
    status: "ready",
    snake: [],
    dir: { x: 1, y: 0 },
    queued: null,
    foods: [],
    score: 0,
    growQueue: 0,
    shock: 0,
    power: null,
    cause: null,
    tickAcc: 0,
    elapsed: 0,
  };

  function count(kind) {
    return state.foods.filter((food) => food.kind === kind).length;
  }

  function emptyCells() {
    const taken = new Set();
    for (const segment of state.snake) taken.add(`${segment.x},${segment.y}`);
    for (const food of state.foods) taken.add(`${food.x},${food.y}`);
    const cells = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!taken.has(`${x},${y}`)) cells.push({ x, y });
      }
    }
    return cells;
  }

  function junkOk(cell, relax) {
    if (manhattan(cell, state.snake[0]) < 3) return false;
    const junks = state.foods.filter((food) => food.kind === "junk");
    return junks.every((junk) => {
      const distance = manhattan(cell, junk);
      if (distance < 6) return false;
      if (!relax && distance > 12) return false;
      return true;
    });
  }

  function pickCell(kind) {
    const empties = emptyCells();
    if (!empties.length) return null;
    if (kind === "junk") {
      const strict = empties.filter((cell) => junkOk(cell, false));
      if (strict.length) return pick(strict);
      const loose = empties.filter((cell) => junkOk(cell, true));
      if (loose.length) return pick(loose);
    }
    const head = state.snake[0];
    const away = empties.filter((cell) => manhattan(cell, head) > 2);
    return pick(away.length ? away : empties);
  }

  function spawn(kind) {
    const cell = pickCell(kind);
    if (!cell) return false;
    if (kind === "healthy") {
      state.foods.push({ ...cell, kind, variant: pick(HEALTHY) });
    } else if (kind === "junk") {
      state.foods.push({ ...cell, kind, variant: pick(JUNK) });
    } else {
      state.foods.push({ ...cell, kind: "power", power: pick(POWERS) });
    }
    return true;
  }

  function refill() {
    let guard = 0;
    while (count("healthy") < 2 && guard < 8) {
      guard += 1;
      if (!spawn("healthy")) break;
    }
    guard = 0;
    while (count("junk") < 2 && guard < 8) {
      guard += 1;
      if (!spawn("junk")) break;
    }
  }

  function maybeSpawnPower() {
    if (state.foods.some((food) => food.kind === "power")) return;
    if (Math.random() < 0.12) spawn("power");
  }

  function tickInterval() {
    const base = Math.max(72, 200 - (state.snake.length - 4) * 10);
    if (state.power?.type === "sprint") return Math.max(48, base * 0.55);
    return base;
  }

  function die(cause) {
    state.status = "over";
    state.cause = cause;
    state.queued = null;
  }

  function armPower(type) {
    if (type === "shield" || type === "gobble") {
      state.power = { type, time: null };
      return;
    }
    state.power = { type, time: POWER_SECONDS };
  }

  function hitsBody(next, tailVacates) {
    return state.snake.some((segment, index) => {
      if (segment.x !== next.x || segment.y !== next.y) return false;
      if (tailVacates && index === state.snake.length - 1) return false;
      return true;
    });
  }

  function resolveJunk() {
    const shielded = state.power?.type === "shield";
    if (shielded) {
      state.power = null;
      state.score += 10;
      return;
    }
    // An earlier junk bite still counts until its timer ends, even on a long snake.
    if (state.shock > 0) {
      state.score = Math.max(0, state.score - 5);
      if (state.snake.length > 2) state.snake.pop();
      die("tooFast");
      return;
    }
    if (state.snake.length - 1 < MIN_LENGTH) {
      state.score = Math.max(0, state.score - 5);
      if (state.snake.length > 2) state.snake.pop();
      die("tooMuch");
      return;
    }
    state.snake.pop();
    state.score = Math.max(0, state.score - 5);
    state.shock = SHOCK_SECONDS;
  }

  function step() {
    const nextDir = state.queued ?? state.dir;
    if (!(nextDir.x + state.dir.x === 0 && nextDir.y + state.dir.y === 0)) {
      state.dir = nextDir;
    }
    state.queued = null;

    const head = state.snake[0];
    const next = {
      x: (head.x + state.dir.x + COLS) % COLS,
      y: (head.y + state.dir.y + ROWS) % ROWS,
    };

    const food = state.foods.find((item) => item.x === next.x && item.y === next.y) ?? null;
    const willGrow = state.growQueue > 0 || food?.kind === "healthy";
    const slip = state.power?.type === "slip";
    if (!slip && hitsBody(next, !willGrow)) {
      die("self");
      return;
    }

    state.snake.unshift(next);

    if (food?.kind === "healthy") {
      const mult = state.power?.type === "sprint" ? 2 : 1;
      const gobble = state.power?.type === "gobble";
      if (gobble) state.power = null;
      state.growQueue += gobble ? 3 : 1;
      state.score += 10 * mult;
    }

    if (state.growQueue > 0) state.growQueue -= 1;
    else state.snake.pop();

    if (food?.kind === "junk") resolveJunk();
    if (food?.kind === "power" && state.status === "playing") armPower(food.power);

    if (food) {
      state.foods = state.foods.filter((item) => item !== food);
    }
    if (state.status !== "playing") return;
    if (!food) return;

    refill();
    if (food.kind !== "power") maybeSpawnPower();
  }

  function update(dt) {
    if (state.status !== "playing") return;
    const delta = Math.min(0.05, Math.max(0, dt));
    state.elapsed += delta;
    if (state.shock > 0) state.shock = Math.max(0, state.shock - delta);
    if (state.power?.time != null) {
      state.power.time -= delta;
      if (state.power.time <= 0) state.power = null;
    }
    state.tickAcc += delta * 1000;
    if (state.tickAcc >= tickInterval()) {
      state.tickAcc = 0;
      step();
    }
  }

  function setDirection(dir) {
    if (state.status !== "playing" && state.status !== "paused") return;
    if (!dir || Math.abs(dir.x) + Math.abs(dir.y) !== 1) return;
    const basis = state.queued ?? state.dir;
    if (basis.x + dir.x === 0 && basis.y + dir.y === 0) return;
    if (state.queued && state.queued.x === dir.x && state.queued.y === dir.y) return;
    if (!state.queued && state.dir.x === dir.x && state.dir.y === dir.y) return;
    state.queued = { x: dir.x, y: dir.y };
  }

  function start() {
    state.status = "playing";
    state.snake = [
      { x: 6, y: 10 },
      { x: 5, y: 10 },
      { x: 4, y: 10 },
      { x: 3, y: 10 },
    ];
    state.dir = { x: 1, y: 0 };
    state.queued = null;
    state.foods = [];
    state.score = 0;
    state.growQueue = 0;
    state.shock = 0;
    state.power = null;
    state.cause = null;
    state.tickAcc = 0;
    state.elapsed = 0;
    refill();
  }

  function stop() {
    state.status = "ready";
    state.queued = null;
  }

  function togglePause() {
    if (state.status === "playing") state.status = "paused";
    else if (state.status === "paused") state.status = "playing";
  }

  function resume() {
    if (state.status === "paused") state.status = "playing";
  }

  return { state, start, stop, togglePause, resume, setDirection, update };
}
