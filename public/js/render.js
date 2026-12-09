import { COLS, ROWS } from "./game.js";

function parseColor(color) {
  if (color.startsWith("#")) {
    const value = parseInt(color.slice(1), 16);
    return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
  }
  const parts = color.match(/\d+/g).map(Number);
  return { r: parts[0], g: parts[1], b: parts[2] };
}

function rgb({ r, g, b }) {
  return `rgb(${r}, ${g}, ${b})`;
}

function mix(a, b, t) {
  const from = parseColor(a);
  const to = parseColor(b);
  return rgb({
    r: Math.round(from.r + (to.r - from.r) * t),
    g: Math.round(from.g + (to.g - from.g) * t),
    b: Math.round(from.b + (to.b - from.b) * t),
  });
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function paintPattern(ctx, radius, style, stripe, turn) {
  if (style === "solid") return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = stripe;
  if (style === "bands") {
    ctx.fillRect(-radius * 0.2, -radius, radius * 0.4, radius * 2);
  } else if (style === "spiral") {
    ctx.rotate(turn);
    ctx.fillRect(-radius * 0.16, -radius, radius * 0.32, radius * 2);
  } else if (style === "spots") {
    const spots = [
      [0.22, -0.18],
      [-0.24, 0.08],
      [0.08, 0.32],
    ];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx * radius, sy * radius, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === "belly") {
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.34, radius * 0.7, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBlob(ctx, cx, cy, radius, angle, look, isHead, dir, turn) {
  ctx.save();
  ctx.translate(cx, cy);

  const gradient = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.1, 0, 0, radius);
  gradient.addColorStop(0, mix(look.body, "#ffffff", 0.62));
  gradient.addColorStop(0.55, look.body);
  gradient.addColorStop(1, mix(look.body, "#000000", 0.28));
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.save();
  ctx.rotate(angle);
  paintPattern(ctx, radius, look.style, look.stripe, turn);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.5, radius * 0.08);
  ctx.strokeStyle = look.style === "solid" ? look.stripe : "rgba(0, 0, 0, 0.22)";
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.beginPath();
  ctx.ellipse(-radius * 0.28, -radius * 0.32, radius * 0.42, radius * 0.24, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (isHead) {
    const px = dir.x * radius * 0.16;
    const py = dir.y * radius * 0.16;
    const sideX = -dir.y * radius * 0.28;
    const sideY = dir.x * radius * 0.28;
    for (const sign of [-1, 1]) {
      const ex = sideX * sign + dir.x * radius * 0.18;
      const ey = sideY * sign + dir.y * radius * 0.18;
      ctx.fillStyle = "#f4fff6";
      ctx.beginPath();
      ctx.arc(ex, ey, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#102018";
      ctx.beginPath();
      ctx.arc(ex + px, ey + py, radius * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawFood(ctx, food, cell, time) {
  const cx = (food.x + 0.5) * cell;
  const cy = (food.y + 0.5) * cell;
  const pulse = 1 + Math.sin(time * 4 + food.x * 1.7) * 0.06;
  const radius = cell * 0.34 * pulse;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.18, radius * 0.8, radius * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  if (food.kind === "healthy") drawHealthy(ctx, food.variant, radius);
  else if (food.kind === "junk") drawJunk(ctx, food.variant, radius);
  else drawPower(ctx, food.power, radius, time);
  ctx.restore();
}

function drawHealthy(ctx, variant, radius) {
  if (variant === "leaf") {
    ctx.fillStyle = "#37d36a";
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.95, radius * 0.55, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d9ffb0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.6, radius * 0.35);
    ctx.lineTo(radius * 0.7, -radius * 0.4);
    ctx.stroke();
    return;
  }
  if (variant === "seed") {
    ctx.fillStyle = "#f0c14a";
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.55, radius * 0.85, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff1b8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.22, radius * 0.55, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = "#ff4d6d";
  ctx.beginPath();
  ctx.arc(0, radius * 0.08, radius * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7CFF6B";
  ctx.beginPath();
  ctx.ellipse(radius * 0.15, -radius * 0.75, radius * 0.28, radius * 0.16, 0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawJunk(ctx, variant, radius) {
  if (variant === "soda") {
    ctx.fillStyle = "#5ec8ff";
    ctx.beginPath();
    ctx.moveTo(-radius * 0.55, -radius * 0.35);
    ctx.lineTo(radius * 0.55, -radius * 0.35);
    ctx.lineTo(radius * 0.38, radius * 0.75);
    ctx.lineTo(-radius * 0.38, radius * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#e8f7ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(radius * 0.15, -radius * 0.35);
    ctx.lineTo(radius * 0.45, -radius * 0.95);
    ctx.stroke();
    return;
  }
  if (variant === "grease") {
    ctx.fillStyle = "#8a6a32";
    ctx.beginPath();
    ctx.arc(-radius * 0.2, radius * 0.05, radius * 0.62, 0, Math.PI * 2);
    ctx.arc(radius * 0.28, -radius * 0.05, radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 220, 140, 0.45)";
    ctx.beginPath();
    ctx.arc(-radius * 0.28, -radius * 0.12, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = "#ff7ad1";
  roundRect(ctx, -radius * 0.7, -radius * 0.42, radius * 1.4, radius * 0.84, radius * 0.2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillRect(-radius * 0.16, -radius * 0.42, radius * 0.32, radius * 0.84);
}

function drawPower(ctx, type, radius, time) {
  const colors = {
    slip: "#7ee7ff",
    sprint: "#ffe14a",
    shield: "#8eb6ff",
    gobble: "#ffb15a",
  };
  const color = colors[type] ?? "#ffffff";
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.45 + Math.sin(time * 6) * 0.15;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#102018";
  ctx.strokeStyle = "#102018";
  ctx.lineWidth = Math.max(1.5, radius * 0.14);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (type === "sprint") {
    ctx.beginPath();
    ctx.moveTo(radius * 0.05, -radius * 0.55);
    ctx.lineTo(-radius * 0.28, radius * 0.05);
    ctx.lineTo(-radius * 0.02, radius * 0.05);
    ctx.lineTo(-radius * 0.12, radius * 0.55);
    ctx.lineTo(radius * 0.32, -radius * 0.08);
    ctx.lineTo(radius * 0.02, -radius * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (type === "shield") {
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.5);
    ctx.lineTo(radius * 0.42, -radius * 0.2);
    ctx.lineTo(radius * 0.28, radius * 0.28);
    ctx.quadraticCurveTo(0, radius * 0.58, -radius * 0.28, radius * 0.28);
    ctx.lineTo(-radius * 0.42, -radius * 0.2);
    ctx.closePath();
    ctx.stroke();
  } else if (type === "gobble") {
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0.4, Math.PI * 2 - 0.4);
    ctx.lineTo(radius * 0.1, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -radius * 0.12, radius * 0.28, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, radius * 0.22, radius * 0.28, Math.PI, 0);
    ctx.stroke();
  }
}

function wrappedDelta(from, to, span) {
  let delta = to - from;
  if (delta > span / 2) delta -= span;
  if (delta < -span / 2) delta += span;
  return delta;
}

function segmentAngle(snake, index, dir) {
  if (index === 0) return Math.atan2(dir.y, dir.x);
  const ahead = snake[index - 1];
  const here = snake[index];
  return Math.atan2(
    wrappedDelta(here.y, ahead.y, ROWS),
    wrappedDelta(here.x, ahead.x, COLS),
  );
}

export function drawBoard(ctx, state, look) {
  const width = ctx.canvas.clientWidth;
  const height = ctx.canvas.clientHeight;
  if (!width || !height) return;
  const cell = width / COLS;

  ctx.clearRect(0, 0, width, height);
  const backdrop = ctx.createRadialGradient(width / 2, height * 0.45, width * 0.08, width / 2, height / 2, width * 0.72);
  backdrop.addColorStop(0, "#163c2e");
  backdrop.addColorStop(1, "#071510");
  roundRect(ctx, 0.5, 0.5, width - 1, height - 1, 18);
  ctx.fillStyle = backdrop;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(176, 255, 190, 0.28)";
  ctx.stroke();

  ctx.save();
  roundRect(ctx, 0.5, 0.5, width - 1, height - 1, 18);
  ctx.clip();
  ctx.strokeStyle = "rgba(180, 255, 190, 0.06)";
  ctx.lineWidth = 1;
  for (let i = 1; i < COLS; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, height);
    ctx.stroke();
  }
  for (let i = 1; i < ROWS; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, i * cell);
    ctx.lineTo(width, i * cell);
    ctx.stroke();
  }

  for (const food of state.foods) drawFood(ctx, food, cell, state.elapsed || 0);

  if (state.snake.length) {
    const body = state.shock > 0 ? mix(look.body, "#ff6d8a", 0.28 + Math.sin(state.elapsed * 14) * 0.12) : look.body;
    const painted = { ...look, body };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = mix(painted.body, "#000000", 0.08);
    ctx.lineWidth = cell * 0.78;
    ctx.beginPath();
    state.snake.forEach((segment, index) => {
      const x = (segment.x + 0.5) * cell;
      const y = (segment.y + 0.5) * cell;
      const prev = state.snake[index - 1];
      const connected = prev && Math.abs(prev.x - segment.x) + Math.abs(prev.y - segment.y) === 1;
      if (index === 0 || !connected) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    for (let index = state.snake.length - 1; index >= 0; index -= 1) {
      const segment = state.snake[index];
      const radius = cell * (index === 0 ? 0.46 : 0.4);
      drawBlob(
        ctx,
        (segment.x + 0.5) * cell,
        (segment.y + 0.5) * cell,
        radius,
        segmentAngle(state.snake, index, state.dir),
        painted,
        index === 0,
        state.dir,
        index * 0.7,
      );
    }
  }

  if (state.shock > 0) {
    const alpha = 0.35 + Math.sin(state.elapsed * 10) * 0.2;
    ctx.strokeStyle = `rgba(255, 90, 120, ${alpha})`;
    ctx.lineWidth = 4;
    roundRect(ctx, 3, 3, width - 6, height - 6, 16);
    ctx.stroke();
  }

  if (state.status === "over" && (state.cause === "tooMuch" || state.cause === "tooFast")) {
    ctx.fillStyle = "rgba(255, 50, 80, 0.16)";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

export function drawPreview(ctx, look, time) {
  const width = ctx.canvas.clientWidth;
  const height = ctx.canvas.clientHeight;
  if (!width || !height) return;

  ctx.clearRect(0, 0, width, height);
  const backdrop = ctx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, width * 0.6);
  backdrop.addColorStop(0, "#184233");
  backdrop.addColorStop(1, "#0b1f18");
  roundRect(ctx, 0.5, 0.5, width - 1, height - 1, 16);
  ctx.fillStyle = backdrop;
  ctx.fill();
  ctx.strokeStyle = "rgba(176, 255, 190, 0.28)";
  ctx.stroke();

  const points = [];
  for (let i = 0; i < 6; i += 1) {
    const t = i / 5;
    points.push({
      x: width * (0.16 + t * 0.68),
      y: height * 0.52 + Math.sin(time * 2 + i * 0.65) * height * 0.12,
    });
  }

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = mix(look.body, "#000000", 0.08);
  ctx.lineWidth = height * 0.42;
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();

  points.forEach((point, index) => {
    const next = points[Math.min(points.length - 1, index + 1)];
    const prev = points[Math.max(0, index - 1)];
    const target = index === points.length - 1 ? point : next;
    const source = index === points.length - 1 ? prev : point;
    const angle = Math.atan2(target.y - source.y, target.x - source.x);
    const isHead = index === points.length - 1;
    drawBlob(ctx, point.x, point.y, height * (isHead ? 0.28 : 0.24), angle, look, isHead, { x: 1, y: 0 }, index * 0.75);
  });
}
