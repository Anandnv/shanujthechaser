import { moveWithCollisions } from './CollisionSystem';
import { cellToWorld, ENEMY_COLLISION_RADIUS, worldToCell, type OfficeMap } from './OfficeMap';
import { findPath } from './Pathfinding';

export type Difficulty = 'normal' | 'hard' | 'nightmare';
export type RunStatus = 'playing' | 'scare' | 'ended';

export interface GameInput {
  moveX: number;
  moveY: number;
  sprint: boolean;
  jump: boolean;
  lookX: number;
  lookY: number;
  lookSensitivity: number;
}

export interface PlayerState {
  x: number;
  z: number;
  feetY: number;
  verticalVelocity: number;
  velocityX: number;
  velocityZ: number;
  yaw: number;
  pitch: number;
  stamina: number;
  bobPhase: number;
  moving: boolean;
}

export interface EnemyState {
  x: number;
  z: number;
  bobPhase: number;
  path: Array<{ x: number; z: number }>;
  waypoint: number;
  repathTimer: number;
  targetCell: string;
  speed: number;
}

export interface GameState {
  status: RunStatus;
  elapsed: number;
  scareTime: number;
  player: PlayerState;
  enemy: EnemyState;
  proximity: number;
  distance: number;
  lastFootstepDistance: number;
}

export interface DifficultyRules {
  label: string;
  enemySpeed: number;
  farBoost: number;
  timeBoost: number;
  staminaDrain: number;
  staminaRecovery: number;
}

export const DIFFICULTY_RULES: Record<Difficulty, DifficultyRules> = {
  normal: {
    label: 'Normal',
    enemySpeed: 3.45,
    farBoost: 0.008,
    timeBoost: 0.0028,
    staminaDrain: 26,
    staminaRecovery: 18,
  },
  hard: {
    label: 'Hard',
    enemySpeed: 4.15,
    farBoost: 0.011,
    timeBoost: 0.0042,
    staminaDrain: 29,
    staminaRecovery: 17,
  },
  nightmare: {
    label: 'Nightmare',
    enemySpeed: 4.95,
    farBoost: 0.013,
    timeBoost: 0.0056,
    staminaDrain: 31,
    staminaRecovery: 16,
  },
};

export const createEmptyInput = (): GameInput => ({
  moveX: 0,
  moveY: 0,
  sprint: false,
  jump: false,
  lookX: 0,
  lookY: 0,
  lookSensitivity: 0.0022,
});

export function createGameState(map: OfficeMap): GameState {
  return {
    status: 'playing',
    elapsed: 0,
    scareTime: 0,
    player: {
      x: map.playerSpawn.x,
      z: map.playerSpawn.z,
      feetY: 0,
      verticalVelocity: 0,
      velocityX: 0,
      velocityZ: 0,
      yaw: 0,
      pitch: 0,
      stamina: 100,
      bobPhase: 0,
      moving: false,
    },
    enemy: {
      x: map.enemySpawn.x,
      z: map.enemySpawn.z,
      bobPhase: 0,
      path: [],
      waypoint: 0,
      repathTimer: 0,
      targetCell: '',
      speed: DIFFICULTY_RULES.normal.enemySpeed,
    },
    proximity: 0,
    distance: Math.hypot(map.playerSpawn.x - map.enemySpawn.x, map.playerSpawn.z - map.enemySpawn.z),
    lastFootstepDistance: 0,
  };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

export function updateGame(state: GameState, map: OfficeMap, input: GameInput, difficulty: Difficulty, delta: number) {
  const dt = Math.min(delta, 0.05);
  if (state.status === 'scare') {
    state.scareTime += dt;
    return { caught: false, footstep: false };
  }
  if (state.status !== 'playing') return { caught: false, footstep: false };

  state.elapsed += dt;
  const player = state.player;
  const enemy = state.enemy;
  const rules = DIFFICULTY_RULES[difficulty];

  // Mouse hardware can deliver uneven bursts between frames; ease those pixel deltas
  // over a few frames while preserving their total rotation to avoid both snaps and drift.
  const lookResponse = 1 - Math.exp(-dt / 0.012);
  const appliedLookX = input.lookX * lookResponse;
  const appliedLookY = input.lookY * lookResponse;
  input.lookX -= appliedLookX;
  input.lookY -= appliedLookY;
  player.yaw += appliedLookX * input.lookSensitivity;
  player.pitch = clamp(player.pitch - appliedLookY * input.lookSensitivity, -1.22, 1.22);

  const inputLength = Math.hypot(input.moveX, input.moveY);
  const normalizedX = inputLength > 1 ? input.moveX / inputLength : input.moveX;
  const normalizedY = inputLength > 1 ? input.moveY / inputLength : input.moveY;
  const isMoving = inputLength > 0.08;
  const sprinting = input.sprint && isMoving && player.stamina > 0;
  if (sprinting) player.stamina = Math.max(0, player.stamina - rules.staminaDrain * dt);
  else player.stamina = Math.min(100, player.stamina + rules.staminaRecovery * dt);

  const walkSpeed = 4.35;
  const moveSpeed = sprinting ? 7.2 : walkSpeed;
  const forwardX = Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw);
  const rightZ = Math.sin(player.yaw);
  const targetX = (forwardX * normalizedY + rightX * normalizedX) * moveSpeed;
  const targetZ = (forwardZ * normalizedY + rightZ * normalizedX) * moveSpeed;
  const acceleration = isMoving ? 11.5 : 8.0;
  player.velocityX = lerp(player.velocityX, targetX, Math.min(1, acceleration * dt));
  player.velocityZ = lerp(player.velocityZ, targetZ, Math.min(1, acceleration * dt));

  if (input.jump && player.feetY <= 0.001) player.verticalVelocity = 5.6;
  input.jump = false;
  player.verticalVelocity -= 17.5 * dt;
  player.feetY = Math.max(0, player.feetY + player.verticalVelocity * dt);
  if (player.feetY === 0) player.verticalVelocity = 0;

  const oldX = player.x;
  const oldZ = player.z;
  const playerMove = moveWithCollisions(
    player.x,
    player.z,
    player.velocityX * dt,
    player.velocityZ * dt,
    0.34,
    map.colliders,
    player.feetY,
  );
  player.x = playerMove.x;
  player.z = playerMove.z;
  const movedDistance = Math.hypot(player.x - oldX, player.z - oldZ);
  player.moving = movedDistance > 0.01;
  if (player.moving) player.bobPhase += movedDistance * (sprinting ? 2.25 : 1.7);
  const footstep = player.moving && movedDistance > 0 && (state.lastFootstepDistance += movedDistance) > 1.65;
  if (footstep) state.lastFootstepDistance = 0;

  const playerCell = worldToCell(player.x, player.z);
  const enemyCell = worldToCell(enemy.x, enemy.z);
  const nextTargetCell = `${playerCell.x}:${playerCell.z}`;
  enemy.repathTimer -= dt;
  if (enemy.repathTimer <= 0 || nextTargetCell !== enemy.targetCell || enemy.path.length === 0) {
    enemy.path = findPath(map, enemyCell, playerCell);
    enemy.waypoint = Math.min(1, Math.max(0, enemy.path.length - 1));
    enemy.targetCell = nextTargetCell;
    enemy.repathTimer = 0.38;
  }

  const distanceToPlayer = Math.hypot(player.x - enemy.x, player.z - enemy.z);
  const farBoost = Math.min(Math.max(distanceToPlayer - 7, 0) * rules.farBoost, 0.8);
  const timeBoost = Math.min(state.elapsed * rules.timeBoost, 1.0);
  enemy.speed = rules.enemySpeed + farBoost + timeBoost;
  enemy.bobPhase += dt * (5.4 + enemy.speed * 0.22);

  let targetXWorld = player.x;
  let targetZWorld = player.z;
  if (enemy.path.length > 0 && enemy.waypoint < enemy.path.length) {
    const next = cellToWorld(enemy.path[enemy.waypoint].x, enemy.path[enemy.waypoint].z);
    targetXWorld = next.x;
    targetZWorld = next.z;
    if (Math.hypot(targetXWorld - enemy.x, targetZWorld - enemy.z) < 0.65) {
      enemy.waypoint += 1;
      if (enemy.waypoint < enemy.path.length) {
        const waypoint = cellToWorld(enemy.path[enemy.waypoint].x, enemy.path[enemy.waypoint].z);
        targetXWorld = waypoint.x;
        targetZWorld = waypoint.z;
      } else {
        targetXWorld = player.x;
        targetZWorld = player.z;
      }
    }
  }

  const enemyDirectionX = targetXWorld - enemy.x;
  const enemyDirectionZ = targetZWorld - enemy.z;
  const enemyDirectionLength = Math.hypot(enemyDirectionX, enemyDirectionZ);
  if (enemyDirectionLength > 0.001) {
    const enemyMove = moveWithCollisions(
      enemy.x,
      enemy.z,
      (enemyDirectionX / enemyDirectionLength) * enemy.speed * dt,
      (enemyDirectionZ / enemyDirectionLength) * enemy.speed * dt,
      ENEMY_COLLISION_RADIUS,
      map.colliders,
    );
    enemy.x = enemyMove.x;
    enemy.z = enemyMove.z;
  }

  state.distance = Math.hypot(player.x - enemy.x, player.z - enemy.z);
  state.proximity = clamp(1 - state.distance / 27, 0, 1);
  if (state.distance < 1.05) {
    state.status = 'scare';
    state.scareTime = 0;
    return { caught: true, footstep };
  }
  return { caught: false, footstep };
}

export function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}
