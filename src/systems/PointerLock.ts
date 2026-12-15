/** Request raw mouse deltas when available, with a standard pointer-lock fallback. */
export function requestPointerLock(canvas: HTMLCanvasElement | null) {
  if (!canvas || typeof canvas.requestPointerLock !== 'function') return;
  if (typeof document !== 'undefined' && document.pointerLockElement === canvas) return;

  const requestStandardLock = () => {
    try {
      const result = canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') void result.catch(() => undefined);
    } catch {
      // Drag-to-look remains available when pointer lock is denied.
    }
  };

  try {
    const result = canvas.requestPointerLock({ unadjustedMovement: true });
    if (result && typeof result.catch === 'function') void result.catch(requestStandardLock);
  } catch {
    requestStandardLock();
  }
}
