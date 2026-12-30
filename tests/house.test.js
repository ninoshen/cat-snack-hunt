import test from "node:test";
import assert from "node:assert/strict";
import { buildHouse, catCanWalk, vacuumCanWalk } from "../src/house.js";
import { distancesFrom } from "../src/path.js";
import { levelSettings } from "../src/game.js";

// Builds 200 different houses for each of the first 9 levels.
function forManyHouses(check) {
  for (let level = 1; level <= 9; level++) {
    for (let seed = 1; seed <= 200; seed++) {
      const settings = levelSettings(level);
      check(buildHouse({ ...settings, seed }), settings, `level ${level}, seed ${seed}`);
    }
  }
}

test("the same seed builds the same house", () => {
  const options = { width: 21, height: 15, fishCount: 5 };
  assert.deepEqual(buildHouse({ ...options, seed: 42 }), buildHouse({ ...options, seed: 42 }));
  assert.notDeepEqual(buildHouse({ ...options, seed: 42 }), buildHouse({ ...options, seed: 43 }));
});

test("the cat can reach every fish and every floor tile", () => {
  forManyHouses((house, settings, name) => {
    const distances = distancesFrom(house.tiles, house.cat, catCanWalk);
    assert.equal(house.fish.length, settings.fishCount, name);
    for (const fish of house.fish) assert.ok(distances[fish.y][fish.x] > 0, name);
    house.tiles.forEach((row, y) =>
      row.forEach((tile, x) => {
        if (catCanWalk(tile)) assert.notEqual(distances[y][x], -1, `${name}: ${x},${y}`);
      }),
    );
  });
});

test("the vacuum can reach the cat but does not start close to it", () => {
  forManyHouses((house, _, name) => {
    const distances = distancesFrom(house.tiles, house.cat, vacuumCanWalk);
    assert.ok(distances[house.vacuum.y][house.vacuum.x] > 7, name);
  });
});

test("every house has several rooms, a box, and walls all the way around", () => {
  forManyHouses((house, _, name) => {
    assert.ok(house.rooms.length >= 4, name);
    assert.ok(house.tiles.flat().includes("box"), name);
    const edges = [
      ...house.tiles[0],
      ...house.tiles.at(-1),
      ...house.tiles.map((row) => row[0]),
      ...house.tiles.map((row) => row.at(-1)),
    ];
    assert.ok(edges.every((tile) => tile === "wall"), name);
  });
});
