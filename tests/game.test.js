import test from "node:test";
import assert from "node:assert/strict";
import { createGame, meow, moveCat, moveVacuum } from "../src/game.js";

const UP = { x: 0, y: -1 };
const LEFT = { x: -1, y: 0 };
const RIGHT = { x: 1, y: 0 };

// A tiny hand-made house, so each test knows exactly where everything is.
// # wall, . floor, B box, C cat, V vacuum, F fish
function gameFrom(rows, changes = {}) {
  const game = createGame({ seed: 1 });
  const find = (letter) =>
    rows.flatMap((row, y) => [...row].flatMap((char, x) => (char === letter ? [{ x, y }] : [])));
  game.house.tiles = rows.map((row) =>
    [...row].map((char) => (char === "#" ? "wall" : char === "B" ? "box" : "floor")),
  );
  game.house.cat = find("C")[0];
  game.house.vacuum = find("V")[0];
  game.cat = { ...game.house.cat };
  game.vacuum = { ...game.house.vacuum, direction: LEFT };
  game.fish = find("F");
  return Object.assign(game, changes);
}

test("walls stop the cat", () => {
  const game = gameFrom(["#######", "#C.F.V#", "#######"]);
  assert.equal(moveCat(game, UP), "blocked");
  assert.deepEqual(game.cat, { x: 1, y: 1 });
});

test("the cat eats fish and wins after the last one", () => {
  const game = gameFrom(["########", "#CFF..V#", "########"]);
  assert.equal(moveCat(game, RIGHT), "ate");
  assert.equal(moveCat(game, RIGHT), "won");
  assert.equal(game.status, "won");
});

test("the vacuum takes the shortest path to the cat", () => {
  const game = gameFrom(["#######", "#C...V#", "#.###.#", "#....F#", "#######"]);
  moveVacuum(game);
  assert.deepEqual({ x: game.vacuum.x, y: game.vacuum.y }, { x: 4, y: 1 });
  assert.equal(game.chasing, true);
});

test("the vacuum cannot see a cat in a box", () => {
  const game = gameFrom(["#######", "#BC..V#", "#....F#", "#######"]);
  moveCat(game, LEFT);
  for (let i = 0; i < 100; i++) {
    moveVacuum(game);
    assert.equal(game.chasing, false);
  }
  assert.equal(game.lives, 3);
});

test("getting caught costs a life and sends both back to the start", () => {
  const game = gameFrom(["######", "#C.VF#", "######"]);
  moveCat(game, RIGHT);
  assert.equal(moveVacuum(game), "caught");
  assert.equal(game.lives, 2);
  assert.deepEqual(game.cat, { x: 1, y: 1 });
  assert.equal(game.vacuum.x, 3);
});

test("walking into the vacuum also counts, and the last life ends the game", () => {
  const game = gameFrom(["######", "#CV.F#", "######"], { lives: 1 });
  assert.equal(moveCat(game, RIGHT), "lost");
  assert.equal(moveCat(game, LEFT), "blocked");
});

test("the vacuum goes to check a meow, even from a box", () => {
  const game = gameFrom(["##############", "#BC.........V#", "#...........F#", "##############"]);
  moveCat(game, LEFT);
  assert.equal(meow(game), true);
  for (let i = 0; i < 10; i++) moveVacuum(game);
  assert.deepEqual({ x: game.vacuum.x, y: game.vacuum.y }, { x: 2, y: 1 });
  assert.equal(game.timesSeen, 0);
  assert.equal(game.lives, 3);
});

test("the vacuum checks the last place it saw the cat, then gives up", () => {
  const game = gameFrom(["########", "#BC...V#", "#.....F#", "########"]);
  moveVacuum(game);
  assert.equal(game.timesSeen, 1);
  moveCat(game, LEFT);
  for (let i = 0; i < 3; i++) moveVacuum(game);
  assert.deepEqual({ x: game.vacuum.x, y: game.vacuum.y }, { x: 2, y: 1 });
  moveVacuum(game);
  assert.equal(game.clue, null);
});

test("there are only three meows in each house", () => {
  const game = gameFrom(["######", "#C.VF#", "######"]);
  assert.deepEqual([meow(game), meow(game), meow(game), meow(game)], [true, true, true, false]);
});
