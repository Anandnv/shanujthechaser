import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { OfficeMap, WorldBox, WorldLayer } from '../systems/OfficeMap';

const FACES = [
  { normal: [0, 0, 1], points: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
  { normal: [0, 0, -1], points: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
  { normal: [1, 0, 0], points: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
  { normal: [-1, 0, 0], points: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  { normal: [0, 1, 0], points: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
  { normal: [0, -1, 0], points: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
] as const;

function buildGeometry(boxes: WorldBox[]) {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  const faceShade = [0.86, 0.74, 0.83, 0.92, 1.04, 0.7];

  for (const box of boxes) {
    color.setHex(box.color);
    for (let faceIndex = 0; faceIndex < FACES.length; faceIndex += 1) {
      const face = FACES[faceIndex];
      const start = positions.length / 3;
      const shade = faceShade[faceIndex];
      for (const [px, py, pz] of face.points) {
        positions.push(box.x + px * box.width * 0.5, box.y + py * box.height * 0.5, box.z + pz * box.depth * 0.5);
        normals.push(face.normal[0], face.normal[1], face.normal[2]);
        colors.push(color.r * shade, color.g * shade, color.b * shade);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

const LAYERS: WorldLayer[] = ['floor', 'wall', 'trim', 'glass', 'ceiling', 'fixture', 'furniture', 'glow', 'skyline'];

function FlickeringLights({ positions }: { positions: Array<[number, number, number]> }) {
  const lights = useRef<Array<THREE.PointLight | null>>([]);
  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    lights.current.forEach((light, index) => {
      if (!light) return;
      const wave = Math.sin(time * (5.4 + index * 0.27) + index * 2.13);
      const flicker = wave > 0.984 && ((Math.floor(time * 1.6) + index) % 3 === 0) ? 0.08 : 1;
      const baseIntensity = index % 5 === 0 ? 1.34 : index % 3 === 0 ? 0.82 : 1.02;
      light.intensity = (baseIntensity + (Math.sin(time * 0.55 + index) + 1) * 0.12) * flicker;
    });
  });
  return (
    <>
      {positions.map((position, index) => (
        <pointLight
          key={`${position[0]}-${position[2]}`}
          ref={(light) => { lights.current[index] = light; }}
          position={position}
          color={index % 5 === 0 ? '#e2c89a' : index % 3 === 0 ? '#b7d0d1' : '#d2dfbd'}
          intensity={index % 5 === 0 ? 1.34 : index % 3 === 0 ? 0.82 : 1.02}
          distance={index % 4 === 0 ? 21 : 16}
          decay={1.65}
        />
      ))}
    </>
  );
}

export function OfficeEnvironment({ map }: { map: OfficeMap }) {
  const geometries = useMemo(() => {
    const output = {} as Record<WorldLayer, THREE.BufferGeometry>;
    for (const layer of LAYERS) output[layer] = buildGeometry(map.boxes.filter((box) => box.layer === layer));
    return output;
  }, [map]);
  const lightingPositions = useMemo(() => {
    const count = Math.min(14, map.lightPoints.length);
    if (count <= 1) return map.lightPoints.slice(0, count);
    return Array.from({ length: count }, (_, index) =>
      map.lightPoints[Math.round(index * (map.lightPoints.length - 1) / (count - 1))],
    );
  }, [map]);

  return (
    <>
      <color attach="background" args={['#111916']} />
      <fog attach="fog" args={['#111916', 16, 96]} />
      <ambientLight color="#aebdb5" intensity={0.58} />
      <directionalLight position={[7, 12, 9]} color="#e5dfcb" intensity={0.52} castShadow shadow-mapSize-width={512} shadow-mapSize-height={512} />
      <FlickeringLights positions={lightingPositions} />

      <mesh geometry={geometries.floor} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.94} metalness={0.02} />
      </mesh>
      <mesh geometry={geometries.ceiling}>
        <meshStandardMaterial vertexColors roughness={0.98} metalness={0.01} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometries.wall} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.9} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometries.trim} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.62} metalness={0.16} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometries.furniture} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.78} metalness={0.08} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometries.fixture}>
        <meshStandardMaterial vertexColors emissive="#d0e7b8" emissiveIntensity={0.72} roughness={0.36} />
      </mesh>
      <mesh geometry={geometries.glow}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <mesh geometry={geometries.glass} renderOrder={2}>
        <meshStandardMaterial vertexColors color="#a1c0b4" transparent opacity={0.24} roughness={0.16} metalness={0.18} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh geometry={geometries.skyline}>
        <meshBasicMaterial vertexColors toneMapped={false} fog={false} />
      </mesh>
    </>
  );
}
