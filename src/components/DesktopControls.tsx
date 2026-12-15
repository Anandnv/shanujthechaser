import { useEffect, useRef, type MutableRefObject } from 'react';
import type { GameInput } from '../systems/GameManager';

const MOVEMENT_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', ' ', 'shift']);

interface DesktopControlsProps {
  active: boolean;
  paused: boolean;
  input: MutableRefObject<GameInput>;
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  sensitivity: number;
  onPause: () => void;
  onResume: () => void;
}

export function DesktopControls({ active, paused, input, canvasRef, sensitivity, onPause, onResume }: DesktopControlsProps) {
  const keySet = useRef(new Set<string>());
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const callbacks = useRef({ onPause, onResume });
  const activeRef = useRef(active);
  const pausedRef = useRef(paused);
  const sensitivityRef = useRef(sensitivity);
  callbacks.current = { onPause, onResume };
  activeRef.current = active;
  pausedRef.current = paused;
  sensitivityRef.current = sensitivity;

  useEffect(() => {
    const updateMovement = () => {
      const keys = keySet.current;
      const right = keys.has('d') || keys.has('arrowright');
      const left = keys.has('a') || keys.has('arrowleft');
      const forward = keys.has('w') || keys.has('arrowup');
      const backward = keys.has('s') || keys.has('arrowdown');
      input.current.moveX = Number(right) - Number(left);
      input.current.moveY = Number(forward) - Number(backward);
      input.current.sprint = keys.has('shift');
      input.current.lookSensitivity = sensitivityRef.current;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === 'escape') {
        event.preventDefault();
        if (activeRef.current) callbacks.current.onPause();
        else if (pausedRef.current) callbacks.current.onResume();
        return;
      }
      if (!activeRef.current || !MOVEMENT_KEYS.has(key)) return;
      event.preventDefault();
      if (key === ' ' && !event.repeat) input.current.jump = true;
      keySet.current.add(key);
      updateMovement();
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!MOVEMENT_KEYS.has(key)) return;
      event.preventDefault();
      keySet.current.delete(key);
      updateMovement();
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (!activeRef.current) return;
      if (document.pointerLockElement === canvasRef.current) {
        input.current.lookX += event.movementX;
        input.current.lookY += event.movementY;
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const canvas = canvasRef.current;
      if (!activeRef.current || !canvas || event.pointerType === 'touch') return;
      canvas.focus({ preventScroll: true });
      if (document.pointerLockElement !== canvas && typeof canvas.requestPointerLock === 'function') {
        try {
          const result = canvas.requestPointerLock();
          if (result && typeof result.catch === 'function') void result.catch(() => undefined);
        } catch {
          // Drag-to-look below is the fallback for browsers that do not grant pointer lock.
        }
      }
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is not supported by every embedded browser.
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const previous = drag.current;
      if (!activeRef.current || !previous || previous.id !== event.pointerId || document.pointerLockElement === canvasRef.current) return;
      input.current.lookX += event.clientX - previous.x;
      input.current.lookY += event.clientY - previous.y;
      drag.current = { id: previous.id, x: event.clientX, y: event.clientY };
    };

    const releaseDrag = (event: PointerEvent) => {
      if (drag.current?.id === event.pointerId) drag.current = null;
    };

    let hadPointerLock = document.pointerLockElement === canvasRef.current;
    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === canvasRef.current;
      if (hadPointerLock && !locked && activeRef.current) callbacks.current.onPause();
      hadPointerLock = locked;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: false });
    window.addEventListener('mousemove', handleMouseMove);
    const canvas = canvasRef.current;
    canvas?.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', releaseDrag);
    window.addEventListener('pointercancel', releaseDrag);
    document.addEventListener('pointerlockchange', handlePointerLockChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      canvas?.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', releaseDrag);
      window.removeEventListener('pointercancel', releaseDrag);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      keySet.current.clear();
      drag.current = null;
      input.current.moveX = 0;
      input.current.moveY = 0;
      input.current.sprint = false;
      input.current.jump = false;
      input.current.lookX = 0;
      input.current.lookY = 0;
    };
  }, [active, paused, input, canvasRef]);

  useEffect(() => {
    input.current.lookSensitivity = sensitivity;
  }, [input, sensitivity]);

  return null;
}
