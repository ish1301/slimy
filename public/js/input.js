const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  a: { x: -1, y: 0 },
  s: { x: 0, y: 1 },
  d: { x: 1, y: 0 },
};

export function attachInput(board, { getStatus, setDirection, togglePause }) {
  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "p" || key === "Escape") {
      const status = getStatus();
      if (status === "playing" || status === "paused") {
        event.preventDefault();
        togglePause();
      }
      return;
    }
    const dir = KEY_DIRS[key];
    if (!dir) return;
    const status = getStatus();
    if (status !== "playing" && status !== "paused") return;
    event.preventDefault();
    setDirection(dir);
  });

  let startX = 0;
  let startY = 0;
  let tracking = false;

  board.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    tracking = true;
    startX = event.clientX;
    startY = event.clientY;
    board.setPointerCapture(event.pointerId);
  });

  board.addEventListener("pointerup", (event) => {
    if (!tracking) return;
    tracking = false;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.hypot(dx, dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) setDirection({ x: dx > 0 ? 1 : -1, y: 0 });
    else setDirection({ x: 0, y: dy > 0 ? 1 : -1 });
  });

  board.addEventListener("pointercancel", () => {
    tracking = false;
  });

  for (const button of document.querySelectorAll("[data-dir]")) {
    button.addEventListener(
      "pointerdown",
      (event) => {
        event.preventDefault();
        const [x, y] = button.dataset.dir.split(",").map(Number);
        setDirection({ x, y });
      },
      { passive: false },
    );
  }
}
