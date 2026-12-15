import type { GridPoint, NavigationGrid } from './Pathfinding';

export type WorldLayer = 'floor' | 'wall' | 'trim' | 'glass' | 'ceiling' | 'fixture' | 'furniture' | 'glow' | 'skyline';

export interface WorldBox {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  color: number;
  layer: WorldLayer;
  collidable?: boolean;
}

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface FloorTile {
  x: number;
  z: number;
  color: number;
}

export interface OfficeMap extends NavigationGrid {
  canTraverse: NonNullable<NavigationGrid['canTraverse']>;
  cellSize: number;
  boxes: WorldBox[];
  colliders: Collider[];
  floorTiles: FloorTile[];
  lightPoints: Array<[number, number, number]>;
  playerSpawn: { x: number; z: number };
  enemySpawn: { x: number; z: number };
}

export const OFFICE_WIDTH = 32;
export const OFFICE_HEIGHT = 28;
export const CELL_SIZE = 4;
export const ENEMY_COLLISION_RADIUS = 0.42;

const HALL_ROWS = new Set([7, 14, 21]);
const ROOMS = [
  { x0: 1, x1: 13, z0: 1, z1: 6, kind: 'meeting' },
  { x0: 18, x1: 30, z0: 1, z1: 6, kind: 'server' },
  { x0: 1, x1: 13, z0: 8, z1: 13, kind: 'studio' },
  { x0: 18, x1: 30, z0: 8, z1: 13, kind: 'open' },
  { x0: 1, x1: 13, z0: 15, z1: 20, kind: 'open' },
  { x0: 18, x1: 30, z0: 15, z1: 20, kind: 'records' },
  { x0: 1, x1: 13, z0: 22, z1: 26, kind: 'reception' },
  { x0: 18, x1: 30, z0: 22, z1: 26, kind: 'stairs' },
] as const;

function cellIndex(x: number, z: number) {
  return z * OFFICE_WIDTH + x;
}

export function cellToWorld(x: number, z: number) {
  return {
    x: (x - OFFICE_WIDTH / 2 + 0.5) * CELL_SIZE,
    z: (z - OFFICE_HEIGHT / 2 + 0.5) * CELL_SIZE,
  };
}

export function worldToCell(x: number, z: number) {
  return {
    x: Math.max(0, Math.min(OFFICE_WIDTH - 1, Math.floor(x / CELL_SIZE + OFFICE_WIDTH / 2))),
    z: Math.max(0, Math.min(OFFICE_HEIGHT - 1, Math.floor(z / CELL_SIZE + OFFICE_HEIGHT / 2))),
  };
}

function isWindowCell(x: number, z: number) {
  const onOuterX = x === 1 || x === OFFICE_WIDTH - 2;
  const onOuterZ = z === 1 || z === OFFICE_HEIGHT - 2;
  return (onOuterX || onOuterZ) && !HALL_ROWS.has(z) && x !== 15 && x !== 16;
}

function mixColor(base: number, amount: number) {
  const color = (base >> 16) & 255;
  const green = (base >> 8) & 255;
  const blue = base & 255;
  const scale = (value: number) => Math.max(0, Math.min(255, Math.round(value * amount)));
  return (scale(color) << 16) | (scale(green) << 8) | scale(blue);
}

export function createOfficeMap(): OfficeMap {
  const walkable = new Uint8Array(OFFICE_WIDTH * OFFICE_HEIGHT);
  const boxes: WorldBox[] = [];
  const colliders: Collider[] = [];
  const floorTiles: FloorTile[] = [];
  const lightPoints: Array<[number, number, number]> = [];

  const setWalkable = (x: number, z: number) => {
    if (x >= 0 && z >= 0 && x < OFFICE_WIDTH && z < OFFICE_HEIGHT) walkable[cellIndex(x, z)] = 1;
  };
  const addBox = (
    layer: WorldLayer,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: number,
    collidable = false,
  ) => {
    boxes.push({ x, y, z, width, height, depth, color, layer, collidable });
    if (collidable) {
      colliders.push({
        minX: x - width / 2,
        maxX: x + width / 2,
        minZ: z - depth / 2,
        maxZ: z + depth / 2,
        minY: y - height / 2,
        maxY: y + height / 2,
      });
    }
  };

  // A generous grid keeps the route readable while leaving several connected office wings to cut through.
  for (const room of ROOMS) {
    for (let z = room.z0; z <= room.z1; z += 1) {
      for (let x = room.x0; x <= room.x1; x += 1) setWalkable(x, z);
    }
  }
  for (let z = 1; z < OFFICE_HEIGHT - 1; z += 1) {
    setWalkable(15, z);
    setWalkable(16, z);
  }
  for (const z of HALL_ROWS) {
    for (let x = 1; x < OFFICE_WIDTH - 1; x += 1) setWalkable(x, z);
  }

  const isWalkable = (x: number, z: number) =>
    x >= 0 && z >= 0 && x < OFFICE_WIDTH && z < OFFICE_HEIGHT && walkable[cellIndex(x, z)] === 1;
  const isHall = (x: number, z: number) => HALL_ROWS.has(z) || x === 15 || x === 16;

  // Floor and suspended ceiling tiles. A few missing panels make the office feel neglected without darkening navigation.
  for (let z = 1; z < OFFICE_HEIGHT - 1; z += 1) {
    for (let x = 1; x < OFFICE_WIDTH - 1; x += 1) {
      if (!isWalkable(x, z)) continue;
      const point = cellToWorld(x, z);
      const hall = isHall(x, z);
      let base = hall ? 0x46514e : 0x3b4542;
      if (x >= 18 && z <= 6) base = hall ? 0x46514e : 0x344044;
      if (x <= 13 && z >= 22) base = hall ? 0x46514e : 0x4a4540;
      const variation = ((x * 37 + z * 23) % 7) * 0.018 + 0.94;
      floorTiles.push({ x: point.x, z: point.z, color: mixColor(base, variation) });
      addBox('floor', point.x, -0.08, point.z, CELL_SIZE, 0.16, CELL_SIZE, mixColor(base, variation));

      const missingPanel = ((x * 17 + z * 31) % 41) === 0;
      if (!missingPanel) {
        addBox('ceiling', point.x, 3.67, point.z, CELL_SIZE - 0.03, 0.22, CELL_SIZE - 0.03, hall ? 0x394340 : 0x555b53);
      }
      const hasFixture = (hall && (x + z) % 3 === 0) || (!hall && (x * 3 + z * 5) % 13 === 0);
      if (hasFixture) {
        const fixtureLength = hall ? 1.75 : 1.45;
        addBox('fixture', point.x, 3.48, point.z, fixtureLength, 0.07, 0.36, 0xd5e5be);
        if (!hall) lightPoints.push([point.x, 2.75, point.z]);
      }
      if (hall && (x + z) % 10 === 0) lightPoints.push([point.x, 2.75, point.z]);
    }
  }

  // Exterior walls, interior returns and narrow corner posts. Window openings use real transparent panes and remain collidable.
  for (let z = 1; z < OFFICE_HEIGHT - 1; z += 1) {
    for (let x = 1; x < OFFICE_WIDTH - 1; x += 1) {
      if (!isWalkable(x, z)) continue;
      const center = cellToWorld(x, z);
      const edges = [
        { dx: -1, dz: 0, side: 'west' },
        { dx: 1, dz: 0, side: 'east' },
        { dx: 0, dz: -1, side: 'north' },
        { dx: 0, dz: 1, side: 'south' },
      ] as const;
      for (const edge of edges) {
        if (isWalkable(x + edge.dx, z + edge.dz)) continue;
        const hall = isHall(x, z);
        const wallColor = hall ? 0x56615c : 0x737b6d;
        const horizontal = edge.side === 'north' || edge.side === 'south';
        const boundary =
          (edge.side === 'west' && x === 1) ||
          (edge.side === 'east' && x === OFFICE_WIDTH - 2) ||
          (edge.side === 'north' && z === 1) ||
          (edge.side === 'south' && z === OFFICE_HEIGHT - 2);
        const windowed = boundary && isWindowCell(x, z);
        const edgeX = center.x + edge.dx * CELL_SIZE * 0.5;
        const edgeZ = center.z + edge.dz * CELL_SIZE * 0.5;
        const wallWidth = horizontal ? CELL_SIZE + 0.02 : 0.22;
        const wallDepth = horizontal ? 0.22 : CELL_SIZE + 0.02;

        if (windowed) {
          const glassWidth = horizontal ? CELL_SIZE - 0.16 : 0.12;
          const glassDepth = horizontal ? 0.12 : CELL_SIZE - 0.16;
          addBox('wall', edgeX, 0.32, edgeZ, wallWidth, 0.64, wallDepth, wallColor, true);
          addBox('wall', edgeX, 3.16, edgeZ, wallWidth, 0.54, wallDepth, wallColor, true);
          addBox('glass', edgeX, 1.86, edgeZ, glassWidth, 2.42, glassDepth, 0x77aaa5, true);
          const frameColor = 0x272f30;
          if (horizontal) {
            addBox('trim', edgeX - 1.88, 1.87, edgeZ, 0.09, 2.65, 0.2, frameColor);
            addBox('trim', edgeX + 1.88, 1.87, edgeZ, 0.09, 2.65, 0.2, frameColor);
            addBox('trim', edgeX, 1.95, edgeZ, CELL_SIZE - 0.18, 0.08, 0.19, 0x9ba88d);
          } else {
            addBox('trim', edgeX, 1.87, edgeZ - 1.88, 0.2, 2.65, 0.09, frameColor);
            addBox('trim', edgeX, 1.87, edgeZ + 1.88, 0.2, 2.65, 0.09, frameColor);
            addBox('trim', edgeX, 1.95, edgeZ, 0.19, 0.08, CELL_SIZE - 0.18, 0x9ba88d);
          }
        } else {
          addBox('wall', edgeX, 1.72, edgeZ, wallWidth, 3.44, wallDepth, wallColor, true);
          addBox('trim', edgeX, 0.17, edgeZ, wallWidth, 0.2, wallDepth, 0x333d3a);
          addBox('trim', edgeX, 3.32, edgeZ, wallWidth, 0.1, wallDepth, hall ? 0x67716a : 0x9a9c83);
        }
      }
    }
  }

  // Workstations: dark wood desks, monitors and swivel chairs. There is always an open aisle through each wing.
  const addDesk = (x: number, z: number, accent = 0x53635e) => {
    const wood = 0x665541;
    addBox('furniture', x, 0.78, z, 2.0, 0.16, 1.08, wood, true);
    addBox('furniture', x - 0.82, 0.37, z - 0.37, 0.12, 0.72, 0.12, 0x343b3a, true);
    addBox('furniture', x + 0.82, 0.37, z - 0.37, 0.12, 0.72, 0.12, 0x343b3a, true);
    addBox('furniture', x - 0.82, 0.37, z + 0.37, 0.12, 0.72, 0.12, 0x343b3a, true);
    addBox('furniture', x + 0.82, 0.37, z + 0.37, 0.12, 0.72, 0.12, 0x343b3a, true);
    addBox('furniture', x, 0.91, z - 0.22, 0.76, 0.055, 0.06, 0x7d8876);
    addBox('furniture', x, 1.12, z - 0.29, 0.69, 0.42, 0.1, 0x152120);
    addBox('glow', x, 1.12, z - 0.232, 0.54, 0.29, 0.025, accent);
    addBox('furniture', x, 0.85, z + 0.31, 0.55, 0.035, 0.22, 0x2b3230);
    const chairZ = z + 1.12;
    addBox('furniture', x, 0.48, chairZ, 0.72, 0.15, 0.72, 0x3b4642, true);
    addBox('furniture', x, 0.84, chairZ + 0.34, 0.72, 0.58, 0.12, 0x34413e, true);
    addBox('furniture', x, 0.19, chairZ, 0.58, 0.1, 0.58, 0x242c2b, true);
  };

  ROOMS.forEach((room, roomIndex) => {
    if (room.kind === 'reception' || room.kind === 'stairs') return;
    const accent = room.kind === 'server' ? 0x2ca78c : room.kind === 'meeting' ? 0x4d8b7b : 0x71855c;
    const xs = [room.x0 + 2, room.x0 + 6, room.x0 + 10];
    const zs = [room.z0 + 2, room.z0 + 4];
    for (let row = 0; row < zs.length; row += 1) {
      for (let column = 0; column < xs.length; column += 1) {
        if (room.kind === 'meeting' && column === 1) continue;
        const tile = cellToWorld(xs[column], zs[row]);
        addDesk(tile.x, tile.z, accent);
      }
    }
    const cabinetCell = cellToWorld(room.x0 + 1, room.z0 + 1);
    addBox('furniture', cabinetCell.x, 1.0, cabinetCell.z, 0.72, 1.9, 0.88, roomIndex % 2 ? 0x4e5650 : 0x5d5446, true);
    for (let shelf = 0; shelf < 3; shelf += 1) {
      addBox('trim', cabinetCell.x + 0.38, 0.54 + shelf * 0.42, cabinetCell.z + 0.15, 0.035, 0.045, 0.48, 0x8f967e);
    }
  });

  // Frosted cubicle/glass dividers create office pods without closing the connected routes.
  for (const [cellX, cellZ] of [[24, 9], [26, 11], [7, 9], [10, 18], [22, 17]] as const) {
    const partition = cellToWorld(cellX, cellZ);
    addBox('glass', partition.x, 1.48, partition.z, 0.12, 2.26, 3.1, 0x74a79d, true);
    addBox('trim', partition.x, 2.64, partition.z, 0.17, 0.09, 3.18, 0x394943);
    addBox('trim', partition.x, 0.33, partition.z, 0.15, 0.08, 3.16, 0x53645c);
  }

  // Meeting room centerpiece, low seating, printer banks, plants and the abandoned reception desk.
  const meetingCenter = cellToWorld(7, 3);
  addBox('furniture', meetingCenter.x, 0.76, meetingCenter.z, 5.4, 0.18, 1.7, 0x514b3d, true);
  for (let i = 0; i < 6; i += 1) {
    const x = meetingCenter.x - 2.35 + i * 0.94;
    addBox('furniture', x, 0.45, meetingCenter.z - 1.38, 0.65, 0.12, 0.72, 0x3d4842, true);
    addBox('furniture', x, 0.45, meetingCenter.z + 1.38, 0.65, 0.12, 0.72, 0x3d4842, true);
  }
  const reception = cellToWorld(7, 24);
  addBox('furniture', reception.x, 0.66, reception.z - 1.25, 5.8, 1.25, 1.2, 0x594c3b, true);
  addBox('furniture', reception.x + 0.65, 1.36, reception.z - 1.48, 0.82, 0.52, 0.12, 0x111c1d);
  addBox('glow', reception.x + 0.65, 1.36, reception.z - 1.42, 0.67, 0.36, 0.025, 0x2b8171);
  for (let i = 0; i < 3; i += 1) {
    addBox('furniture', reception.x - 2.8 + i * 1.0, 0.28, reception.z + 1.3, 0.86, 0.42, 0.86, 0x6d5d4c, true);
  }

  const addPlant = (x: number, z: number) => {
    addBox('furniture', x, 0.24, z, 0.62, 0.48, 0.62, 0x544b3f, true);
    addBox('furniture', x, 0.93, z, 0.19, 1.02, 0.19, 0x334c3e);
    addBox('furniture', x - 0.24, 1.12, z + 0.06, 0.52, 0.18, 0.18, 0x3d6b4a);
    addBox('furniture', x + 0.18, 1.28, z - 0.11, 0.16, 0.52, 0.16, 0x3f7550);
    addBox('furniture', x + 0.04, 1.5, z + 0.16, 0.38, 0.18, 0.22, 0x477b52);
  };
  for (const [cellX, cellZ] of [[12, 2], [12, 5], [29, 2], [29, 12], [2, 18], [29, 18], [2, 25], [19, 25]] as const) {
    const plant = cellToWorld(cellX, cellZ);
    addPlant(plant.x, plant.z);
  }

  for (const [cellX, cellZ] of [[24, 10], [27, 11], [22, 17], [26, 18]] as const) {
    const cabinet = cellToWorld(cellX, cellZ);
    addBox('furniture', cabinet.x, 0.82, cabinet.z, 1.25, 1.55, 0.85, 0x46524e, true);
    addBox('trim', cabinet.x - 0.28, 0.88, cabinet.z - 0.44, 0.06, 0.12, 0.04, 0xb3a886);
    addBox('trim', cabinet.x + 0.28, 0.88, cabinet.z - 0.44, 0.06, 0.12, 0.04, 0xb3a886);
  }

  // A decorative stairwell and emergency door in the far wing; the route stays open around them.
  const stairBase = cellToWorld(27, 24);
  for (let step = 0; step < 7; step += 1) {
    const stairZ = stairBase.z - 2.25 + step * 0.62;
    const stairY = 0.13 + step * 0.22;
    addBox('furniture', stairBase.x, stairY, stairZ, 3.2, 0.24 + step * 0.04, 0.68, 0x59605a, true);
    addBox('trim', stairBase.x - 1.52, stairY + 0.29, stairZ, 0.09, 0.7, 0.09, 0x687065);
    addBox('trim', stairBase.x + 1.52, stairY + 0.29, stairZ, 0.09, 0.7, 0.09, 0x687065);
  }
  const exitCenter = cellToWorld(29, 25);
  const eastWallX = cellToWorld(30, 25).x + CELL_SIZE / 2;
  addBox('trim', eastWallX - 0.02, 1.48, exitCenter.z, 0.25, 2.85, 2.0, 0x2d3936, true);
  addBox('furniture', eastWallX - 0.16, 1.43, exitCenter.z, 0.18, 2.52, 1.58, 0x35564d, true);
  addBox('glow', eastWallX - 0.04, 2.79, exitCenter.z, 0.05, 0.18, 0.66, 0xb34139);
  addBox('trim', eastWallX - 0.05, 1.54, exitCenter.z - 0.55, 0.05, 0.08, 0.07, 0xc7b58b);

  // Two elevator doors at the north end of the central hall.
  const elevatorZ = cellToWorld(15, 1).z - CELL_SIZE / 2 + 0.05;
  for (const elevatorX of [-2, 2]) {
    addBox('trim', elevatorX, 1.48, elevatorZ, 1.86, 2.9, 0.3, 0x232b2c, true);
    addBox('furniture', elevatorX, 1.4, elevatorZ + 0.18, 1.42, 2.52, 0.14, 0x59615b, true);
    addBox('trim', elevatorX, 1.42, elevatorZ + 0.1, 0.035, 2.25, 0.035, 0x9eaa9b);
    addBox('glow', elevatorX, 2.98, elevatorZ + 0.25, 0.28, 0.12, 0.06, 0xa83e37);
  }

  // Dense, softly lit city blocks outside the windows. Warm/cool facade lights give each side depth at night.
  const skylineColors = [0x222f34, 0x2d3b40, 0x384542, 0x26363b];
  const windowColors = [0x9b936d, 0x6d8a88, 0x526b65, 0xc2a36e];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i += 1) {
      const width = 8 + (i % 4) * 1.65;
      const depth = 7.5 + (i % 3) * 0.8;
      const height = 10 + ((i * 13) % 17);
      const x = side * (70 + (i % 3) * 8.2);
      const z = -58 + i * 6.7;
      const centerY = height / 2 - 1.2;
      addBox('skyline', x, centerY, z, width, height, depth, skylineColors[i % skylineColors.length]);
      const facadeX = x - side * (width / 2 + 0.04);
      const rows = Math.max(4, Math.floor(height / 2.4));
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          if ((i + row * 2 + column) % 5 === 0) continue;
          const y = 0.45 + row * (height - 2.2) / rows;
          const windowZ = z - depth * 0.3 + column * depth * 0.3;
          addBox('skyline', facadeX, y, windowZ, 0.055, 0.28, 0.42, windowColors[(i + row + column) % windowColors.length]);
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i += 1) {
      const width = 8 + (i % 3) * 2.3;
      const depth = 7 + (i % 4) * 1.1;
      const height = 9 + ((i * 7) % 19);
      const x = -59 + i * 7.8;
      const z = side * (60 + (i % 2) * 8.5);
      const centerY = height / 2 - 1.2;
      addBox('skyline', x, centerY, z, width, height, depth, skylineColors[(i + 1) % skylineColors.length]);
      const facadeZ = z - side * (depth / 2 + 0.04);
      const rows = Math.max(4, Math.floor(height / 2.4));
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          if ((i + row + column * 2) % 5 === 0) continue;
          const y = 0.45 + row * (height - 2.2) / rows;
          const windowX = x - width * 0.3 + column * width * 0.3;
          addBox('skyline', windowX, y, facadeZ, 0.42, 0.28, 0.055, windowColors[(i + row + column + 1) % windowColors.length]);
        }
      }
    }
  }

  // Emergency wayfinding panels and small wall-mounted electrical boxes.
  for (const z of [7, 14, 21]) {
    const point = cellToWorld(15, z);
    addBox('glow', point.x + 2.8, 2.84, point.z, 0.08, 0.34, 1.12, 0x2b8b72);
    addBox('furniture', point.x - 5.0, 2.55, point.z + 0.3, 0.22, 0.55, 0.38, 0x5b4740);
  }

  // Compute a lightweight navigation mask from the same solid boxes used by player/enemy collision.
  const blocked = new Uint8Array(walkable.length);
  const navPadding = 0.76;
  for (let z = 1; z < OFFICE_HEIGHT - 1; z += 1) {
    for (let x = 1; x < OFFICE_WIDTH - 1; x += 1) {
      const id = cellIndex(x, z);
      if (!walkable[id]) continue;
      const point = cellToWorld(x, z);
      blocked[id] = colliders.some((collider) => {
        const dx = Math.max(collider.minX - point.x, 0, point.x - collider.maxX);
        const dz = Math.max(collider.minZ - point.z, 0, point.z - collider.maxZ);
        return dx * dx + dz * dz < navPadding * navPadding;
      }) ? 1 : 0;
    }
  }

  // A* edges use the same swept-radius clearance as the enemy collider. This prevents
  // a valid-looking center-to-center grid step from clipping through a thin prop.
  const canTraverse = (from: GridPoint, to: GridPoint) => {
    if (Math.abs(from.x - to.x) + Math.abs(from.z - to.z) !== 1) return false;
    const start = cellToWorld(from.x, from.z);
    const end = cellToWorld(to.x, to.z);
    return !colliders.some((collider) => {
      if (from.z === to.z) {
        const minX = Math.min(start.x, end.x) - ENEMY_COLLISION_RADIUS;
        const maxX = Math.max(start.x, end.x) + ENEMY_COLLISION_RADIUS;
        return maxX > collider.minX && minX < collider.maxX
          && start.z + ENEMY_COLLISION_RADIUS > collider.minZ
          && start.z - ENEMY_COLLISION_RADIUS < collider.maxZ;
      }
      const minZ = Math.min(start.z, end.z) - ENEMY_COLLISION_RADIUS;
      const maxZ = Math.max(start.z, end.z) + ENEMY_COLLISION_RADIUS;
      return start.x + ENEMY_COLLISION_RADIUS > collider.minX
        && start.x - ENEMY_COLLISION_RADIUS < collider.maxX
        && maxZ > collider.minZ
        && minZ < collider.maxZ;
    });
  };

  // Spawn in a broad corridor. The pursuer starts in the north wing and has to path through the building.
  const playerSpawn = cellToWorld(15, 20);
  const enemySpawn = cellToWorld(15, 5);

  return {
    width: OFFICE_WIDTH,
    height: OFFICE_HEIGHT,
    walkable,
    blocked,
    canTraverse,
    cellSize: CELL_SIZE,
    boxes,
    colliders,
    floorTiles,
    lightPoints,
    playerSpawn,
    enemySpawn,
  };
}
