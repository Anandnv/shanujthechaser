import assert from 'node:assert/strict';
import { circleOverlapsBox, moveWithCollisions } from '../src/systems/CollisionSystem';
import { AudioManager, CHANT_RANGE, getChantGain, getChantRepeatDelay, TAUNT_RANGE } from '../src/systems/AudioManager';
import { createGameState, createEmptyInput, updateGame } from '../src/systems/GameManager';
import { cellToWorld, createOfficeMap, worldToCell } from '../src/systems/OfficeMap';
import { findPath } from '../src/systems/Pathfinding';

const map = createOfficeMap();
const skylineBoxes = map.boxes.filter((box) => box.layer === 'skyline');
assert(skylineBoxes.length > 500, 'the office windows should look onto a dense, lit city skyline');
const start = worldToCell(map.enemySpawn.x, map.enemySpawn.z);
const goal = worldToCell(map.playerSpawn.x, map.playerSpawn.z);
const route = findPath(map, start, goal);
assert(route.length > 12, `expected a connected office route, got ${route.length} cells`);
for (const cell of route) {
  const index = cell.z * map.width + cell.x;
  assert.equal(map.walkable[index], 1, 'route must stay on walkable tiles');
  assert.equal(map.blocked[index], 0, 'route must avoid marked furniture');
}
const wingRoute = findPath(map, start, { x: 24, z: 9 });
assert(wingRoute.length > Math.abs(start.x - 24) + Math.abs(start.z - 9), 'A* should detour around a glass partition / furniture in an office wing');
assert(wingRoute.every((cell) => map.blocked[cell.z * map.width + cell.x] === 0), 'wing route must avoid solid cells');
assert(route.slice(1).every((cell, index) => map.canTraverse(route[index], cell)), 'every enemy route edge must clear the swept collision radius');

const edgeAwareGrid = {
  width: 3,
  height: 2,
  walkable: new Uint8Array(6).fill(1),
  blocked: new Uint8Array(6),
  canTraverse: (from: { x: number; z: number }, to: { x: number; z: number }) => !(from.x === 0 && from.z === 0 && to.x === 1 && to.z === 0)
    && !(from.x === 1 && from.z === 0 && to.x === 0 && to.z === 0),
};
const edgeDetour = findPath(edgeAwareGrid, { x: 0, z: 0 }, { x: 2, z: 0 });
assert.equal(edgeDetour.length, 5, 'A* should detour around a blocked physical edge even when both endpoint cells are open');
assert(edgeDetour.slice(1).every((cell, index) => edgeAwareGrid.canTraverse(edgeDetour[index], cell)), 'A* must only return traversable edges');

const northWallTest = moveWithCollisions(map.playerSpawn.x, map.playerSpawn.z, 0, -180, 0.34, map.colliders);
assert(northWallTest.z < map.playerSpawn.z - 20, 'player should be able to move down the corridor');
assert(northWallTest.z > -60, 'player should stop at the north wall/elevator instead of passing through');

const movementState = createGameState(map);
const movementInput = createEmptyInput();
movementInput.moveY = 1;
movementInput.sprint = true;
movementInput.jump = true;
let airborne = false;
for (let i = 0; i < 12; i += 1) {
  updateGame(movementState, map, movementInput, 'normal', 1 / 60);
  airborne ||= movementState.player.feetY > 0;
}
assert(airborne, 'jump input should apply gravity and move the player upward');
assert(movementState.player.z < map.playerSpawn.z - 0.1, 'forward input should move the player');
assert(movementState.player.stamina < 100, 'sprinting should drain stamina');

movementInput.moveY = 0;
movementInput.sprint = false;
for (let i = 0; i < 90; i += 1) updateGame(movementState, map, movementInput, 'normal', 1 / 60);
assert(movementState.player.stamina > 70, 'stamina should recover when not sprinting');

const mouseLookState = createGameState(map);
const mouseLookInput = createEmptyInput();
mouseLookInput.lookX = 120;
mouseLookInput.lookY = 30;
updateGame(mouseLookState, map, mouseLookInput, 'normal', 1 / 60);
const firstLookStep = mouseLookState.player.yaw;
assert(firstLookStep > 0 && firstLookStep < 120 * mouseLookInput.lookSensitivity, 'mouse-look bursts should be eased over frames');
assert(mouseLookInput.lookX > 0, 'unapplied mouse delta should remain queued instead of being lost');
for (let frame = 0; frame < 10; frame += 1) updateGame(mouseLookState, map, mouseLookInput, 'normal', 1 / 60);
assert(Math.abs(mouseLookState.player.yaw - 120 * mouseLookInput.lookSensitivity) < 0.001, 'smoothed mouse-look should preserve total horizontal rotation');
assert(Math.abs(mouseLookState.player.pitch + 30 * mouseLookInput.lookSensitivity) < 0.001, 'smoothed mouse-look should preserve total vertical rotation');

const distantChantGain = getChantGain(CHANT_RANGE);
const nearChantGain = getChantGain(TAUNT_RANGE + 0.1);
assert(CHANT_RANGE > TAUNT_RANGE, 'the repeated chant should be heard before the close-range taunt');
assert(nearChantGain > distantChantGain, 'the chant should get louder as the pursuer approaches');
assert(getChantRepeatDelay(TAUNT_RANGE + 0.1) < getChantRepeatDelay(CHANT_RANGE), 'the chant should repeat more frequently at closer range');
assert(getChantGain(CHANT_RANGE + 20) === distantChantGain, 'chant gain should remain safely clamped outside its audible range');

const chaseState = createGameState(map);
const stillInput = createEmptyInput();
let caught = false;
for (let i = 0; i < 60 * 50; i += 1) {
  const previousX = chaseState.enemy.x;
  const previousZ = chaseState.enemy.z;
  updateGame(chaseState, map, stillInput, 'normal', 1 / 60);
  assert(Number.isFinite(chaseState.enemy.x) && Number.isFinite(chaseState.enemy.z), 'enemy coordinates must remain finite');
  const enemyStep = Math.hypot(chaseState.enemy.x - previousX, chaseState.enemy.z - previousZ);
  assert(enemyStep <= chaseState.enemy.speed / 60 + 0.025, 'enemy should move along its route without teleporting');
  assert(!map.colliders.some((collider) => circleOverlapsBox(chaseState.enemy.x, chaseState.enemy.z, 0.42, collider)), 'enemy must not pass through walls or solid furniture');
  if (chaseState.status === 'scare') {
    caught = true;
    break;
  }
}
assert(caught, 'the enemy should path to a stationary player and trigger the catch sequence');
assert(chaseState.elapsed > 0, 'survival timer should advance');
const hardTimes: number[] = [];
for (const difficulty of ['hard', 'nightmare'] as const) {
  const harderRun = createGameState(map);
  const harderInput = createEmptyInput();
  for (let i = 0; i < 60 * 35 && harderRun.status === 'playing'; i += 1) {
    updateGame(harderRun, map, harderInput, difficulty, 1 / 60);
  }
  assert.equal(harderRun.status, 'scare', `${difficulty} should still trigger the catch sequence`);
  hardTimes.push(harderRun.elapsed);
}
assert(hardTimes[0] < chaseState.elapsed && hardTimes[1] < hardTimes[0], 'higher difficulty should catch a stationary player sooner');

// Regression targets from the north, east, and lower office wings where the pursuer used to snag on props.
for (const [x, z] of [[5, 3], [8, 10], [5, 17], [12, 11]] as const) {
  const target = cellToWorld(x, z);
  const targetState = createGameState(map);
  const targetInput = createEmptyInput();
  targetState.player.x = target.x;
  targetState.player.z = target.z;
  for (let frame = 0; frame < 60 * 40 && targetState.status === 'playing'; frame += 1) {
    updateGame(targetState, map, targetInput, 'normal', 1 / 60);
  }
  assert.equal(targetState.status, 'scare', `enemy must navigate to stationary player at office cell ${x},${z}`);
  assert(targetState.elapsed < 40, `enemy should reach office cell ${x},${z} without stalling`);
}

const resetState = createGameState(map);
assert.equal(resetState.status, 'playing');
assert.equal(resetState.elapsed, 0);
assert.equal(resetState.player.stamina, 100);
assert.equal(resetState.player.x, map.playerSpawn.x);
assert.equal(resetState.enemy.x, map.enemySpawn.x);

const occupied = map.colliders.find((collider) => circleOverlapsBox(collider.minX, collider.minZ, 0.5, collider));
assert(occupied, 'the office should provide collision geometry for walls and props');

async function verifyVoicePlayback() {
  class MockAudio {
    static instances: MockAudio[] = [];
    src: string;
    volume = 1;
    currentTime = 0;
    paused = true;
    ended = false;
    preload = 'auto';
    playCount = 0;
    onended: ((event: Event) => void) | null = null;
    onerror: ((event: Event) => void) | null = null;

    constructor(src: string) {
      this.src = src;
      MockAudio.instances.push(this);
    }

    load() {}
    pause() { this.paused = true; }
    play() {
      this.playCount += 1;
      this.paused = false;
      this.ended = false;
      return Promise.resolve();
    }
  }

  const globals = globalThis as unknown as Record<string, unknown>;
  const originalAudio = globals.Audio;
  const originalWindow = globals.window;
  const scheduled = new Map<number, { callback: () => void; delay: number }>();
  let nextTimer = 0;
  globals.Audio = MockAudio;
  globals.window = {
    setTimeout: (callback: () => void, delay = 0) => {
      const id = ++nextTimer;
      scheduled.set(id, { callback, delay });
      return id;
    },
    clearTimeout: (id: number) => scheduled.delete(id),
  };

  const audio = new AudioManager();
  try {
    audio.setPaused(false);
    const player = { x: 0, y: 0, z: 0, yaw: 0 };
    audio.update(player, { x: 20, z: 0 }, 20, 1 / 60);
    const chant = MockAudio.instances.find((item) => item.src.endsWith('photo-ayakku.mp3'));
    assert(chant, 'the chaser should load the repeated Malayalam chant in range');
    assert.equal(chant.playCount, 1, 'the first chant should start as soon as the chaser enters range');
    const farVolume = chant.volume;

    await Promise.resolve();
    audio.update(player, { x: 8, z: 0 }, 8, 1 / 60);
    assert(chant.volume > farVolume, 'the active chant volume should rise while the chaser approaches');
    const firstEchoTimer = [...scheduled.entries()].find(([, timer]) => timer.delay === 180);
    assert(firstEchoTimer, 'a delayed hall-echo layer should be scheduled for each chant');
    scheduled.delete(firstEchoTimer[0]);
    firstEchoTimer[1].callback();
    const firstEcho = MockAudio.instances.find((item) => item !== chant && item.src.endsWith('photo-ayakku.mp3'));
    assert.equal(firstEcho?.playCount, 1, 'a quieter delayed copy should play as a hall echo');
    assert(firstEcho && firstEcho.volume < chant.volume, 'the echo should trail the main voice at a lower level');
    chant.ended = true;
    chant.paused = true;
    chant.onended?.(new Event('ended'));
    assert([...scheduled.values()].some(({ delay }) => Math.abs(delay - getChantRepeatDelay(8) * 1000) < 1), 'the next chant should use the closer-range repeat delay');

    audio.update(player, { x: 4, z: 0 }, 4, 1 / 60);
    const closeTaunt = MockAudio.instances.find((item) => item.src.endsWith('chaser-taunt.mp3'));
    assert.equal(chant.paused, true, 'the chant and its pending echoes should stop at close range');
    assert.equal(closeTaunt?.playCount, 1, 'the close-range Malayalam taunt should take over');
    assert.equal(scheduled.size, 0, 'close-range takeover should clear pending chant and echo timers');

    await Promise.resolve();
    audio.update(player, { x: 4, z: 0 }, 4, 1 / 60);
    assert.equal(closeTaunt?.playCount, 1, 'the close-range taunt should only play once per run');
    audio.setPaused(true);
    assert.equal(scheduled.size, 0, 'pausing should clean up voice timers');
  } finally {
    audio.dispose();
    if (originalAudio === undefined) delete globals.Audio;
    else globals.Audio = originalAudio;
    if (originalWindow === undefined) delete globals.window;
    else globals.window = originalWindow;
  }
}

await verifyVoicePlayback();
console.log(`Smoke checks passed: ${map.boxes.length} scene boxes, ${map.colliders.length} solid colliders, ${route.length}-tile route, AI catch at ${chaseState.elapsed.toFixed(1)}s.`);
