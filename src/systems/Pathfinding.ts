export interface GridPoint {
  x: number;
  z: number;
}

export interface NavigationGrid {
  width: number;
  height: number;
  walkable: Uint8Array;
  blocked: Uint8Array;
  /** Optional physical edge check keeps grid routes from cutting through narrow colliders. */
  canTraverse?: (from: GridPoint, to: GridPoint) => boolean;
}

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

class MinHeap {
  private values: Array<{ id: number; score: number }> = [];

  get size() {
    return this.values.length;
  }

  push(item: { id: number; score: number }) {
    const values = this.values;
    values.push(item);
    let index = values.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (values[parent].score <= item.score) break;
      values[index] = values[parent];
      index = parent;
    }
    values[index] = item;
  }

  pop() {
    const values = this.values;
    if (values.length === 0) return undefined;
    const first = values[0];
    const last = values.pop()!;
    if (values.length > 0) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= values.length) break;
        const child = right < values.length && values[right].score < values[left].score ? right : left;
        if (values[child].score >= last.score) break;
        values[index] = values[child];
        index = child;
      }
      values[index] = last;
    }
    return first;
  }
}

function indexOf(grid: NavigationGrid, x: number, z: number) {
  return z * grid.width + x;
}

export function closestOpenCell(grid: NavigationGrid, point: GridPoint): GridPoint {
  const startX = Math.max(0, Math.min(grid.width - 1, Math.round(point.x)));
  const startZ = Math.max(0, Math.min(grid.height - 1, Math.round(point.z)));
  const startId = indexOf(grid, startX, startZ);
  if (grid.walkable[startId] && !grid.blocked[startId]) return { x: startX, z: startZ };

  const seen = new Uint8Array(grid.width * grid.height);
  const queue: GridPoint[] = [{ x: startX, z: startZ }];
  seen[startId] = 1;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const [dx, dz] of DIRECTIONS) {
      const x = cell.x + dx;
      const z = cell.z + dz;
      if (x < 0 || z < 0 || x >= grid.width || z >= grid.height) continue;
      const id = indexOf(grid, x, z);
      if (seen[id]) continue;
      seen[id] = 1;
      if (grid.walkable[id] && !grid.blocked[id]) return { x, z };
      queue.push({ x, z });
    }
  }
  return { x: startX, z: startZ };
}

export function findPath(grid: NavigationGrid, from: GridPoint, to: GridPoint): GridPoint[] {
  const start = closestOpenCell(grid, from);
  const goal = closestOpenCell(grid, to);
  const startId = indexOf(grid, start.x, start.z);
  const goalId = indexOf(grid, goal.x, goal.z);
  if (startId === goalId) return [start];

  const size = grid.width * grid.height;
  const costs = new Float32Array(size);
  costs.fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(size);
  previous.fill(-1);
  const closed = new Uint8Array(size);
  const open = new MinHeap();
  costs[startId] = 0;
  open.push({ id: startId, score: Math.abs(goal.x - start.x) + Math.abs(goal.z - start.z) });

  while (open.size > 0) {
    const current = open.pop()!;
    if (closed[current.id]) continue;
    if (current.id === goalId) break;
    closed[current.id] = 1;
    const x = current.id % grid.width;
    const z = Math.floor(current.id / grid.width);

    for (const [dx, dz] of DIRECTIONS) {
      const nextX = x + dx;
      const nextZ = z + dz;
      if (nextX < 0 || nextZ < 0 || nextX >= grid.width || nextZ >= grid.height) continue;
      const nextId = indexOf(grid, nextX, nextZ);
      if (!grid.walkable[nextId] || grid.blocked[nextId] || closed[nextId]) continue;
      if (grid.canTraverse && !grid.canTraverse({ x, z }, { x: nextX, z: nextZ })) continue;
      const nextCost = costs[current.id] + 1;
      if (nextCost >= costs[nextId]) continue;
      costs[nextId] = nextCost;
      previous[nextId] = current.id;
      const heuristic = Math.abs(goal.x - nextX) + Math.abs(goal.z - nextZ);
      open.push({ id: nextId, score: nextCost + heuristic });
    }
  }

  if (previous[goalId] === -1) return [start];
  const reversed: GridPoint[] = [];
  let id = goalId;
  while (id !== -1) {
    reversed.push({ x: id % grid.width, z: Math.floor(id / grid.width) });
    if (id === startId) break;
    id = previous[id];
  }
  return reversed.reverse();
}
