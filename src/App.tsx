import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';
import { DesktopControls } from './components/DesktopControls';
import { GameMenu, type Screen } from './components/GameMenu';
import { HUD } from './components/HUD';
import { MobileControls } from './components/MobileControls';
import type { Telemetry } from './components/Player';
import { AudioManager } from './systems/AudioManager';
import { createOfficeMap } from './systems/OfficeMap';
import { createEmptyInput, createGameState, type Difficulty, type GameInput, type GameState } from './systems/GameManager';
import './styles.css';

const BEST_KEY = 'nextbot-office-hunt-best-v1';
const GameCanvas = lazy(async () => ({ default: (await import('./components/GameCanvas')).GameCanvas }));
const INITIAL_TELEMETRY: Telemetry = { elapsed: 0, stamina: 100, proximity: 0, distance: 60, enemySpeed: 0 };

function readBestTime() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function requestPointerLock(canvas: HTMLCanvasElement | null) {
  if (!canvas || typeof canvas.requestPointerLock !== 'function') return;
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') void result.catch(() => undefined);
  } catch {
    // The desktop controls retain drag-to-look as a fallback.
  }
}

export default function App() {
  const map = useMemo(() => createOfficeMap(), []);
  const audio = useMemo(() => new AudioManager(), []);
  const runtime = useRef<GameState | null>(null);
  if (!runtime.current) runtime.current = createGameState(map);
  const input = useRef<GameInput>(createEmptyInput());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const jumpscareTimer = useRef<number | null>(null);

  const [screen, setScreen] = useState<Screen>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [telemetry, setTelemetry] = useState<Telemetry>(INITIAL_TELEMETRY);
  const [runSurvival, setRunSurvival] = useState(0);
  const [bestTime, setBestTime] = useState(readBestTime);
  const [volume, setVolume] = useState(0.72);
  const [muted, setMuted] = useState(false);
  const [sensitivity, setSensitivity] = useState(0.0022);
  const [isTouch, setIsTouch] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);

  useEffect(() => {
    const touchDevice = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    setIsTouch(touchDevice);
    const updateOrientation = () => setPortrait(window.matchMedia('(orientation: portrait)').matches);
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  useEffect(() => {
    audio.setMuted(muted);
  }, [audio, muted]);

  useEffect(() => {
    audio.setVolume(volume);
  }, [audio, volume]);

  useEffect(() => {
    const onPointerLockChange = () => setPointerLocked(document.pointerLockElement === canvasRef.current);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    return () => document.removeEventListener('pointerlockchange', onPointerLockChange);
  }, []);

  useEffect(() => () => {
    if (jumpscareTimer.current !== null) window.clearTimeout(jumpscareTimer.current);
    audio.dispose();
  }, [audio]);

  const onTelemetry = useCallback((next: Telemetry) => setTelemetry(next), []);

  const startRun = useCallback(() => {
    if (jumpscareTimer.current !== null) window.clearTimeout(jumpscareTimer.current);
    runtime.current = createGameState(map);
    input.current = createEmptyInput();
    setTelemetry({ ...INITIAL_TELEMETRY, distance: Math.hypot(map.playerSpawn.x - map.enemySpawn.x, map.playerSpawn.z - map.enemySpawn.z) });
    setRunSurvival(0);
    audio.setMuted(muted);
    audio.setVolume(volume);
    audio.begin();
    audio.setPaused(false);
    setScreen('playing');
    if (!isTouch) requestPointerLock(canvasRef.current);
  }, [audio, isTouch, map, muted, volume]);

  const pauseRun = useCallback(() => {
    if (screen !== 'playing') return;
    input.current.moveX = 0;
    input.current.moveY = 0;
    input.current.sprint = false;
    audio.setPaused(true);
    setRunSurvival(runtime.current?.elapsed ?? runSurvival);
    setScreen('paused');
    if (document.pointerLockElement) document.exitPointerLock();
  }, [audio, runSurvival, screen]);

  const resumeRun = useCallback(() => {
    if (screen !== 'paused') return;
    audio.setPaused(false);
    setScreen('playing');
    if (!isTouch) requestPointerLock(canvasRef.current);
  }, [audio, isTouch, screen]);

  const goToMenu = useCallback(() => {
    if (jumpscareTimer.current !== null) window.clearTimeout(jumpscareTimer.current);
    const finalTime = Math.floor(runtime.current?.elapsed ?? runSurvival);
    setBestTime((current) => {
      const best = Math.max(current, finalTime);
      try { window.localStorage.setItem(BEST_KEY, String(best)); } catch { /* Private browsing may disable storage. */ }
      return best;
    });
    if (document.pointerLockElement) document.exitPointerLock();
    input.current = createEmptyInput();
    runtime.current = createGameState(map);
    setTelemetry({ ...INITIAL_TELEMETRY, distance: Math.hypot(map.playerSpawn.x - map.enemySpawn.x, map.playerSpawn.z - map.enemySpawn.z) });
    setRunSurvival(0);
    audio.setPaused(true);
    setScreen('menu');
  }, [audio, map, runSurvival]);

  const caught = useCallback(() => {
    const finalTime = runtime.current?.elapsed ?? 0;
    const rounded = Math.floor(finalTime);
    setRunSurvival(finalTime);
    setBestTime((current) => {
      const best = Math.max(current, rounded);
      try { window.localStorage.setItem(BEST_KEY, String(best)); } catch { /* Private browsing may disable storage. */ }
      return best;
    });
    setScreen('jumpscare');
    if (document.pointerLockElement) document.exitPointerLock();
    jumpscareTimer.current = window.setTimeout(() => {
      audio.setPaused(true);
      setScreen('gameover');
    }, 1180);
  }, [audio]);

  const toggleMute = useCallback(() => {
    setMuted((current) => !current);
  }, []);

  const sceneActive = screen === 'playing' || screen === 'jumpscare';
  const showScene = screen !== 'menu' && screen !== 'instructions' && screen !== 'settings';
  const showRotatePrompt = isTouch && portrait && (screen === 'playing' || screen === 'paused');

  return (
    <main className={`game-root ${sceneActive ? 'is-live' : ''} ${screen === 'jumpscare' ? 'is-scare' : ''}`}>
      {showScene && (
        <Suspense fallback={<div className="scene-loading"><span className="loading-spinner" /><strong>OPENING FLOOR 09</strong><small>PLEASE DO NOT LET THE VISITOR IN</small></div>}>
          <GameCanvas
            map={map}
            runtime={runtime}
            input={input}
            active={sceneActive}
            difficulty={difficulty}
            audio={audio}
            canvasRef={canvasRef}
            onCaught={caught}
            onTelemetry={onTelemetry}
          />
        </Suspense>
      )}

      {screen === 'playing' && (
        <HUD
          telemetry={telemetry}
          difficulty={difficulty}
          muted={muted}
          isTouch={isTouch}
          onPause={pauseRun}
          onToggleMute={toggleMute}
        />
      )}

      {!isTouch && screen === 'playing' && !pointerLocked && (
        <button className="pointer-hint" onClick={() => requestPointerLock(canvasRef.current)}>
          <MousePointerHint /> Click the scene to capture your mouse
        </button>
      )}

      <DesktopControls
        active={screen === 'playing'}
        paused={screen === 'paused'}
        input={input}
        canvasRef={canvasRef}
        sensitivity={isTouch ? 0.0052 : sensitivity}
        onPause={pauseRun}
        onResume={resumeRun}
      />
      <MobileControls
        visible={isTouch && (screen === 'playing' || screen === 'paused')}
        paused={screen === 'paused'}
        input={input}
        onPause={pauseRun}
        onResume={resumeRun}
      />

      {showRotatePrompt && (
        <div className="rotate-prompt" role="status">
          <div className="rotate-phone"><Smartphone size={30} /><RotateCw size={18} /></div>
          <strong>TURN YOUR PHONE</strong>
          <span>Landscape makes the office much easier to escape.</span>
          <button onClick={() => setPortrait(false)}>PLAY ANYWAY</button>
        </div>
      )}

      <GameMenu
        screen={screen}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        bestTime={bestTime}
        survival={runSurvival}
        volume={volume}
        setVolume={setVolume}
        sensitivity={sensitivity}
        setSensitivity={setSensitivity}
        muted={muted}
        setMuted={setMuted}
        onStart={startRun}
        onResume={resumeRun}
        onRestart={startRun}
        onMenu={goToMenu}
        onInstructions={() => setScreen('instructions')}
        onSettings={() => setScreen('settings')}
        onBack={() => setScreen('menu')}
      />
    </main>
  );
}

function MousePointerHint() {
  return <span className="mouse-hint-dot" aria-hidden="true" />;
}
