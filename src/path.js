// Finding paths with breadth-first search (BFS).

export const DIRECTIONS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

// Counts how many steps it takes to walk from `start` to every tile.
// Returns a grid of numbers. -1 means the tile cannot be reached.
// `canWalk(tile)` decides which tiles can be walked on.
export function distancesFrom(tiles, start, canWalk) {
  const distances = tiles.map((row) => row.map(() => -1));
  distances[start.y][start.x] = 0;

  // BFS visits the closest tiles first: take the oldest tile in the queue,
  // then add its unvisited neighbours to the end.
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    for (const direction of DIRECTIONS) {
      const x = here.x + direction.x;
      const y = here.y + direction.y;
      const tile = tiles[y]?.[x];
      if (tile === undefined || !canWalk(tile) || distances[y][x] !== -1) continue;
      distances[y][x] = distances[here.y][here.x] + 1;
      queue.push({ x, y });
    }
  }
  return distances;
}
