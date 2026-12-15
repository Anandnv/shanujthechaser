import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import type { AudioManager } from '../systems/AudioManager';
import type { OfficeMap } from '../systems/OfficeMap';
import { updateGame, type Difficulty, type GameInput, type GameState } from '../systems/GameManager';

export interface Telemetry {
  elapsed: number;
  stamina: number;
  proximity: number;
  distance: number;
  enemySpeed: number;
}

interface PlayerControllerProps {
  map: OfficeMap;
  runtime: MutableRefObject<GameState | null>;
  input: MutableRefObject<GameInput>;
  difficulty: Difficulty;
  active: boolean;
  audio: AudioManager;
  onCaught: () => void;
  onTelemetry: (telemetry: Telemetry) => void;
}

export function PlayerController({ map, runtime, input, difficulty, active, audio, onCaught, onTelemetry }: PlayerControllerProps) {
  const telemetryClock = useRef(0);
  const caughtOnce = useRef(false);
  const baseFov = 74;

  useFrame(({ camera, clock }, frameDelta) => {
    const state = runtime.current;
    const dt = Math.min(frameDelta, 0.05);
    if (!state) {
      camera.position.set(map.playerSpawn.x, 1.65, map.playerSpawn.z);
      camera.rotation.set(0, 0, 0, 'YXZ');
      return;
    }

    if (active && state.status === 'playing') {
      const wantsJump = input.current.jump && state.player.feetY <= 0.001;
      if (wantsJump) audio.jump();
      const result = updateGame(state, map, input.current, difficulty, dt);
      if (result.footstep) audio.playerFootstep();
      audio.update(
        { x: state.player.x, y: state.player.feetY + 1.6, z: state.player.z, yaw: state.player.yaw },
        { x: state.enemy.x, y: 1.55, z: state.enemy.z },
        state.distance,
        dt,
      );
      if (result.caught && !caughtOnce.current) {
        caughtOnce.current = true;
        audio.jumpscare();
        onCaught();
      }
      telemetryClock.current += dt;
      if (telemetryClock.current >= 0.1) {
        telemetryClock.current = 0;
        onTelemetry({
          elapsed: state.elapsed,
          stamina: state.player.stamina,
          proximity: state.proximity,
          distance: state.distance,
          enemySpeed: state.enemy.speed,
        });
      }
    } else if (active && state.status === 'scare') {
      state.scareTime += dt;
      audio.update(
        { x: state.player.x, y: state.player.feetY + 1.6, z: state.player.z, yaw: state.player.yaw },
        { x: state.enemy.x, y: 1.55, z: state.enemy.z },
        0.35,
        dt,
      );
    } else if (!active) {
      caughtOnce.current = false;
      input.current.lookX = 0;
      input.current.lookY = 0;
    }

    const player = state.player;
    const bob = active && player.moving && state.status === 'playing' ? Math.sin(player.bobPhase * 2.2) * 0.035 : 0;
    const scareProgress = active && state.status === 'scare' ? Math.min(1, state.scareTime / 0.55) : 0;
    const fovCamera = camera as THREE.PerspectiveCamera;
    const fovTarget = baseFov + scareProgress * 28;
    const nextFov = fovCamera.fov + (fovTarget - fovCamera.fov) * Math.min(1, dt * 9);
    if (Math.abs(fovCamera.fov - nextFov) > 0.015) {
      fovCamera.fov = nextFov;
      fovCamera.updateProjectionMatrix();
    }

    const shake = scareProgress * (1 - scareProgress * 0.3);
    const shakeX = active && state.status === 'scare' ? Math.sin(clock.elapsedTime * 48) * 0.07 * shake : 0;
    const shakeY = active && state.status === 'scare' ? Math.cos(clock.elapsedTime * 39) * 0.045 * shake : 0;
    camera.position.set(player.x + shakeX, player.feetY + 1.63 + bob + shakeY, player.z);
    camera.rotation.set(player.pitch + (active && state.status === 'scare' ? Math.sin(clock.elapsedTime * 37) * 0.025 * shake : 0), -player.yaw, 0, 'YXZ');
  });

  return null;
}
