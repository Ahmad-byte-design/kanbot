/** Width of a row action menu, capped to the viewport with a small gutter. */
export const MENU_WIDTH = 256;

/** Fixed height of a row action menu. Longer menus scroll inside the panel. */
export const MENU_HEIGHT = 360;

const VIEWPORT_MARGIN = 8;
const MENU_GAP = 6;

export interface MenuRect {
  top: number;
  bottom: number;
  right: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface MenuPosition {
  top: number;
  left: number;
  width: number;
  height: number;
  openUp: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Places a row action menu against the viewport.
 *
 * Triggers in the lower half open upward, triggers in the upper half open
 * downward. The panel keeps a fixed height and is clamped on both axes so it
 * never leaves the screen, even when the viewport is smaller than the panel.
 */
export function getTodoMenuPosition(rect: MenuRect, viewport: ViewportSize): MenuPosition {
  const width = Math.min(MENU_WIDTH, Math.max(0, viewport.width - VIEWPORT_MARGIN * 2));
  const height = Math.min(MENU_HEIGHT, Math.max(0, viewport.height - VIEWPORT_MARGIN * 2));

  const left = clamp(
    rect.right - width,
    VIEWPORT_MARGIN,
    Math.max(VIEWPORT_MARGIN, viewport.width - width - VIEWPORT_MARGIN),
  );

  const triggerCenter = rect.top + rect.height / 2;
  const openUp = triggerCenter > viewport.height / 2;

  const preferredTop = openUp ? rect.top - MENU_GAP - height : rect.bottom + MENU_GAP;
  const top = clamp(
    preferredTop,
    VIEWPORT_MARGIN,
    Math.max(VIEWPORT_MARGIN, viewport.height - height - VIEWPORT_MARGIN),
  );

  return { top, left, width, height, openUp };
}
