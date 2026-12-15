import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react';
import { Pause, Play, Sparkles } from 'lucide-react';
import type { GameInput } from '../systems/GameManager';

interface MobileControlsProps {
  visible: boolean;
  paused: boolean;
  input: MutableRefObject<GameInput>;
  onPause: () => void;
  onResume: () => void;
}

interface PointerPosition {
  id: number;
  x: number;
  y: number;
  originX: number;
  originY: number;
}

interface JoystickPointer extends PointerPosition {
  maxRadius: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function MobileControls({ visible, paused, input, onPause, onResume }: MobileControlsProps) {
  const joystickPointer = useRef<JoystickPointer | null>(null);
  const lookPointer = useRef<PointerPosition | null>(null);
  const [stick, setStick] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!visible || paused) {
      input.current.moveX = 0;
      input.current.moveY = 0;
      input.current.sprint = false;
      input.current.jump = false;
      input.current.lookX = 0;
      input.current.lookY = 0;
      joystickPointer.current = null;
      lookPointer.current = null;
      setStick({ x: 0, y: 0 });
      if (!visible) return;
    }
    input.current.lookSensitivity = 0.0052;
  }, [input, paused, visible]);

  const startJoystick = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') return;
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const originX = bounds.left + bounds.width / 2;
    const originY = bounds.top + bounds.height / 2;
    const maxRadius = Math.min(bounds.width, bounds.height) * 0.29;
    joystickPointer.current = { id: event.pointerId, x: originX, y: originY, originX, originY, maxRadius };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Older mobile browsers may omit capture. */ }
    moveJoystick(event.clientX, event.clientY);
  };

  const moveJoystick = (clientX: number, clientY: number) => {
    const pointer = joystickPointer.current;
    if (!pointer) return;
    const dx = clientX - pointer.originX;
    const dy = clientY - pointer.originY;
    const maxRadius = pointer.maxRadius;
    const length = Math.hypot(dx, dy);
    const ratio = length > maxRadius ? maxRadius / length : 1;
    const x = dx * ratio;
    const y = dy * ratio;
    setStick({ x, y });
    input.current.moveX = clamp(x / maxRadius, -1, 1);
    input.current.moveY = clamp(-y / maxRadius, -1, 1);
  };

  const moveJoystickPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (joystickPointer.current?.id !== event.pointerId) return;
    event.preventDefault();
    moveJoystick(event.clientX, event.clientY);
  };

  const finishJoystick = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (joystickPointer.current?.id !== event.pointerId) return;
    joystickPointer.current = null;
    input.current.moveX = 0;
    input.current.moveY = 0;
    setStick({ x: 0, y: 0 });
  };

  const startLook = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || paused) return;
    event.preventDefault();
    lookPointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, originX: event.clientX, originY: event.clientY };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is best-effort. */ }
  };

  const moveLook = (event: ReactPointerEvent<HTMLDivElement>) => {
    const previous = lookPointer.current;
    if (!previous || previous.id !== event.pointerId) return;
    event.preventDefault();
    input.current.lookX += event.clientX - previous.x;
    input.current.lookY += event.clientY - previous.y;
    lookPointer.current = { ...previous, x: event.clientX, y: event.clientY };
  };

  const finishLook = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointer.current?.id === event.pointerId) lookPointer.current = null;
  };

  const setSprint = (active: boolean) => {
    input.current.sprint = active;
  };

  if (!visible) return null;

  const handlePosition: CSSProperties = { transform: `translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))` };

  return (
    <div className={`mobile-controls ${paused ? 'is-paused' : ''}`} aria-label="Touch controls">
      {!paused && (
        <div
          className="look-surface"
          onPointerDown={startLook}
          onPointerMove={moveLook}
          onPointerUp={finishLook}
          onPointerCancel={finishLook}
          onContextMenu={(event) => event.preventDefault()}
          aria-label="Swipe here to look around"
        >
          <span className="look-hint">SWIPE TO LOOK <span aria-hidden="true">↗</span></span>
        </div>
      )}
      <div
        className={`virtual-stick ${joystickPointer.current ? 'is-active' : ''}`}
        onPointerDown={startJoystick}
        onPointerMove={moveJoystickPointer}
        onPointerUp={finishJoystick}
        onPointerCancel={finishJoystick}
        onContextMenu={(event) => event.preventDefault()}
        role="application"
        aria-label="Virtual movement joystick"
      >
        <div className="stick-crosshair" />
        <div className="stick-knob" style={handlePosition} />
      </div>
      {!paused ? (
        <div className="mobile-action-buttons">
          <button
            className="touch-button sprint-touch"
            onPointerDown={(event) => { event.preventDefault(); setSprint(true); try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ } }}
            onPointerUp={(event) => { event.preventDefault(); setSprint(false); }}
            onPointerCancel={() => setSprint(false)}
            onLostPointerCapture={() => setSprint(false)}
            onContextMenu={(event) => event.preventDefault()}
            aria-label="Hold to sprint"
            title="Hold to sprint"
          >
            <Sparkles size={17} strokeWidth={2.2} />
            <span>SPRINT</span>
          </button>
          <button
            className="touch-button jump-touch"
            onPointerDown={(event) => { event.preventDefault(); input.current.jump = true; }}
            onContextMenu={(event) => event.preventDefault()}
            aria-label="Jump"
            title="Jump"
          >
            <span className="jump-glyph">↑</span>
            <span>JUMP</span>
          </button>
          <button className="touch-pause" onClick={onPause} aria-label="Pause game" title="Pause">
            <Pause size={18} />
          </button>
        </div>
      ) : (
        <button className="touch-pause touch-resume" onClick={onResume} aria-label="Resume game" title="Resume">
          <Play size={18} />
        </button>
      )}
    </div>
  );
}
