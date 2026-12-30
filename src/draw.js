// Draws the game on a canvas. This file only reads the game, never changes it.

import { isHidden } from "./game.js";

const FLOOR_COLORS = ["#e9cfa6", "#dfe3d3", "#efd3c4", "#d8dfe6", "#ead9b8", "#e3d3e0"];
const DOOR_COLOR = "#d9b98c";
const WALL_COLOR = "#8a5f4b";
const WALL_TOP_COLOR = "#a67862";

// `view` holds the on-screen positions, which glide between tiles.
export function drawGame(ctx, game, view, size, time) {
  const { house } = game;
  drawFloors(ctx, house, size);
  drawTiles(ctx, house, size);
  for (const fish of game.fish) at(ctx, fish, size, () => drawFish(ctx, time + fish.x * 300));

  drawNight(ctx, game, view, size, time);

  // Drawn after the dark layer, so the cat and the vacuum are always easy to see.
  at(ctx, view.vacuum, size, () => drawVacuum(ctx, game.vacuum.direction, game.chasing, time));
  if (isHidden(game) && view.cat.arrived) {
    at(ctx, view.cat, size, () => drawBox(ctx, true));
  } else {
    at(ctx, view.cat, size, () => drawCat(ctx, view.catFacing, time));
  }
  for (const effect of view.effects) at(ctx, effect, size, () => drawEffect(ctx, effect, time));
}

// ---------- Night ----------

const nightLayer = document.createElement("canvas");

// Covers the house with a dark layer, then rubs out soft holes where there is
// light: around the cat, lamps, fish and boxes, and in front of the vacuum.
function drawNight(ctx, game, view, size, time) {
  const { house, vacuum } = game;
  const width = house.width * size;
  const height = house.height * size;
  const sharpness = ctx.getTransform().a;
  if (nightLayer.width !== ctx.canvas.width || nightLayer.height !== ctx.canvas.height) {
    nightLayer.width = ctx.canvas.width;
    nightLayer.height = ctx.canvas.height;
  }

  const night = nightLayer.getContext("2d");
  night.setTransform(sharpness, 0, 0, sharpness, 0, 0);
  night.globalCompositeOperation = "source-over";
  night.clearRect(0, 0, width, height);
  night.fillStyle = "rgb(18 18 52 / 0.72)";
  night.fillRect(0, 0, width, height);

  night.globalCompositeOperation = "destination-out"; // from here on, drawing erases
  const findTiles = (name) =>
    house.tiles.flatMap((row, y) => row.flatMap((tile, x) => (tile === name ? [{ x, y }] : [])));
  const lamps = findTiles("lamp");
  for (const lamp of lamps) {
    insideRoom(night, house, lamp, size, () => glow(night, lamp, 4.5, "0 0 0", 0.95, size));
  }
  glow(night, view.cat, 3.6, "0 0 0", 0.85, size);
  for (const box of findTiles("box")) glow(night, box, 1, "0 0 0", 0.6, size);
  for (const fish of game.fish) {
    glow(night, fish, 1.1, "0 0 0", 0.55 + Math.sin(time / 500 + fish.x) * 0.15, size);
  }
  headlight(night, view.vacuum, vacuum.direction, house, "0 0 0", 0.8, size);
  ctx.drawImage(nightLayer, 0, 0, width, height);

  // Coloured light on top: warm from the lamps, green or red from the vacuum.
  for (const lamp of lamps) {
    insideRoom(ctx, house, lamp, size, () => glow(ctx, lamp, 4, "255 190 92", 0.3, size));
  }
  const color = game.chasing ? "255 70 50" : "120 230 170";
  headlight(ctx, view.vacuum, vacuum.direction, house, color, 0.35, size);
}

// A round light that fades out toward the edge.
function glow(ctx, spot, radius, color, strength, size) {
  const x = (spot.x + 0.5) * size;
  const y = (spot.y + 0.5) * size;
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius * size);
  light.addColorStop(0, `rgb(${color} / ${strength})`);
  light.addColorStop(1, `rgb(${color} / 0)`);
  ctx.fillStyle = light;
  ctx.fillRect(x - radius * size, y - radius * size, radius * 2 * size, radius * 2 * size);
}

// Keeps lamp light inside its own room, so it does not shine through walls.
function insideRoom(ctx, house, spot, size, draw) {
  const room = house.rooms.find(
    (r) => spot.x >= r.x && spot.x < r.x + r.width && spot.y >= r.y && spot.y < r.y + r.height,
  );
  ctx.save();
  ctx.beginPath();
  ctx.rect(room.x * size, room.y * size, room.width * size, room.height * size);
  ctx.clip();
  draw();
  ctx.restore();
}

// A beam in front of the vacuum that stops at the first wall.
function headlight(ctx, spot, direction, house, color, strength, size) {
  let length = 0.5;
  let x = Math.round(spot.x) + direction.x;
  let y = Math.round(spot.y) + direction.y;
  while (length < 5 && house.tiles[y]?.[x] && house.tiles[y][x] !== "wall") {
    length += 1;
    x += direction.x;
    y += direction.y;
  }
  at(ctx, spot, size, () => {
    ctx.rotate(Math.atan2(direction.y, direction.x));
    const light = ctx.createLinearGradient(0, 0, length, 0);
    light.addColorStop(0, `rgb(${color} / ${strength})`);
    light.addColorStop(1, `rgb(${color} / 0)`);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(0.2, -0.2);
    ctx.lineTo(length, -0.2 - length * 0.16);
    ctx.lineTo(length, 0.2 + length * 0.16);
    ctx.lineTo(0.2, 0.2);
    ctx.fill();
  });
}

// ---------- Pictures ----------

// Moves the canvas to a tile and scales it, so every picture below can be
// drawn in a simple 1 x 1 square with (0, 0) in the middle.
function at(ctx, spot, size, draw) {
  ctx.save();
  ctx.translate((spot.x + 0.5) * size, (spot.y + 0.5) * size);
  ctx.scale(size, size);
  draw();
  ctx.restore();
}

function drawFloors(ctx, house, size) {
  ctx.fillStyle = DOOR_COLOR;
  ctx.fillRect(0, 0, house.width * size, house.height * size);
  house.rooms.forEach((room, index) => {
    ctx.fillStyle = FLOOR_COLORS[index % FLOOR_COLORS.length];
    ctx.fillRect(room.x * size, room.y * size, room.width * size, room.height * size);
    // Thin lines so it is easy to count tiles.
    ctx.fillStyle = "rgb(74 52 40 / 0.06)";
    for (let x = 1; x < room.width; x++) {
      ctx.fillRect((room.x + x) * size, room.y * size, 1, room.height * size);
    }
    for (let y = 1; y < room.height; y++) {
      ctx.fillRect(room.x * size, (room.y + y) * size, room.width * size, 1);
    }
  });
}

function drawTiles(ctx, house, size) {
  house.tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      if (tile === "wall") {
        ctx.fillStyle = WALL_COLOR;
        ctx.fillRect(x * size, y * size, size, size);
        // Leave a darker strip at the bottom when there is no wall below.
        const wallBelow = house.tiles[y + 1]?.[x] === "wall" || y === house.height - 1;
        ctx.fillStyle = WALL_TOP_COLOR;
        ctx.fillRect(x * size, y * size, size, wallBelow ? size : size * 0.72);
      }
      if (tile === "box") at(ctx, { x, y }, size, () => drawBox(ctx, false));
      if (tile === "plant") at(ctx, { x, y }, size, () => drawPlant(ctx));
      if (tile === "table") at(ctx, { x, y }, size, () => drawTable(ctx));
      if (tile === "lamp") at(ctx, { x, y }, size, () => drawLamp(ctx));
    }),
  );
}

function drawCat(ctx, facing, time) {
  const swing = Math.sin(time / 250) * 0.12;
  if (facing === "left") ctx.scale(-1, 1);

  // Tail
  ctx.strokeStyle = "#d9772b";
  ctx.lineWidth = 0.11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-0.22, 0.24);
  ctx.quadraticCurveTo(-0.46, 0.18, -0.4 + swing, -0.12);
  ctx.stroke();

  // Body, with a white chest
  oval(ctx, "#ee8f3d", -0.02, 0.2, 0.27, 0.22);
  oval(ctx, "#fff4e2", 0.1, 0.27, 0.12, 0.13);

  // Ears
  ctx.fillStyle = "#ee8f3d";
  triangle(ctx, [-0.2, -0.12], [-0.17, -0.46], [0.03, -0.28]);
  triangle(ctx, [0.13, -0.28], [0.33, -0.46], [0.36, -0.12]);
  ctx.fillStyle = "#f7bfa5";
  triangle(ctx, [-0.13, -0.2], [-0.12, -0.36], [-0.02, -0.27]);
  triangle(ctx, [0.18, -0.27], [0.28, -0.36], [0.29, -0.2]);

  // Head
  oval(ctx, "#ee8f3d", 0.08, -0.07, 0.3, 0.25);
  ctx.strokeStyle = "#d9772b";
  ctx.lineWidth = 0.045;
  for (const x of [0, 0.08, 0.16]) line(ctx, [x, -0.3], [x, -0.21]);

  // Face
  oval(ctx, "#fff4e2", 0.09, 0.05, 0.14, 0.09);
  const blinking = time % 3500 < 130;
  for (const x of [-0.03, 0.2]) oval(ctx, "#3a2a22", x, -0.08, 0.04, blinking ? 0.008 : 0.055);
  oval(ctx, "#c8553d", 0.09, 0.02, 0.032, 0.024);
}

function drawFish(ctx, time) {
  ctx.translate(0, Math.sin(time / 350) * 0.04);
  ctx.rotate(-0.35);
  ctx.fillStyle = "#6f8fa3";
  triangle(ctx, [-0.12, 0], [-0.36, -0.15], [-0.36, 0.15]);
  oval(ctx, "#6f8fa3", 0.06, 0, 0.25, 0.13);
  oval(ctx, "#b9cdd8", 0.08, 0.04, 0.18, 0.06);
  oval(ctx, "#24323b", 0.2, -0.03, 0.025, 0.025);
}

function drawVacuum(ctx, direction, chasing, time) {
  oval(ctx, "#30353b", 0, 0, 0.4, 0.4);
  oval(ctx, "#59626b", 0, -0.02, 0.33, 0.33);
  oval(ctx, "#3d444b", 0, -0.02, 0.15, 0.15);
  // The light shows which way it is going. Red means it has seen the cat.
  const bright = chasing && time % 400 < 200;
  const light = chasing ? (bright ? "#ff8a73" : "#e5402a") : "#7fd6a4";
  oval(ctx, light, direction.x * 0.25, direction.y * 0.25 - 0.02, 0.07, 0.07);
}

function drawBox(ctx, catInside) {
  ctx.fillStyle = "#c99a62";
  ctx.fillRect(-0.4, -0.2, 0.8, 0.58);
  ctx.fillStyle = "#8d6438";
  ctx.fillRect(-0.34, -0.2, 0.68, 0.16);
  if (catInside) {
    ctx.fillStyle = "#ee8f3d";
    triangle(ctx, [-0.24, -0.08], [-0.2, -0.36], [-0.04, -0.2]);
    triangle(ctx, [0.04, -0.2], [0.2, -0.36], [0.24, -0.08]);
    ctx.fillRect(-0.24, -0.2, 0.48, 0.16);
    for (const x of [-0.1, 0.1]) oval(ctx, "#3a2a22", x, -0.11, 0.035, 0.045);
  }
  ctx.fillStyle = "#d9ae78";
  ctx.fillRect(-0.4, -0.04, 0.8, 0.42);
  ctx.fillStyle = "#e9c899";
  ctx.fillRect(-0.06, -0.04, 0.12, 0.42);
}

function drawPlant(ctx) {
  for (const [x, y] of [[-0.2, -0.12], [0.2, -0.12], [0, -0.26], [-0.1, 0], [0.12, 0]]) {
    oval(ctx, "#5f8f5a", x, y, 0.17, 0.17);
  }
  oval(ctx, "#79a873", -0.04, -0.16, 0.13, 0.13);
  ctx.fillStyle = "#bd6b4b";
  ctx.beginPath();
  ctx.moveTo(-0.22, 0.08);
  ctx.lineTo(0.22, 0.08);
  ctx.lineTo(0.15, 0.42);
  ctx.lineTo(-0.15, 0.42);
  ctx.fill();
}

function drawTable(ctx) {
  oval(ctx, "#8d5f3c", 0, 0.05, 0.42, 0.38);
  oval(ctx, "#b07d52", 0, 0, 0.42, 0.36);
  oval(ctx, "#fffaf1", 0.05, -0.02, 0.15, 0.12);
  oval(ctx, "#a8693d", 0.05, -0.02, 0.1, 0.075);
}

function drawLamp(ctx) {
  oval(ctx, "#5b4236", 0, 0.36, 0.2, 0.07);
  ctx.fillStyle = "#5b4236";
  ctx.fillRect(-0.03, -0.1, 0.06, 0.46);
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.moveTo(-0.16, -0.42);
  ctx.lineTo(0.16, -0.42);
  ctx.lineTo(0.3, -0.04);
  ctx.lineTo(-0.3, -0.04);
  ctx.fill();
}

// ---------- Short animations ----------

export const EFFECT_LENGTH = 800; // milliseconds

function drawEffect(ctx, effect, time) {
  const progress = Math.min(Math.max((time - effect.start) / EFFECT_LENGTH, 0), 1);
  ctx.globalAlpha = 1 - progress ** 3;

  if (effect.kind === "eat") {
    // Little hearts float up.
    for (const [x, delay] of [[-0.25, 0], [0.05, 0.2], [0.3, 0.1]]) {
      drawHeart(ctx, x, -0.3 - Math.max(progress - delay, 0) * 0.9);
    }
  }
  if (effect.kind === "meow") {
    // Rings spread out like sound.
    ctx.strokeStyle = "#ffe2a8";
    ctx.lineWidth = 0.07;
    for (const ring of [0, 0.25, 0.5]) {
      if (progress <= ring) continue;
      ctx.beginPath();
      ctx.arc(0, 0, 0.4 + (progress - ring) * 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (effect.kind === "seen") {
    // An exclamation mark pops up over the vacuum.
    const pop = Math.min(progress * 6, 1);
    ctx.translate(0, -0.75);
    ctx.scale(pop, pop);
    oval(ctx, "#ff5a43", 0, 0, 0.28, 0.28);
    ctx.fillStyle = "#fff";
    ctx.fillRect(-0.045, -0.17, 0.09, 0.2);
    oval(ctx, "#fff", 0, 0.12, 0.05, 0.05);
  }
  if (effect.kind === "caught") {
    // Stars fly outward.
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const distance = 0.3 + progress * 0.8;
      oval(ctx, "#ffd66b", Math.cos(angle) * distance, Math.sin(angle) * distance, 0.08, 0.08);
    }
  }
}

function drawHeart(ctx, x, y) {
  oval(ctx, "#ff8f7d", x - 0.05, y, 0.065, 0.065);
  oval(ctx, "#ff8f7d", x + 0.05, y, 0.065, 0.065);
  triangle(ctx, [x - 0.11, y + 0.025], [x + 0.11, y + 0.025], [x, y + 0.15]);
}

// ---------- Simple shapes ----------

function oval(ctx, color, x, y, radiusX, radiusY) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
}

function triangle(ctx, a, b, c) {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.lineTo(...c);
  ctx.fill();
}

function line(ctx, from, to) {
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.stroke();
}
