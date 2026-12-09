import { COLS, ROWS } from "./game.js?v=10";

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

function paintPattern(ctx, radius, style, stripe, index) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = stripe;
  if (style === "saddles" && index % 2 === 0) {
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.08, radius * 0.62, radius * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix(stripe, "#000000", 0.28);
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.16, radius * 0.28, radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === "stripes") {
    ctx.fillRect(-radius, -radius * 0.18, radius * 2, radius * 0.36);
    ctx.globalAlpha = 0.8;
    ctx.fillRect(-radius, -radius * 0.58, radius * 2, radius * 0.1);
    ctx.fillRect(-radius, radius * 0.46, radius * 2, radius * 0.1);
    ctx.globalAlpha = 1;
  } else if (style === "blotches") {
    const flip = index % 2 === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.ellipse(-radius * 0.08, -radius * 0.12 * flip, radius * 0.48, radius * 0.36, flip * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(radius * 0.28, radius * 0.22 * flip, radius * 0.26, radius * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === "speckles") {
    for (let i = 0; i < 8; i += 1) {
      const angle = index * 1.4 + i * 2.2;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius * 0.48, Math.sin(angle * 1.35) * radius * 0.42, radius * (0.08 + (i % 3) * 0.03), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawScales(ctx, radius, body) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = mix(body, "#1a120c", 0.35);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(0.7, radius * 0.055);
  const step = radius * 0.42;
  for (let row = -3; row <= 3; row += 1) {
    const y = row * step * 0.62;
    const offset = row % 2 === 0 ? 0 : step * 0.5;
    for (let col = -3; col <= 3; col += 1) {
      ctx.beginPath();
      ctx.arc(col * step + offset, y, step * 0.48, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBlob(ctx, cx, cy, radius, angle, look, isHead, dir, index) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(isHead ? 1.2 : 1.06, isHead ? 0.82 : 0.9);

  const gradient = ctx.createRadialGradient(-radius * 0.15, -radius * 0.28, radius * 0.15, 0, radius * 0.05, radius);
  gradient.addColorStop(0, mix(look.body, "#f3e2c4", 0.2));
  gradient.addColorStop(0.62, look.body);
  gradient.addColorStop(1, mix(look.body, "#1a120c", 0.38));
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();

  paintPattern(ctx, radius, look.style, look.stripe, index);
  drawScales(ctx, radius, look.body);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1, radius * 0.05);
  ctx.strokeStyle = "rgba(28, 18, 10, 0.35)";
  ctx.stroke();
  ctx.restore();

  if (isHead) {
    const sideX = -dir.y;
    const sideY = dir.x;
    for (const sign of [-1, 1]) {
      const ex = sideX * sign * radius * 0.34 + dir.x * radius * 0.28;
      const ey = sideY * sign * radius * 0.34 + dir.y * radius * 0.28;
      ctx.fillStyle = mix(look.body, "#e7b15a", 0.72);
      ctx.beginPath();
      ctx.ellipse(cx + ex, cy + ey, radius * 0.13, radius * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1b140e";
      ctx.fillRect(cx + ex - radius * 0.025, cy + ey - radius * 0.1, Math.max(1.2, radius * 0.05), radius * 0.2);
    }
  }
}

function drawFood(ctx, food, cell, time, power) {
  const cx = (food.x + 0.5) * cell;
  const cy = (food.y + 0.5) * cell;
  const pulse = 1 + Math.sin(time * 4 + food.x * 1.7) * 0.05;
  let radius = cell * 0.46 * pulse;

  ctx.save();
  ctx.translate(cx, cy);
  if (food.kind === "junk" && food.life) {
    const age = Math.max(0, food.life - food.ttl);
    radius *= 0.72 + 0.28 * Math.min(1, age / 0.2);
    if (food.ttl < 1.2) ctx.globalAlpha = 0.72 + 0.28 * Math.abs(Math.sin(time * 16));
  }
  if (food.flee) radius *= 1.15;
  const venom = food.kind === "junk" && power === "venom";
  ctx.fillStyle = venom
    ? "rgba(180, 255, 70, 0.72)"
    : food.kind === "junk"
      ? "rgba(255, 45, 110, 0.34)"
      : food.flee
        ? "rgba(255, 196, 90, 0.38)"
        : "rgba(90, 200, 110, 0.28)";
  if (food.kind === "healthy" || food.kind === "junk") {
    ctx.beginPath();
    ctx.arc(0, 0, radius * (venom ? 1.6 : 1.28), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.72, radius * 0.85, radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  if (food.kind === "healthy") drawHealthy(ctx, food.variant, radius);
  else if (food.kind === "junk") drawJunk(ctx, food.variant, radius);
  else drawPower(ctx, food.power, radius, time);
  ctx.restore();
}

function ink(ctx, radius) {
  ctx.lineWidth = Math.max(1.5, radius * 0.1);
  ctx.strokeStyle = "#1c140e";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

function drawHealthy(ctx, variant, radius) {
  if (variant === "rabbit") {
    ctx.fillStyle = "#f4efe6";
    ctx.beginPath();
    ctx.ellipse(-radius * 0.16, -radius * 0.42, radius * 0.1, radius * 0.32, -0.2, 0, Math.PI * 2);
    ctx.ellipse(radius * 0.16, -radius * 0.42, radius * 0.1, radius * 0.32, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#d7b8a0";
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.16, radius * 0.46, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(-radius * 0.36, radius * 0.16, radius * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c140e";
    ctx.beginPath();
    ctx.arc(radius * 0.16, radius * 0.08, radius * 0.06, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (variant === "bug") {
    ctx.strokeStyle = "#1c140e";
    ctx.lineWidth = Math.max(1.4, radius * 0.08);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.1, -radius * 0.2);
    ctx.lineTo(-radius * 0.34, -radius * 0.55);
    ctx.moveTo(radius * 0.1, -radius * 0.2);
    ctx.lineTo(radius * 0.34, -radius * 0.55);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(-radius * 0.28, radius * 0.02, radius * 0.22, radius * 0.12, -0.6, 0, Math.PI * 2);
    ctx.ellipse(radius * 0.28, radius * 0.02, radius * 0.22, radius * 0.12, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e0a84a";
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.08, radius * 0.28, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#1c140e";
    ctx.beginPath();
    ctx.arc(0, -radius * 0.16, radius * 0.1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (variant === "bird") {
    ctx.fillStyle = "#3d8ee8";
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.08, radius * 0.62, radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#f4f7fb";
    ctx.beginPath();
    ctx.ellipse(radius * 0.08, radius * 0.16, radius * 0.28, radius * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2c14e";
    ctx.beginPath();
    ctx.moveTo(radius * 0.5, radius * 0.02);
    ctx.lineTo(radius * 0.95, radius * 0.14);
    ctx.lineTo(radius * 0.48, radius * 0.26);
    ctx.closePath();
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#16324f";
    ctx.beginPath();
    ctx.arc(radius * 0.22, -radius * 0.02, radius * 0.08, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (variant === "frog") {
    ctx.fillStyle = "#3dae4a";
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.12, radius * 0.72, radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#f4fff6";
      ctx.beginPath();
      ctx.arc(side * radius * 0.28, -radius * 0.28, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ink(ctx, radius);
      ctx.fillStyle = "#1c140e";
      ctx.beginPath();
      ctx.arc(side * radius * 0.3, -radius * 0.26, radius * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.strokeStyle = "#c98b93";
  ctx.lineWidth = Math.max(1.5, radius * 0.1);
  ctx.beginPath();
  ctx.moveTo(-radius * 0.55, radius * 0.15);
  ctx.quadraticCurveTo(-radius * 1.15, radius * 0.7, -radius * 0.85, -radius * 0.15);
  ctx.stroke();
  ctx.fillStyle = "#8d8680";
  ctx.beginPath();
  ctx.ellipse(radius * 0.08, radius * 0.08, radius * 0.62, radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ink(ctx, radius);
  ctx.fillStyle = "#f3b7c0";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * radius * 0.22, -radius * 0.28, radius * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
  }
  ctx.fillStyle = "#1c140e";
  ctx.beginPath();
  ctx.arc(radius * 0.28, 0, radius * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e08996";
  ctx.beginPath();
  ctx.arc(radius * 0.55, radius * 0.08, radius * 0.08, 0, Math.PI * 2);
  ctx.fill();
}

function drawJunk(ctx, variant, radius) {
  if (variant === "icecream") {
    ctx.fillStyle = "#e7b56a";
    ctx.beginPath();
    ctx.moveTo(-radius * 0.42, radius * 0.05);
    ctx.lineTo(0, radius * 0.95);
    ctx.lineTo(radius * 0.42, radius * 0.05);
    ctx.closePath();
    ctx.fill();
    ink(ctx, radius);
    ctx.strokeStyle = "#a8783c";
    ctx.lineWidth = Math.max(1, radius * 0.06);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.22, radius * 0.28);
    ctx.lineTo(radius * 0.18, radius * 0.28);
    ctx.moveTo(-radius * 0.12, radius * 0.5);
    ctx.lineTo(radius * 0.1, radius * 0.5);
    ctx.stroke();
    ctx.fillStyle = "#f4d7b0";
    ctx.beginPath();
    ctx.arc(0, -radius * 0.02, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#ff7eb3";
    ctx.beginPath();
    ctx.arc(0, -radius * 0.38, radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#e23b4a";
    ctx.beginPath();
    ctx.arc(0, -radius * 0.68, radius * 0.1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (variant === "donut") {
    ctx.fillStyle = "#f2a3c7";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, radius);
    ctx.fillStyle = "#143024";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    const sprinkles = ["#ffe14a", "#7ad7ff", "#fff", "#ff6b6b"];
    sprinkles.forEach((color, index) => {
      ctx.save();
      ctx.rotate(index * 1.1);
      ctx.fillStyle = color;
      ctx.fillRect(radius * 0.38, -radius * 0.06, radius * 0.22, radius * 0.1);
      ctx.restore();
    });
    return;
  }
  ctx.fillStyle = "#8fd8ff";
  ctx.beginPath();
  ctx.moveTo(-radius * 0.58, -radius * 0.35);
  ctx.lineTo(radius * 0.58, -radius * 0.35);
  ctx.lineTo(radius * 0.36, radius * 0.82);
  ctx.lineTo(-radius * 0.36, radius * 0.82);
  ctx.closePath();
  ctx.fill();
  ink(ctx, radius);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(-radius * 0.22, -radius * 0.08, radius * 0.2, radius * 0.18);
  ctx.fillRect(radius * 0.06, radius * 0.16, radius * 0.18, radius * 0.16);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = Math.max(1.6, radius * 0.1);
  ctx.beginPath();
  ctx.moveTo(radius * 0.12, -radius * 0.35);
  ctx.lineTo(radius * 0.48, -radius * 1.02);
  ctx.stroke();
}

function drawPower(ctx, type, radius, time) {
  const colors = {
    slip: "#7ee7ff",
    sprint: "#ffe14a",
    shield: "#8eb6ff",
    gobble: "#ffb15a",
    venom: "#b6f25a",
    lure: "#ff8ec8",
    coil: "#d2b4ff",
    molt: "#f0d2a0",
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
  } else if (type === "venom") {
    ctx.beginPath();
    ctx.moveTo(-radius * 0.28, -radius * 0.42);
    ctx.lineTo(-radius * 0.05, radius * 0.48);
    ctx.lineTo(-radius * 0.42, radius * 0.02);
    ctx.closePath();
    ctx.moveTo(radius * 0.28, -radius * 0.42);
    ctx.lineTo(radius * 0.05, radius * 0.48);
    ctx.lineTo(radius * 0.42, radius * 0.02);
    ctx.closePath();
    ctx.fill();
  } else if (type === "lure") {
    ctx.beginPath();
    ctx.arc(0, -radius * 0.02, radius * 0.32, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-radius * 0.3, -radius * 0.08);
    ctx.lineTo(-radius * 0.3, radius * 0.38);
    ctx.moveTo(radius * 0.3, -radius * 0.08);
    ctx.lineTo(radius * 0.3, radius * 0.38);
    ctx.stroke();
  } else if (type === "coil") {
    ctx.beginPath();
    ctx.arc(0, radius * 0.05, radius * 0.32, 0.2, Math.PI * 1.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(radius * 0.18, -radius * 0.42);
    ctx.lineTo(radius * 0.42, -radius * 0.02);
    ctx.lineTo(radius * 0.02, -radius * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (type === "molt") {
    ctx.beginPath();
    ctx.ellipse(-radius * 0.02, 0, radius * 0.42, radius * 0.24, -0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(radius * 0.08, radius * 0.02, radius * 0.22, radius * 0.1, -0.5, 0, Math.PI * 2);
    ctx.stroke();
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

const BOARD_TINT = {
  corn: ["#163c2e", "#071510", "rgba(176, 255, 190, 0.28)", "rgba(180, 255, 190, 0.06)"],
  garter: ["#14586a", "#071820", "rgba(170, 230, 255, 0.34)", "rgba(170, 220, 255, 0.08)"],
  python: ["#4a3420", "#140e0a", "rgba(255, 210, 150, 0.3)", "rgba(255, 210, 150, 0.07)"],
  king: ["#22182e", "#07060c", "rgba(220, 200, 255, 0.24)", "rgba(200, 180, 255, 0.06)"],
};

function drawJunkGhost(ctx, hold, cell, time) {
  if (!hold.cell) return;
  const near = hold.wait < 0.4;
  ctx.save();
  ctx.globalAlpha = (near ? 0.7 : 0.32) + Math.abs(Math.sin(time * 8)) * 0.12;
  ctx.translate((hold.cell.x + 0.5) * cell, (hold.cell.y + 0.5) * cell);
  ctx.strokeStyle = "#ff8ea8";
  ctx.lineWidth = near ? 2.5 : 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawBoard(ctx, state, look) {
  const width = ctx.canvas.clientWidth;
  const height = ctx.canvas.clientHeight;
  if (!width || !height) return;
  const cell = width / COLS;
  const tint = BOARD_TINT[state.habitat] ?? BOARD_TINT.corn;

  ctx.clearRect(0, 0, width, height);
  const backdrop = ctx.createRadialGradient(width / 2, height * 0.45, width * 0.08, width / 2, height / 2, width * 0.72);
  backdrop.addColorStop(0, tint[0]);
  backdrop.addColorStop(1, tint[1]);
  roundRect(ctx, 0.5, 0.5, width - 1, height - 1, 18);
  ctx.fillStyle = backdrop;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = tint[2];
  ctx.stroke();

  ctx.save();
  roundRect(ctx, 0.5, 0.5, width - 1, height - 1, 18);
  ctx.clip();
  ctx.strokeStyle = tint[3];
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

  if (state.habitat === "garter") {
    ctx.strokeStyle = "rgba(186, 236, 255, 0.14)";
    ctx.lineWidth = 1.5;
    for (let band = 0; band < 4; band += 1) {
      ctx.beginPath();
      const y = height * (0.18 + band * 0.2);
      for (let x = 0; x <= width; x += 8) {
        const wave = Math.sin(x * 0.05 + (state.elapsed || 0) * 2 + band) * 3;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }

  for (const hold of state.junkHolds || []) drawJunkGhost(ctx, hold, cell, state.elapsed || 0);
  for (const food of state.foods) drawFood(ctx, food, cell, state.elapsed || 0, state.power?.type);

  if (state.snake.length) {
    let body = look.body;
    if (state.shock > 0) body = mix(look.body, "#ff6d8a", 0.28 + Math.sin(state.elapsed * 14) * 0.12);
    else if (state.power?.type === "venom") body = mix(look.body, "#c6ff5a", 0.55);
    else if (state.power?.type === "lure") body = mix(look.body, "#ff8ec8", 0.28);
    const painted = { ...look, body };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = mix(painted.body, "#000000", 0.08);
    ctx.lineWidth = cell * 0.62;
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
      const along = index / Math.max(1, state.snake.length - 1);
      const radius = cell * (index === 0 ? 0.5 : 0.44 - along * 0.1);
      drawBlob(
        ctx,
        (segment.x + 0.5) * cell,
        (segment.y + 0.5) * cell,
        radius,
        segmentAngle(state.snake, index, state.dir),
        painted,
        index === 0,
        state.dir,
        index,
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
  ctx.lineWidth = height * 0.34;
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
    const along = index / (points.length - 1);
    const radius = height * (isHead ? 0.3 : 0.18 + along * 0.06);
    drawBlob(ctx, point.x, point.y, radius, angle, look, isHead, { x: Math.cos(angle), y: Math.sin(angle) }, index);
  });
}
