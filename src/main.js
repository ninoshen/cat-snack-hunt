// Connects everything: reads the controls, runs the game and updates the page.

import { createGame, isHidden, meow, moveCat, moveVacuum } from "./game.js";
import { drawGame, EFFECT_LENGTH } from "./draw.js";
import { countStars, formatTime, houseOfTheDay, saveBestTime, shareText } from "./score.js";
import { isMuted, sounds, toggleMuted } from "./sound.js";

const CAT_DELAY = 135; // milliseconds between steps while a key is held

const DIRECTION = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};
const KEYS = {
  ArrowUp: "up", KeyW: "up",
  ArrowRight: "right", KeyD: "right",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
};

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const ctx = canvas.getContext("2d");

let game;
let view; // where things are drawn, which glides behind the real positions
let size; // width of one tile in pixels
let playing = false; // false while a message is on the screen
let held = []; // directions being held down, newest last
let catTimer = 0;
let vacuumTimer = 0;
let lastTime = 0;
let playTime = 0; // milliseconds spent in this house
let onButton; // what the button in the message does

// ---------- Starting ----------

function startLevel(options) {
  game = createGame(options);
  held = [];
  playTime = 0;
  view = null;
  snapView();
  fitCanvas();
  updatePage();
}

function newHouse(seed) {
  // The seed goes in the address, so the link opens the same house.
  history.replaceState(null, "", `?house=${seed}`);
  startLevel({ level: 1, seed });
  showMessage({
    title: "Find the fish. Don't get caught.",
    text: isTouch()
      ? "Hide in a cardboard box, or tap Meow and the vacuum will go and check the noise."
      : "Move with the arrow keys or WASD. Hide in a cardboard box, or press Space to meow and the vacuum will go and check the noise.",
    button: "Start",
    action: play,
  });
}

const isTouch = () => matchMedia("(pointer: coarse)").matches;
const randomSeed = () => 1 + Math.floor(Math.random() * 99999);

function seedFromLink() {
  const number = Number(new URLSearchParams(location.search).get("house"));
  return Number.isInteger(number) && number > 0 && number <= 99999 ? number : null;
}

function play() {
  $("message").hidden = true;
  $("message-button").blur();
  playing = true;
  catTimer = 0;
  vacuumTimer = 0;
}

// ---------- Playing ----------

function step(direction) {
  if (!playing) return;
  if (direction === "left" || direction === "right") view.catFacing = direction;
  handle(moveCat(game, DIRECTION[direction]));
}

function handle(result) {
  if (result === "caught") {
    addEffect("caught", view.cat);
    sounds.caught();
    snapView();
    held = [];
    say("Bonk! The cat ran back to where it started.");
  } else if (result === "ate") {
    addEffect("eat", game.cat);
    sounds.eat();
    say(game.fish.length === 1 ? "Yum! One more to go." : "Yum!");
  } else if (result === "won") {
    addEffect("eat", game.cat);
    sounds.won();
    showResult();
  } else if (result === "lost") {
    addEffect("caught", game.cat);
    sounds.caught();
    showMessage({
      title: "The vacuum wins this time",
      text: `You reached level ${game.level}. The cat would like another try.`,
      button: "Try again",
      action: () => {
        startLevel({ level: 1, seed: game.seed });
        play();
      },
    });
  }
  updatePage();
}

function showResult() {
  const stars = countStars(game);
  const { seed, level } = game;
  const isRecord = saveBestTime({ seed, level, time: playTime });
  const notes = {
    3: "The vacuum never even saw you.",
    2: "You were seen, but never caught.",
    1: "Get through without being caught for another star.",
  };
  showMessage({
    stars,
    title: `Level ${level} done in ${formatTime(playTime)}`,
    text: isRecord ? `${notes[stars]} That's your fastest time here.` : notes[stars],
    button: "Next house",
    action: () => {
      startLevel({ level: level + 1, seed, lives: game.lives });
      play();
    },
    share: shareText({ seed, level, stars, time: playTime, link: location.href }),
  });
}

function catMeow() {
  if (!playing) return;
  if (!meow(game)) {
    say("No meows left in this house.");
    return;
  }
  addEffect("meow", game.cat);
  sounds.meow();
  say("Meow! The vacuum is coming to check.");
  updatePage();
}

// Runs before every screen refresh, about 60 times a second.
function frame(time) {
  // If the tab was in the background, do not jump ahead by many steps.
  const passed = Math.min(time - lastTime, 100);
  lastTime = time;

  if (playing) {
    playTime += passed;
    $("time").textContent = formatTime(playTime);
    catTimer += passed;
    if (held.length > 0 && catTimer >= CAT_DELAY) {
      catTimer = 0;
      step(held.at(-1));
    }
  }
  if (playing) {
    vacuumTimer += passed;
    if (vacuumTimer >= game.vacuumDelay) {
      vacuumTimer = 0;
      const timesSeen = game.timesSeen;
      handle(moveVacuum(game));
      if (playing && game.timesSeen > timesSeen) {
        addEffect("seen", game.vacuum);
        sounds.seen();
        say("The vacuum has seen you!");
      }
    }
  }

  glide(view.cat, game.cat, passed / CAT_DELAY);
  glide(view.vacuum, game.vacuum, passed / game.vacuumDelay);
  view.effects = view.effects.filter((effect) => time - effect.start < EFFECT_LENGTH);
  drawGame(ctx, game, view, size, time);
  requestAnimationFrame(frame);
}

// Moves a drawing toward its real tile by at most `distance` tiles.
function glide(drawn, target, distance) {
  for (const axis of ["x", "y"]) {
    const gap = target[axis] - drawn[axis];
    drawn[axis] += Math.sign(gap) * Math.min(Math.abs(gap), distance);
  }
  drawn.arrived = drawn.x === target.x && drawn.y === target.y;
}

function snapView() {
  view = {
    cat: { x: game.cat.x, y: game.cat.y },
    vacuum: { x: game.vacuum.x, y: game.vacuum.y },
    catFacing: view?.catFacing ?? "right",
    effects: view?.effects ?? [],
  };
}

function addEffect(kind, { x, y }) {
  view.effects.push({ kind, x, y, start: performance.now() });
}

// ---------- Page ----------

function updatePage() {
  $("level").textContent = game.level;
  $("fish").textContent = `${game.totalFish - game.fish.length} / ${game.totalFish}`;
  $("lives").textContent = game.lives;
  $("time").textContent = formatTime(playTime);
  $("meows").textContent = game.meows;
  $("meow").disabled = game.meows === 0;
  $("house-name").textContent =
    game.seed === houseOfTheDay() ? "Playing today's house" : `House #${game.seed}`;
  if (playing && isHidden(game)) say("Hidden. The vacuum can't see you in here.");
}

function say(text) {
  if ($("status").textContent !== text) $("status").textContent = text;
}

function showMessage({ title, text, button, action, stars, share }) {
  playing = false;
  say("");
  $("message-stars").hidden = !stars;
  if (stars) {
    $("message-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    $("message-stars").setAttribute("aria-label", `${stars} out of 3 stars`);
  }
  $("share").hidden = !share;
  $("share").textContent = "Copy result";
  $("share").onclick = async () => {
    $("share").textContent = (await copy(share)) ? "Copied" : "Couldn't copy";
  };
  $("message-title").textContent = title;
  $("message-text").textContent = text;
  $("message-button").textContent = button;
  $("message").hidden = false;
  $("message-button").focus({ preventScroll: true });
  onButton = action;
}

// Makes the house as big as possible while still fitting on the screen.
function fitCanvas() {
  const { width, height } = game.house;
  const padSpace = isTouch() ? 330 : 220;
  const roomWide = Math.min(document.documentElement.clientWidth - 32, 900);
  const roomHigh = window.innerHeight - padSpace;
  size = Math.max(14, Math.floor(Math.min(roomWide / width, roomHigh / height)));

  // Sharp screens have more than one real pixel for each CSS pixel.
  const sharpness = window.devicePixelRatio || 1;
  canvas.style.width = `${width * size}px`;
  canvas.style.height = `${height * size}px`;
  canvas.width = width * size * sharpness;
  canvas.height = height * size * sharpness;
  ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
}

// ---------- Controls ----------

function press(direction) {
  if (held.includes(direction)) return;
  held.push(direction);
  catTimer = 0;
  step(direction); // move at once, then keep going while it is held
}

function release(direction) {
  held = held.filter((item) => item !== direction);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" && playing) {
    event.preventDefault();
    if (!event.repeat) catMeow();
    return;
  }
  const direction = KEYS[event.code];
  if (!direction || !playing || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault(); // stop the arrow keys from scrolling the page
  if (!event.repeat) press(direction);
});
window.addEventListener("keyup", (event) => release(KEYS[event.code]));
window.addEventListener("blur", () => (held = []));

for (const button of $("pad").children) {
  const { direction } = button.dataset;
  button.addEventListener("pointerdown", () => press(direction));
  for (const name of ["pointerup", "pointerleave", "pointercancel"]) {
    button.addEventListener(name, () => release(direction));
  }
}
$("pad").addEventListener("contextmenu", (event) => event.preventDefault());

$("message-button").addEventListener("click", () => onButton());
$("new-house").addEventListener("click", () => newHouse(randomSeed()));
$("daily").addEventListener("click", () => newHouse(houseOfTheDay()));
$("copy").addEventListener("click", async () => {
  say((await copy(location.href)) ? "Link copied." : `Copy this link: ${location.href}`);
});
$("meow").addEventListener("click", () => {
  catMeow();
  $("meow").blur(); // so Space does not press this button a second time
});
$("sound").addEventListener("click", () => {
  toggleMuted();
  showSoundState();
});

function showSoundState() {
  $("sound").textContent = isMuted() ? "Turn sound on" : "Turn sound off";
}

// Returns false if the browser does not allow copying.
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

window.addEventListener("resize", fitCanvas);

showSoundState();
newHouse(seedFromLink() ?? houseOfTheDay());
requestAnimationFrame(frame);
