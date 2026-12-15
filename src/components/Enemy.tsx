import { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import type { MutableRefObject } from 'react';
import type { OfficeMap } from '../systems/OfficeMap';
import type { GameState } from '../systems/GameManager';

interface EnemyProps {
  map: OfficeMap;
  runtime: MutableRefObject<GameState | null>;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export function Enemy({ map, runtime }: EnemyProps) {
  const texture = useLoader(THREE.TextureLoader, '/assets/chaser_face.png');
  const group = useRef<THREE.Group>(null);
  const faceMaterial = useMemo(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.025,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
  }, [texture]);
  const glitchMaterial = useMemo(() => new THREE.MeshBasicMaterial({
    map: texture,
    color: '#ff5361',
    transparent: true,
    opacity: 0.19,
    alphaTest: 0.025,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }), [texture]);
  const aspect = texture.image ? texture.image.width / texture.image.height : 0.684;
  const height = 3.42;
  const width = height * aspect;


  useFrame(({ clock, camera }) => {
    const object = group.current;
    const state = runtime.current;
    if (!object || !state) return;

    let x = state.enemy.x;
    let z = state.enemy.z;
    let centerY = 1.62 + Math.sin(state.enemy.bobPhase) * 0.11;
    let directionX = state.player.x - x;
    let directionZ = state.player.z - z;
    let scale = 1 + clamp01((28 - state.distance) / 28) * 0.58;

    if (state.status === 'scare') {
      const fall = clamp01(state.scareTime / 1.35);
      const forwardX = Math.sin(state.player.yaw);
      const forwardZ = -Math.cos(state.player.yaw);
      const lunge = 0.8 - fall * 0.12;
      x = state.player.x + forwardX * lunge;
      z = state.player.z + forwardZ * lunge;
      centerY = state.player.feetY + 1.64 - fall * 0.86;
      directionX = -forwardX;
      directionZ = -forwardZ;
      scale = 2.03 + clamp01(state.scareTime / 0.6) * 0.45;
    }

    object.position.set(x, 0, z);
    object.rotation.y = Math.atan2(directionX, directionZ);
    object.rotation.z = Math.sin(clock.elapsedTime * 2.2 + state.elapsed) * 0.035;
    object.scale.setScalar(scale);

    const face = object.children[1] as THREE.Mesh | undefined;
    const glitch = object.children[2] as THREE.Mesh | undefined;
    if (face) face.position.y = centerY;
    if (glitch) {
      glitch.position.y = centerY + 0.01;
      glitch.position.x = Math.sin(clock.elapsedTime * 13) * 0.045;
    }

    // Keep the artwork upright and aimed at the listener while preserving the PNG's native aspect ratio.
    const cameraDeltaX = camera.position.x - x;
    const cameraDeltaZ = camera.position.z - z;
    if (state.status !== 'scare' && Math.hypot(cameraDeltaX, cameraDeltaZ) > 0.01) {
      object.rotation.y = Math.atan2(cameraDeltaX, cameraDeltaZ);
    }
    if (state.status === 'scare') {
      object.rotation.y = Math.atan2(directionX, directionZ);
      object.rotation.z = Math.sin(state.scareTime * 24) * 0.025;
    }

    const halo = object.children[0] as THREE.Mesh | undefined;
    if (halo) {
      halo.position.y = centerY;
      const pulse = 1 + Math.sin(clock.elapsedTime * 4.6) * 0.025 + state.proximity * 0.07;
      halo.scale.set(width * 0.53 * pulse, height * 0.53 * pulse, 1);
      const material = halo.material as THREE.MeshBasicMaterial;
      material.opacity = 0.12 + state.proximity * 0.2;
    }
  });

  return (
    <group ref={group} position={[map.enemySpawn.x, 0, map.enemySpawn.z]}>
      <mesh position={[0, 1.62, -0.07]} scale={[width * 0.53, height * 0.53, 1]}>
        <ringGeometry args={[0.91, 1, 48]} />
        <meshBasicMaterial color="#ff394f" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.62, -0.025]}>
        <planeGeometry args={[width, height]} />
        <primitive object={faceMaterial} attach="material" />
      </mesh>
      <mesh position={[0, 1.63, -0.01]}>
        <planeGeometry args={[width, height]} />
        <primitive object={glitchMaterial} attach="material" />
      </mesh>
    </group>
  );
}
