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
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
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
    const scareActive = active && state.status === 'scare';
    const scareProgress = scareActive ? Math.min(1, state.scareTime / 1.35) : 0;
    const fallEase = 1 - Math.pow(1 - scareProgress, 2.4);
    const moving = active && player.moving && state.status === 'playing';
    const bob = moving ? Math.sin(player.bobPhase * 2.2) * 0.035 : 0;
    const fovCamera = camera as THREE.PerspectiveCamera;
    const fovTarget = baseFov + fallEase * 15;
    const nextFov = fovCamera.fov + (fovTarget - fovCamera.fov) * Math.min(1, dt * 9);
    if (Math.abs(fovCamera.fov - nextFov) > 0.015) {
      fovCamera.fov = nextFov;
      fovCamera.updateProjectionMatrix();
    }

    const impactShake = scareActive ? Math.max(0, 1 - state.scareTime / 0.38) : 0;
    const shakeX = scareActive ? Math.sin(clock.elapsedTime * 48) * 0.07 * impactShake : 0;
    const shakeY = scareActive ? Math.cos(clock.elapsedTime * 39) * 0.045 * impactShake : 0;
    const cameraY = player.feetY + 1.63 + bob + shakeY - fallEase * 1.18;
    camera.position.set(player.x + shakeX, Math.max(0.42, cameraY), player.z);
    camera.rotation.set(
      player.pitch - fallEase * 0.24 + (scareActive ? Math.sin(clock.elapsedTime * 37) * 0.025 * impactShake : 0),
      -player.yaw + (scareActive ? Math.sin(clock.elapsedTime * 29) * 0.018 * impactShake : 0),
      scareActive ? fallEase * 0.52 + Math.sin(clock.elapsedTime * 19) * 0.035 * impactShake : 0,
      'YXZ',
    );

    const body = bodyRef.current;
    if (body) {
      body.visible = active;
      body.position.copy(camera.position);
      body.quaternion.copy(camera.quaternion);
      const gaitPhase = player.bobPhase * 0.68;
      const gait = moving ? Math.sin(gaitPhase) : 0;
      const jumpLift = Math.min(1, player.feetY / 1.15);
      if (leftArmRef.current) {
        leftArmRef.current.rotation.x = -0.12 - jumpLift * 0.3 + fallEase * 0.42 + gait * 0.16;
        leftArmRef.current.rotation.z = -0.08 + gait * 0.28 + fallEase * 0.14;
      }
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = -0.12 - jumpLift * 0.3 + fallEase * 0.42 - gait * 0.16;
        rightArmRef.current.rotation.z = 0.08 - gait * 0.28 - fallEase * 0.14;
      }
      if (leftLegRef.current) {
        leftLegRef.current.rotation.x = -0.08 - jumpLift * 0.28 + gait * 0.2 + fallEase * 0.12;
        leftLegRef.current.position.y = -0.44 + jumpLift * 0.12 + gait * 0.018;
      }
      if (rightLegRef.current) {
        rightLegRef.current.rotation.x = -0.08 - jumpLift * 0.28 - gait * 0.2 + fallEase * 0.12;
        rightLegRef.current.position.y = -0.44 + jumpLift * 0.12 - gait * 0.018;
      }
    }
  });

  return (
    <group ref={bodyRef} frustumCulled={false}>
      <group ref={leftArmRef} position={[-0.43, -0.31, -0.58]}>
        <mesh position={[-0.04, -0.04, -0.02]} rotation={[0, 0, -0.76]}>
          <capsuleGeometry args={[0.11, 0.39, 4, 9]} />
          <meshStandardMaterial color="#34434a" roughness={0.88} />
        </mesh>
        <mesh position={[0.17, -0.19, -0.3]} rotation={[0.08, 0, -0.75]}>
          <capsuleGeometry args={[0.075, 0.28, 4, 9]} />
          <meshStandardMaterial color="#b88060" roughness={0.82} />
        </mesh>
        <mesh position={[0.28, -0.28, -0.48]} scale={[0.09, 0.105, 0.075]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color="#c58e6b" roughness={0.78} />
        </mesh>
        <mesh position={[0.33, -0.33, -0.46]} scale={[0.042, 0.075, 0.044]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#c58e6b" roughness={0.78} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.43, -0.31, -0.58]}>
        <mesh position={[0.04, -0.04, -0.02]} rotation={[0, 0, 0.76]}>
          <capsuleGeometry args={[0.11, 0.39, 4, 9]} />
          <meshStandardMaterial color="#34434a" roughness={0.88} />
        </mesh>
        <mesh position={[-0.17, -0.19, -0.3]} rotation={[0.08, 0, 0.75]}>
          <capsuleGeometry args={[0.075, 0.28, 4, 9]} />
          <meshStandardMaterial color="#b88060" roughness={0.82} />
        </mesh>
        <mesh position={[-0.28, -0.28, -0.48]} scale={[0.09, 0.105, 0.075]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color="#c58e6b" roughness={0.78} />
        </mesh>
        <mesh position={[-0.33, -0.33, -0.46]} scale={[0.042, 0.075, 0.044]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#c58e6b" roughness={0.78} />
        </mesh>
      </group>
      <group ref={leftLegRef} position={[-0.17, -0.44, -0.52]}>
        <mesh position={[0, -0.04, -0.08]} rotation={[-0.08, 0, -0.035]}>
          <capsuleGeometry args={[0.12, 0.42, 4, 9]} />
          <meshStandardMaterial color="#252e35" roughness={0.9} />
        </mesh>
        <mesh position={[0.015, -0.24, -0.28]} rotation={[-0.08, 0, -0.02]}>
          <capsuleGeometry args={[0.095, 0.23, 4, 9]} />
          <meshStandardMaterial color="#29343b" roughness={0.9} />
        </mesh>
        <mesh position={[0.025, -0.29, -0.46]} rotation={[-0.05, 0, 0]}>
          <boxGeometry args={[0.24, 0.11, 0.34]} />
          <meshStandardMaterial color="#252623" roughness={0.84} />
        </mesh>
        <mesh position={[0.025, -0.35, -0.44]}>
          <boxGeometry args={[0.25, 0.035, 0.36]} />
          <meshStandardMaterial color="#a39b82" roughness={0.82} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.17, -0.44, -0.52]}>
        <mesh position={[0, -0.04, -0.08]} rotation={[-0.08, 0, 0.035]}>
          <capsuleGeometry args={[0.12, 0.42, 4, 9]} />
          <meshStandardMaterial color="#252e35" roughness={0.9} />
        </mesh>
        <mesh position={[-0.015, -0.24, -0.28]} rotation={[-0.08, 0, 0.02]}>
          <capsuleGeometry args={[0.095, 0.23, 4, 9]} />
          <meshStandardMaterial color="#29343b" roughness={0.9} />
        </mesh>
        <mesh position={[-0.025, -0.29, -0.46]} rotation={[-0.05, 0, 0]}>
          <boxGeometry args={[0.24, 0.11, 0.34]} />
          <meshStandardMaterial color="#252623" roughness={0.84} />
        </mesh>
        <mesh position={[-0.025, -0.35, -0.44]}>
          <boxGeometry args={[0.25, 0.035, 0.36]} />
          <meshStandardMaterial color="#a39b82" roughness={0.82} />
        </mesh>
      </group>
    </group>
  );
}
