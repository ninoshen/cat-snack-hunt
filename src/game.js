// The rules of the game. Nothing here draws or reads the keyboard, so the
// rules can be tested without a browser.

import { buildHouse, catCanWalk, vacuumCanWalk } from "./house.js";
import { createRandom } from "./random.js";
import { DIRECTIONS, distancesFrom } from "./path.js";

export const START_LIVES = 3;
export const START_MEOWS = 3;
const VACUUM_SIGHT = 7; // how many steps away the vacuum can notice the cat

// Each level has a bigger house, more fish and a faster vacuum.
export function levelSettings(level) {
  return {
    width: Math.min(17 + (level - 1) * 2, 25),
    height: Math.min(13 + (level - 1) * 2, 19),
    fishCount: Math.min(3 + level, 9),
    vacuumDelay: Math.max(460 - level * 35, 230), // milliseconds between steps
  };
}

export function createGame({ level = 1, seed, lives = START_LIVES }) {
  const settings = levelSettings(level);
  const house = buildHouse({ ...settings, seed: seed + level - 1 });
  return {
    level,
    seed,
    lives,
    house,
    vacuumDelay: settings.vacuumDelay,
    cat: { ...house.cat },
    vacuum: { ...house.vacuum, direction: DIRECTIONS[0] },
    fish: house.fish.map((spot) => ({ ...spot })),
    totalFish: house.fish.length,
    meows: START_MEOWS,
    clue: null, // a place the vacuum wants to check
    chasing: false,
    timesSeen: 0,
    timesCaught: 0,
    status: "playing", // "playing", "won" or "lost"
    random: createRandom(seed + level * 1000),
  };
}

export function isHidden(game) {
  return game.house.tiles[game.cat.y][game.cat.x] === "box";
}

// Tries to move the cat one tile. Returns what happened:
// "blocked", "moved", "ate", "won", "caught" or "lost".
export function moveCat(game, direction) {
  if (game.status !== "playing") return "blocked";
  const x = game.cat.x + direction.x;
  const y = game.cat.y + direction.y;
  if (!catCanWalk(game.house.tiles[y][x])) return "blocked";
  game.cat = { x, y };

  if (sameSpot(game.cat, game.vacuum)) return loseLife(game);

  const fishIndex = game.fish.findIndex((fish) => sameSpot(fish, game.cat));
  if (fishIndex === -1) return "moved";
  game.fish.splice(fishIndex, 1);
  if (game.fish.length > 0) return "ate";
  game.status = "won";
  return "won";
}

// The cat meows and the vacuum goes to check the sound, so a meow can lead it
// away from a fish. Returns false if there are no meows left.
export function meow(game) {
  if (game.status !== "playing" || game.meows === 0) return false;
  game.meows -= 1;
  game.clue = floorNear(game, game.cat);
  return true;
}

// The vacuum cannot drive into a box, so a clue there moves to the floor beside it.
function floorNear(game, spot) {
  const { tiles } = game.house;
  if (vacuumCanWalk(tiles[spot.y][spot.x])) return { ...spot };
  const direction = DIRECTIONS.find((d) => vacuumCanWalk(tiles[spot.y + d.y][spot.x + d.x]));
  return { x: spot.x + direction.x, y: spot.y + direction.y };
}

// Decides where the vacuum should go, in this order:
// 1. the cat, if it can see it
// 2. the last clue: a meow, or the place where it last saw the cat
// 3. nowhere special
function chooseTarget(game) {
  const { vacuum, house } = game;
  const wasChasing = game.chasing;
  game.chasing = false;

  if (!isHidden(game)) {
    const distances = distancesFrom(house.tiles, game.cat, vacuumCanWalk);
    if (distances[vacuum.y][vacuum.x] <= VACUUM_SIGHT) {
      game.chasing = true;
      if (!wasChasing) game.timesSeen += 1;
      game.clue = { ...game.cat };
      return distances;
    }
  }
  if (game.clue && sameSpot(game.clue, vacuum)) game.clue = null; // checked, nothing here
  return game.clue && distancesFrom(house.tiles, game.clue, vacuumCanWalk);
}

// Moves the vacuum one tile. Returns "moved", "caught" or "lost".
export function moveVacuum(game) {
  if (game.status !== "playing") return "moved";
  const { vacuum, house } = game;

  const options = DIRECTIONS.filter((direction) =>
    vacuumCanWalk(house.tiles[vacuum.y + direction.y][vacuum.x + direction.x]),
  );

  // `distances` says how far every tile is from the target. The neighbour with
  // the smallest number is the next step on the shortest path.
  const distances = chooseTarget(game);
  const steps = (option) => distances[vacuum.y + option.y][vacuum.x + option.x];
  const direction = distances
    ? options.reduce((best, option) => (steps(option) < steps(best) ? option : best))
    : wander(game, options);

  vacuum.x += direction.x;
  vacuum.y += direction.y;
  vacuum.direction = direction;
  return sameSpot(game.cat, vacuum) ? loseLife(game) : "moved";
}

// With nothing to look for, the vacuum mostly goes straight, sometimes
// turns, and only turns back at a dead end.
function wander(game, options) {
  const { direction } = game.vacuum;
  const isBack = (option) => option.x === -direction.x && option.y === -direction.y;
  const forward = options.filter((option) => !isBack(option));
  if (forward.length === 0) return options[0];
  const straight = forward.find((option) => option.x === direction.x && option.y === direction.y);
  return straight && game.random.chance(0.7) ? straight : game.random.pick(forward);
}

// The cat runs back to where it started and the vacuum goes home.
function loseLife(game) {
  game.lives -= 1;
  game.timesCaught += 1;
  game.chasing = false;
  game.clue = null;
  if (game.lives === 0) {
    game.status = "lost";
    return "lost";
  }
  game.cat = { ...game.house.cat };
  game.vacuum = { ...game.house.vacuum, direction: DIRECTIONS[0] };
  return "caught";
}

function sameSpot(a, b) {
  return a.x === b.x && a.y === b.y;
}
