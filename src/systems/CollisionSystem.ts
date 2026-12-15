import type { Collider } from './OfficeMap';

function overlapsOnZ(z: number, radius: number, collider: Collider) {
  return z + radius > collider.minZ && z - radius < collider.maxZ;
}

function overlapsOnX(x: number, radius: number, collider: Collider) {
  return x + radius > collider.minX && x - radius < collider.maxX;
}

function resolveX(x: number, z: number, radius: number, collider: Collider, direction: number, originX: number) {
  if (!overlapsOnZ(z, radius, collider)) return x;
  if (direction > 0 && originX + radius <= collider.minX && x + radius > collider.minX) return Math.min(x, collider.minX - radius);
  if (direction < 0 && originX - radius >= collider.maxX && x - radius < collider.maxX) return Math.max(x, collider.maxX + radius);
  if (!overlapsOnX(x, radius, collider)) return x;
  if (direction > 0) return collider.minX - radius;
  if (direction < 0) return collider.maxX + radius;
  return Math.abs(x - collider.minX) < Math.abs(x - collider.maxX)
    ? collider.minX - radius
    : collider.maxX + radius;
}

function resolveZ(x: number, z: number, radius: number, collider: Collider, direction: number, originZ: number) {
  if (!overlapsOnX(x, radius, collider)) return z;
  if (direction > 0 && originZ + radius <= collider.minZ && z + radius > collider.minZ) return Math.min(z, collider.minZ - radius);
  if (direction < 0 && originZ - radius >= collider.maxZ && z - radius < collider.maxZ) return Math.max(z, collider.maxZ + radius);
  if (!overlapsOnZ(z, radius, collider)) return z;
  if (direction > 0) return collider.minZ - radius;
  if (direction < 0) return collider.maxZ + radius;
  return Math.abs(z - collider.minZ) < Math.abs(z - collider.maxZ)
    ? collider.minZ - radius
    : collider.maxZ + radius;
}

/** Axis-separated circle-vs-AABB resolution. It preserves sliding along office furniture and wall faces. */
export function moveWithCollisions(
  x: number,
  z: number,
  deltaX: number,
  deltaZ: number,
  radius: number,
  colliders: readonly Collider[],
  feetY = 0,
) {
  const activeColliders = feetY > 0 ? colliders.filter((collider) => feetY < collider.maxY + 0.05) : colliders;
  const directionX = Math.sign(deltaX);
  let nextX = x + deltaX;
  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const collider of activeColliders) {
      const resolved = resolveX(nextX, z, radius, collider, directionX, x);
      if (resolved !== nextX) {
        nextX = resolved;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const directionZ = Math.sign(deltaZ);
  let nextZ = z + deltaZ;
  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const collider of activeColliders) {
      const resolved = resolveZ(nextX, nextZ, radius, collider, directionZ, z);
      if (resolved !== nextZ) {
        nextZ = resolved;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return { x: nextX, z: nextZ };
}

export function circleOverlapsBox(x: number, z: number, radius: number, collider: Collider) {
  const nearestX = Math.max(collider.minX, Math.min(x, collider.maxX));
  const nearestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
  const dx = x - nearestX;
  const dz = z - nearestZ;
  return dx * dx + dz * dz < radius * radius;
}
