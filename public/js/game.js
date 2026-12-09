export const COLS = 20;
export const ROWS = 20;

export const CAUSES = {
  self: "You bit yourself",
  tooMuch: "Shrunk too much",
  tooFast: "Shrunk too fast",
};

const HEALTHY = ["mouse", "bird", "frog"];
const JUNK = ["drink", "icecream", "donut"];
const POWERS = ["slip", "sprint", "shield", "gobble", "venom", "lure", "coil", "molt"];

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
    junkHolds: [],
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

  function pickCell(kind, avoid) {
    const empties = emptyCells();
    if (!empties.length) return null;
    let pool = empties;
    if (kind === "junk") {
      const strict = empties.filter((cell) => junkOk(cell, false));
      const loose = empties.filter((cell) => junkOk(cell, true));
      pool = strict.length ? strict : loose.length ? loose : empties;
      if (avoid) {
        const far = pool.filter((cell) => manhattan(cell, avoid) >= 8);
        if (far.length) pool = far;
      }
    }
    const head = state.snake[0];
    const away = pool.filter((cell) => manhattan(cell, head) > 2);
    return pick(away.length ? away : pool);
  }

  function spawn(kind, avoid) {
    const cell = pickCell(kind, avoid);
    if (!cell) return false;
    if (kind === "healthy") {
      state.foods.push({ ...cell, kind, variant: pick(HEALTHY) });
    } else if (kind === "junk") {
      const ttl = 5 + Math.random() * 3;
      state.foods.push({ ...cell, kind, variant: pick(JUNK), ttl, life: ttl });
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
    while (count("junk") + state.junkHolds.length < 2 && guard < 8) {
      guard += 1;
      if (!spawn("junk")) break;
    }
  }

  function ageJunk(delta) {
    const expired = [];
    for (const food of state.foods) {
      if (food.kind !== "junk") continue;
      food.ttl -= delta;
      if (food.ttl <= 0) expired.push(food);
    }
    if (expired.length) {
      const gone = new Set(expired);
      state.foods = state.foods.filter((food) => !gone.has(food));
      for (const food of expired) {
        state.junkHolds.push({
          wait: 0.85 + Math.random() * 0.95,
          avoid: { x: food.x, y: food.y },
        });
      }
    }
    const waiting = [];
    for (const hold of state.junkHolds) {
      hold.wait -= delta;
      if (hold.wait > 0 || !spawn("junk", hold.avoid)) waiting.push(hold.wait > 0 ? hold : { ...hold, wait: 0.35 });
    }
    state.junkHolds = waiting;
  }

  function maybeSpawnPower() {
    if (state.foods.some((food) => food.kind === "power")) return;
    if (Math.random() < 0.18) spawn("power");
  }

  function wrappedStep(from, to, span) {
    let delta = to - from;
    if (delta > span / 2) delta -= span;
    if (delta < -span / 2) delta += span;
    return delta;
  }

  function reverseSnake() {
    if (state.snake.length < 2) return;
    const tail = state.snake[state.snake.length - 1];
    const before = state.snake[state.snake.length - 2];
    const dx = wrappedStep(before.x, tail.x, COLS);
    const dy = wrappedStep(before.y, tail.y, ROWS);
    state.snake.reverse();
    if (Math.abs(dx) + Math.abs(dy) === 1) state.dir = { x: dx, y: dy };
    state.queued = null;
  }

  function lureFoods() {
    if (state.power?.type !== "lure") return;
    const head = state.snake[0];
    const occupied = new Set();
    for (const segment of state.snake) occupied.add(`${segment.x},${segment.y}`);
    for (const food of state.foods) {
      if (food.kind !== "healthy") occupied.add(`${food.x},${food.y}`);
    }
    for (const food of state.foods) {
      if (food.kind !== "healthy") continue;
      const dx = wrappedStep(food.x, head.x, COLS);
      const dy = wrappedStep(food.y, head.y, ROWS);
      const steps = [];
      if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) {
        steps.push({ x: Math.sign(dx), y: 0 });
        if (dy !== 0) steps.push({ x: 0, y: Math.sign(dy) });
      } else if (dy !== 0) {
        steps.push({ x: 0, y: Math.sign(dy) });
        if (dx !== 0) steps.push({ x: Math.sign(dx), y: 0 });
      }
      for (const move of steps) {
        const nx = (food.x + move.x + COLS) % COLS;
        const ny = (food.y + move.y + ROWS) % ROWS;
        const key = `${nx},${ny}`;
        if (occupied.has(key)) continue;
        occupied.delete(`${food.x},${food.y}`);
        food.x = nx;
        food.y = ny;
        occupied.add(key);
        break;
      }
    }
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
    if (type === "coil") {
      reverseSnake();
      state.power = { type, time: 1.2 };
      return;
    }
    if (type === "molt") {
      state.shock = 0;
      state.growQueue += 1;
      state.score += 10;
      state.power = { type, time: 1.2 };
      return;
    }
    if (type === "shield" || type === "gobble" || type === "venom") {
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
    if (state.power?.type === "venom") {
      state.power = null;
      state.shock = 0;
      state.growQueue += 1;
      state.score += 15;
      return;
    }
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

    lureFoods();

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
    ageJunk(delta);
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
    state.junkHolds = [];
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
