// Builds a random house.
//
// The house starts as one big empty room. We cut it in two with a wall, put a
// door in the wall, then do the same to each half until the rooms are small.
// Every wall gets a door, so every room can always be reached.

import { createRandom } from "./random.js";
import { DIRECTIONS, distancesFrom } from "./path.js";

const MIN_ROOM_SIZE = 3;
const COZY_ROOM_SIZE = 5; // rooms this small may stay as they are

// The cat can walk on the floor and into boxes. The vacuum does not fit in boxes.
export const catCanWalk = (tile) => tile === "floor" || tile === "box";
export const vacuumCanWalk = (tile) => tile === "floor";

export function buildHouse({ width, height, seed, fishCount }) {
  const random = createRandom(seed);

  // tiles[y][x] is "wall", "floor", "box", "plant", "table" or "lamp".
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const isEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      return isEdge ? "wall" : "floor";
    }),
  );

  const rooms = [];
  splitRoom({ x: 1, y: 1, width: width - 2, height: height - 2 }, tiles, rooms, random);
  addFurniture(tiles, rooms, random);

  // The cat starts in one room and the fish are hidden in the others.
  const [catRoom, ...otherRooms] = random.shuffle(rooms);
  const cat = random.pick(floorTiles(tiles, catRoom));
  const fish = hideFish(tiles, otherRooms, fishCount, random);

  return { width, height, seed, tiles, rooms, cat, fish, vacuum: farthestTile(tiles, cat) };
}

// Cuts a room in two and repeats for both halves.
function splitRoom(room, tiles, rooms, random) {
  const smallEnough = room.width <= COZY_ROOM_SIZE && room.height <= COZY_ROOM_SIZE;
  if (smallEnough && random.chance(0.6)) {
    rooms.push(room);
    return;
  }

  // Cut across the longer side first, so rooms do not end up long and thin.
  const vertical = room.width === room.height ? random.chance(0.5) : room.width > room.height;
  const cut = findCut(room, vertical, tiles, random) || findCut(room, !vertical, tiles, random);
  if (!cut) {
    rooms.push(room);
    return;
  }

  // Build the wall, then open one door, or sometimes two in a long wall.
  // The second door makes loops, which gives the cat a way to escape.
  for (const { x, y } of cut.wall) tiles[y][x] = "wall";
  const firstDoor = random.pick(cut.wall);
  tiles[firstDoor.y][firstDoor.x] = "floor";
  const farAway = cut.wall.filter(
    (spot) => Math.abs(spot.x - firstDoor.x) + Math.abs(spot.y - firstDoor.y) >= 4,
  );
  if (farAway.length > 0 && random.chance(0.7)) {
    const secondDoor = random.pick(farAway);
    tiles[secondDoor.y][secondDoor.x] = "floor";
  }

  for (const half of cut.halves) splitRoom(half, tiles, rooms, random);
}

// Picks a place for a new wall. Returns null if the room is too small.
function findCut(room, vertical, tiles, random) {
  const { x, y, width, height } = room;
  const length = vertical ? width : height;

  const positions = [];
  for (let i = MIN_ROOM_SIZE; i < length - MIN_ROOM_SIZE; i++) {
    // Both ends of the new wall must touch a wall. If one end touched a door,
    // the new wall would block it.
    const ends = vertical
      ? [tiles[y - 1][x + i], tiles[y + height][x + i]]
      : [tiles[y + i][x - 1], tiles[y + i][x + width]];
    if (ends.every((tile) => tile === "wall")) positions.push(i);
  }
  if (positions.length === 0) return null;

  const i = random.pick(positions);
  if (vertical) {
    return {
      wall: Array.from({ length: height }, (_, n) => ({ x: x + i, y: y + n })),
      halves: [
        { x, y, width: i, height },
        { x: x + i + 1, y, width: width - i - 1, height },
      ],
    };
  }
  return {
    wall: Array.from({ length: width }, (_, n) => ({ x: x + n, y: y + i })),
    halves: [
      { x, y, width, height: i },
      { x, y: y + i + 1, width, height: height - i - 1 },
    ],
  };
}

// Puts something in most rooms without blocking the way.
function addFurniture(tiles, rooms, random) {
  random.shuffle(rooms).forEach((room, index) => {
    // Every third room gets a box to hide in, so there is always at least one.
    const item = index % 3 === 0 ? "box" : random.pick(["plant", "table", "lamp", "lamp"]);
    for (const spot of random.shuffle(floorTiles(tiles, room))) {
      if (isNextToDoor(spot, room, tiles)) continue;
      tiles[spot.y][spot.x] = item;
      if (allFloorConnected(tiles)) break;
      tiles[spot.y][spot.x] = "floor"; // it blocked something, so try another spot
    }
  });
}

// A floor tile just outside the room is a door.
function isNextToDoor(spot, room, tiles) {
  return DIRECTIONS.some((direction) => {
    const x = spot.x + direction.x;
    const y = spot.y + direction.y;
    const inside =
      x >= room.x && x < room.x + room.width && y >= room.y && y < room.y + room.height;
    return !inside && tiles[y][x] === "floor";
  });
}

function allFloorConnected(tiles) {
  const start = allTiles(tiles).find(({ x, y }) => tiles[y][x] === "floor");
  const distances = distancesFrom(tiles, start, vacuumCanWalk);
  return allTiles(tiles).every(({ x, y }) => tiles[y][x] !== "floor" || distances[y][x] !== -1);
}

// Goes room by room, so the fish are spread around the house.
function hideFish(tiles, rooms, count, random) {
  const spotsByRoom = rooms.map((room) => random.shuffle(floorTiles(tiles, room)));
  const fish = [];
  for (let i = 0; fish.length < count; i++) {
    const spot = spotsByRoom[i % rooms.length].pop();
    if (spot) fish.push(spot);
  }
  return fish;
}

// The vacuum starts as far from the cat as possible.
function farthestTile(tiles, start) {
  const distances = distancesFrom(tiles, start, vacuumCanWalk);
  let best = start;
  for (const spot of allTiles(tiles)) {
    if (distances[spot.y][spot.x] > distances[best.y][best.x]) best = spot;
  }
  return best;
}

function floorTiles(tiles, room) {
  return allTiles(tiles).filter(
    ({ x, y }) =>
      x >= room.x &&
      x < room.x + room.width &&
      y >= room.y &&
      y < room.y + room.height &&
      tiles[y][x] === "floor",
  );
}

function allTiles(tiles) {
  return tiles.flatMap((row, y) => row.map((_, x) => ({ x, y })));
}
