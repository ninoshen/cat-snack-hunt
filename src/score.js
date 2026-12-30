// Stars, best times and the text people can share.

// One star for finishing, one for never being caught, one for never being seen.
export function countStars(game) {
  return 1 + (game.timesCaught === 0) + (game.timesSeen === 0);
}

// Every day has its own house number, so everyone gets the same house that day.
export function houseOfTheDay(date = new Date()) {
  const day = date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate();
  return ((day * 7919) % 99999) + 1;
}

export function formatTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function shareText({ seed, level, stars, time, link }) {
  const name = seed === houseOfTheDay() ? "Today's house" : `House #${seed}`;
  return [
    `Cat Snack Hunt · ${name}, level ${level}`,
    `${"⭐".repeat(stars)}${"▫️".repeat(3 - stars)} ${formatTime(time)}`,
    link,
  ].join("\n");
}

// Saves the time if it is the fastest so far. Returns true for a new record.
export function saveBestTime({ seed, level, time }) {
  const key = `best-${seed}-${level}`;
  try {
    const best = Number(localStorage.getItem(key)) || Infinity;
    if (time >= best) return false;
    localStorage.setItem(key, Math.round(time));
    return best !== Infinity; // the first time is not a "new" record
  } catch {
    return false; // storage may be blocked in private windows
  }
}
