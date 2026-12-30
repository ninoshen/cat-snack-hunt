import test from "node:test";
import assert from "node:assert/strict";
import { countStars, formatTime, houseOfTheDay, shareText } from "../src/score.js";

test("stars reward staying hidden", () => {
  assert.equal(countStars({ timesCaught: 0, timesSeen: 0 }), 3);
  assert.equal(countStars({ timesCaught: 0, timesSeen: 2 }), 2);
  assert.equal(countStars({ timesCaught: 1, timesSeen: 2 }), 1);
});

test("the daily house is the same all day and changes the next day", () => {
  const morning = houseOfTheDay(new Date(2027, 0, 5, 0, 1));
  assert.equal(morning, houseOfTheDay(new Date(2027, 0, 5, 23, 59)));
  assert.notEqual(morning, houseOfTheDay(new Date(2027, 0, 6)));
});

test("every daily house for ten years has a valid number", () => {
  for (let day = 0; day < 3650; day++) {
    const seed = houseOfTheDay(new Date(2026, 11, 29 + day));
    assert.ok(Number.isInteger(seed) && seed >= 1 && seed <= 99999);
  }
});

test("times and shared results are easy to read", () => {
  assert.equal(formatTime(65_400), "1:05");
  const text = shareText({ seed: 100000, level: 2, stars: 2, time: 32_000, link: "https://x.test" });
  assert.equal(text, "Cat Snack Hunt · House #100000, level 2\n⭐⭐▫️ 0:32\nhttps://x.test");
});
