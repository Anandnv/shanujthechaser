import { memo, Suspense, type MutableRefObject } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { Enemy } from './Enemy';
import { OfficeEnvironment } from './OfficeEnvironment';
import { PlayerController, type Telemetry } from './Player';
import type { AudioManager } from '../systems/AudioManager';
import type { OfficeMap } from '../systems/OfficeMap';
import type { Difficulty, GameInput, GameState } from '../systems/GameManager';

interface GameCanvasProps {
  map: OfficeMap;
  runtime: MutableRefObject<GameState | null>;
  input: MutableRefObject<GameInput>;
  active: boolean;
  difficulty: Difficulty;
  audio: AudioManager;
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  onCaught: () => void;
  onTelemetry: (telemetry: Telemetry) => void;
}

export const GameCanvas = memo(function GameCanvas({ map, runtime, input, active, difficulty, audio, canvasRef, onCaught, onTelemetry }: GameCanvasProps) {
  return (
    <div className="scene-canvas" aria-label="First person office survival game">
      <Canvas
        shadows
        dpr={[1, 1.25]}
        camera={{ position: [map.playerSpawn.x, 1.63, map.playerSpawn.z], fov: 74, near: 0.08, far: 130 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true }}
        onCreated={({ gl, camera }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.2;
          const canvas = gl.domElement;
          canvas.tabIndex = 0;
          canvas.style.touchAction = 'none';
          canvasRef.current = canvas;
          camera.position.set(map.playerSpawn.x, 1.63, map.playerSpawn.z);
        }}
      >
        <Suspense fallback={null}>
          <OfficeEnvironment map={map} />
          <Enemy map={map} runtime={runtime} />
          <PlayerController
            map={map}
            runtime={runtime}
            input={input}
            difficulty={difficulty}
            active={active}
            audio={audio}
            onCaught={onCaught}
            onTelemetry={onTelemetry}
          />
        </Suspense>
      </Canvas>
    </div>
  );
});
