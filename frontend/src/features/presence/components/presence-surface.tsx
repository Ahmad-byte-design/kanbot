import { useRef, type PointerEvent, type ReactNode } from 'react';
import { usePresence } from '../context/presence-context';
import { LiveCursorLayer } from './live-cursor-layer';

interface PresenceSurfaceProps {
  className?: string;
  children: ReactNode;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * The collaborative content area. Pointer moves are normalized to `0..1` and
 * sent through the presence socket; touch and pen input never broadcast.
 */
export function PresenceSurface({ className, children }: PresenceSurfaceProps) {
  const { enabled, connection, sendCursor, hideCursor } = usePresence();
  const surfaceRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!enabled || connection !== 'live' || event.pointerType !== 'mouse') return;

    const rect = surfaceRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    sendCursor(
      clamp((event.clientX - rect.left) / rect.width),
      clamp((event.clientY - rect.top) / rect.height),
    );
  }

  function handlePointerLeave(event: PointerEvent<HTMLDivElement>) {
    if (!enabled || event.pointerType !== 'mouse') return;
    hideCursor();
  }

  return (
    <div
      ref={surfaceRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={className}
    >
      {children}
      <LiveCursorLayer />
    </div>
  );
}
