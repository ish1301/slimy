import { CAUSES, COLS, ROWS, createGame } from "./game.js?v=10";
import { attachInput } from "./input.js";
import { drawBoard, drawPreview } from "./render.js?v=10";
import { createSound } from "./sound.js";

const LOOK_KEY = "slimy-look-v2";
const BEST_KEY = "slimy-best";

const PRESETS = {
  corn: { body: "#d9783f", stripe: "#6e2e1c", style: "saddles" },
  garter: { body: "#6d7a3e", stripe: "#f3e7a1", style: "stripes" },
  python: { body: "#c2a36a", stripe: "#3d2918", style: "blotches" },
  king: { body: "#2a241f", stripe: "#f4efe4", style: "saddles" },
};

const STYLES = ["saddles", "stripes", "blotches", "speckles", "scales"];
const STYLE_ALIASES = {
  bands: "saddles",
  spiral: "stripes",
  spots: "blotches",
  belly: "speckles",
  solid: "scales",
};
const POWER_NAMES = {
  slip: "Slip",
  sprint: "Sprint",
  shield: "Shield",
  gobble: "Gobble",
  venom: "Venom",
  lure: "Lure",
  coil: "Coil",
  molt: "Molt",
};

const HABITAT_NOTES = {
  corn: "Corn hunts field mice and frogs. Rabbits and bugs run.",
  garter: "Garter hunts a wetter board, with more frogs, birds, and bugs.",
  python: "Python hunts larger prey. Junk stays put longer.",
  king: "King finds fewer animals. Junk vanishes quickly.",
};

const game = createGame();
const sound = createSound();
let look = loadLook();
let record = loadRecord();
let best = record.score;
let bestName = record.name;
let screen = "start";
let overlayMode = null;
let recorded = false;

const els = {
  tag: document.querySelector("#tag"),
  best: document.querySelector("#best"),
  bestName: document.querySelector("#best-name"),
  habitatNote: document.querySelector("#habitat-note"),
  streak: document.querySelector("#streak"),
  preview: document.querySelector("#preview"),
  rules: document.querySelector("#rules"),
  play: document.querySelector("#play"),
  playArea: document.querySelector("#play-area"),
  score: document.querySelector("#score"),
  length: document.querySelector("#length"),
  shock: document.querySelector("#shock"),
  power: document.querySelector("#power"),
  boardWrap: document.querySelector("#board-wrap"),
  board: document.querySelector("#board"),
  overlay: document.querySelector("#overlay"),
  overlayTitle: document.querySelector("#overlay-title"),
  overlayText: document.querySelector("#overlay-text"),
  resume: document.querySelector("#resume"),
  again: document.querySelector("#again"),
  menu: document.querySelector("#menu"),
  customize: document.querySelector("#customize"),
  pad: document.querySelector("#pad"),
  body: document.querySelector("#body-color"),
  stripe: document.querySelector("#stripe-color"),
  styleButtons: [...document.querySelectorAll("[data-style]")],
  presetButtons: [...document.querySelectorAll("[data-preset]")],
};

let boardCtx = null;
let previewCtx = null;

function loadLook() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOOK_KEY) || "null");
    if (!saved) return { ...PRESETS.corn };
    const body = typeof saved.body === "string" && /^#[0-9a-fA-F]{6}$/.test(saved.body) ? saved.body.toLowerCase() : PRESETS.corn.body;
    const stripe = typeof saved.stripe === "string" && /^#[0-9a-fA-F]{6}$/.test(saved.stripe) ? saved.stripe.toLowerCase() : PRESETS.corn.stripe;
    const style = STYLE_ALIASES[saved.style] || (STYLES.includes(saved.style) ? saved.style : PRESETS.corn.style);
    return { body, stripe, style };
  } catch {
    return { ...PRESETS.corn };
  }
}

function cleanName(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return { score: 0, name: "" };
    if (raw.startsWith("{")) {
      const data = JSON.parse(raw);
      const score = Number(data.score);
      return {
        score: Number.isFinite(score) && score > 0 ? Math.floor(score) : 0,
        name: cleanName(data.name),
      };
    }
    const value = Number(raw);
    return { score: Number.isFinite(value) && value > 0 ? Math.floor(value) : 0, name: "" };
  } catch {
    return { score: 0, name: "" };
  }
}

function saveLook() {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify(look));
  } catch {
    // Storage can be blocked. The current look still applies this visit.
  }
}

function saveRecord() {
  els.best.textContent = String(best);
  els.bestName.value = bestName;
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify({ score: best, name: bestName }));
  } catch {
    // Ignore storage failures and keep the score on screen.
  }
}

function currentHabitat() {
  for (const [id, preset] of Object.entries(PRESETS)) {
    if (preset.body === look.body && preset.stripe === look.stripe && preset.style === look.style) return id;
  }
  return "corn";
}

function showHabitat() {
  const id = currentHabitat();
  const custom = !(PRESETS[id].body === look.body && PRESETS[id].stripe === look.stripe && PRESETS[id].style === look.style);
  els.habitatNote.textContent = custom ? "Custom colors hunt like Corn." : HABITAT_NOTES[id];
}

function applyLookToForm() {
  els.body.value = look.body;
  els.stripe.value = look.stripe;
  for (const button of els.styleButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.style === look.style));
  }
  for (const button of els.presetButtons) {
    const preset = PRESETS[button.dataset.preset];
    if (!preset) continue;
    const active = preset.body === look.body && preset.stripe === look.stripe && preset.style === look.style;
    button.classList.toggle("active", active);
  }
}

function setLook(next) {
  look = {
    body: (next.body ?? look.body).toLowerCase(),
    stripe: (next.stripe ?? look.stripe).toLowerCase(),
    style: STYLES.includes(next.style) ? next.style : look.style,
  };
  saveLook();
  applyLookToForm();
  showHabitat();
}

function fitCanvas(canvas) {
  const width = Math.floor(canvas.clientWidth);
  const height = Math.floor(canvas.clientHeight);
  if (!width || !height) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const pixelWidth = Math.floor(width * dpr);
  const pixelHeight = Math.floor(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function showStart() {
  screen = "start";
  overlayMode = null;
  els.tag.hidden = false;
  els.preview.hidden = false;
  els.rules.hidden = false;
  els.play.hidden = false;
  els.playArea.hidden = true;
  els.customize.hidden = false;
  els.pad.hidden = true;
  els.overlay.hidden = true;
}

function showPlaying() {
  screen = "play";
  overlayMode = null;
  els.tag.hidden = true;
  els.preview.hidden = true;
  els.rules.hidden = true;
  els.play.hidden = true;
  els.playArea.hidden = false;
  els.customize.hidden = true;
  els.pad.hidden = false;
  els.overlay.hidden = true;
  boardCtx = fitCanvas(els.board);
}

function showOverlay(mode, isNewBest) {
  screen = "play";
  overlayMode = mode;
  els.playArea.hidden = false;
  els.play.hidden = true;
  els.preview.hidden = false;
  els.rules.hidden = true;
  els.tag.hidden = true;
  els.overlay.hidden = false;
  els.pad.hidden = false;
  els.customize.hidden = false;
  els.resume.hidden = mode !== "pause";
  els.again.hidden = mode !== "over";
  if (mode === "pause") {
    els.overlayTitle.textContent = "Paused";
    els.overlayText.textContent = "Shock and powers stay frozen.";
    return;
  }
  els.overlayTitle.textContent = CAUSES[game.state.cause] ?? "Game over";
  els.overlayText.textContent = isNewBest
    ? `Score ${game.state.score}. New best.`
    : `Score ${game.state.score}. Best ${best}.`;
}

function syncStatus() {
  if (screen === "start") return;
  const status = game.state.status;
  if (status === "playing" && overlayMode !== null) showPlaying();
  if (status === "paused" && overlayMode !== "pause") showOverlay("pause");
  if (status === "over" && overlayMode !== "over") {
    let isNewBest = false;
    if (!recorded) {
      recorded = true;
      isNewBest = game.state.score > best;
      if (isNewBest) {
        best = game.state.score;
        saveRecord();
        els.bestName.focus();
      }
    }
    showOverlay("over", isNewBest);
  }
}

function powerLabel(power) {
  const name = POWER_NAMES[power.type] ?? "Power";
  if (power.time == null) return name;
  return `${name} ${Math.ceil(power.time)}s`;
}

function updateHud() {
  const { state } = game;
  els.score.textContent = `Score ${state.score}`;
  if (state.streak > 0) {
    els.streak.hidden = false;
    els.streak.textContent = `Streak ${state.streak}`;
  } else {
    els.streak.hidden = true;
  }
  els.length.textContent = `Length ${state.snake.length}`;
  if (state.shock > 0) {
    els.shock.hidden = false;
    els.shock.textContent = `Shock ${state.shock.toFixed(1)}s`;
  } else {
    els.shock.hidden = true;
  }
  if (state.power) {
    els.power.hidden = false;
    els.power.textContent = powerLabel(state.power);
    els.power.dataset.type = state.power.type;
  } else {
    els.power.hidden = true;
  }
}

function beginRun() {
  recorded = false;
  sound.unlock();
  game.start(currentHabitat());
  showPlaying();
  updateHud();
}

saveRecord();
applyLookToForm();
showHabitat();
els.bestName.addEventListener("input", () => {
  bestName = cleanName(els.bestName.value);
  els.bestName.value = bestName;
  saveRecord();
});

els.play.addEventListener("click", beginRun);
els.again.addEventListener("click", beginRun);
els.resume.addEventListener("click", () => game.resume());
els.menu.addEventListener("click", () => {
  game.stop();
  showStart();
});

els.body.addEventListener("input", () => setLook({ body: els.body.value }));
els.stripe.addEventListener("input", () => setLook({ stripe: els.stripe.value }));
for (const button of els.styleButtons) {
  button.addEventListener("click", () => setLook({ style: button.dataset.style }));
}
for (const button of els.presetButtons) {
  button.addEventListener("click", () => setLook({ ...PRESETS[button.dataset.preset] }));
}

attachInput(els.board, {
  getStatus: () => (screen === "start" ? "ready" : game.state.status),
  setDirection: (dir) => game.setDirection(dir),
  togglePause: () => game.togglePause(),
});

const app = document.querySelector("#app");
const observer = new ResizeObserver(() => {
  previewCtx = fitCanvas(els.preview);
  if (!els.playArea.hidden) boardCtx = fitCanvas(els.board);
});
observer.observe(app);
previewCtx = fitCanvas(els.preview);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!document.hidden) game.update(dt);
  for (const name of game.state.sfx) sound.play(name);
  game.state.sfx.length = 0;
  if (game.state.status === "playing") sound.pulse(game.state.shock, now / 1000);
  syncStatus();
  if (!els.preview.hidden) {
    previewCtx = previewCtx || fitCanvas(els.preview);
    if (previewCtx) drawPreview(previewCtx, look, now / 1000);
  }
  if (!els.playArea.hidden) {
    boardCtx = boardCtx || fitCanvas(els.board);
    if (boardCtx) drawBoard(boardCtx, game.state, look);
    updateHud();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.slimy = { game, COLS, ROWS, get look() { return look; } };
