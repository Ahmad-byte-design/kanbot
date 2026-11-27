import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { usePresence } from '../context/presence-context';

/** Matches a media query and re-renders when it changes. */
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const handleChange = () => setMatches(media.matches);
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
}

/**
 * Live remote cursors, positioned as percentages of the collaborative surface.
 * The layer never captures pointer events and is hidden on touch devices; when
 * reduced motion is requested the cursors jump instead of gliding.
 */
export function LiveCursorLayer() {
  const { enabled, cursors, ownUserId } = usePresence();
  const finePointer = useMediaQuery('(pointer: fine)');
  const reducedMotion = useReducedMotion();

  if (!enabled || !finePointer) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {cursors
        .filter((cursor) => cursor.userId !== ownUserId)
        .map((cursor) => (
          <div
            key={cursor.userId}
            className={[
              'absolute top-0 left-0 will-change-[left,top]',
              reducedMotion ? '' : 'transition-[left,top] duration-100 ease-out',
            ].join(' ')}
            style={{
              left: `${cursor.x * 100}%`,
              top: `${cursor.y * 100}%`,
            }}
          >
            <svg
              width="16"
              height="20"
              viewBox="0 0 16 20"
              fill="none"
              className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
            >
              <path
                d="M1 1L14.5 10.2L8.4 11.4L5.6 18.4L1 1Z"
                fill={cursor.cursorColor}
                stroke="white"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className="mt-0.5 inline-block max-w-40 truncate rounded px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm"
              style={{ backgroundColor: cursor.cursorColor }}
            >
              {cursor.displayName}
            </span>
          </div>
        ))}
    </div>
  );
}
