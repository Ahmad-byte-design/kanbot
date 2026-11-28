import { describe, expect, it } from 'vitest';
import { getTodoMenuPosition, MENU_HEIGHT, MENU_WIDTH } from '../lib/todo-menu-position';

const VIEWPORT = { width: 1280, height: 800 };

function rect(overrides: Partial<{ top: number; bottom: number; right: number; height: number }> = {}) {
  return { top: 600, bottom: 616, right: 400, height: 16, ...overrides };
}

describe('getTodoMenuPosition', () => {
  it('opens above a trigger in the lower half of the screen', () => {
    const position = getTodoMenuPosition(rect({ top: 600, bottom: 616 }), VIEWPORT);

    expect(position.openUp).toBe(true);
    expect(position.top + position.height).toBeLessThan(600);
    expect(position.top).toBeGreaterThanOrEqual(8);
    expect(position.top + position.height).toBeLessThanOrEqual(VIEWPORT.height - 8);
  });

  it('opens below a trigger in the upper half of the screen', () => {
    const position = getTodoMenuPosition(rect({ top: 100, bottom: 116 }), VIEWPORT);

    expect(position.openUp).toBe(false);
    expect(position.top).toBeGreaterThan(116);
    expect(position.top + position.height).toBeLessThanOrEqual(VIEWPORT.height - 8);
  });

  it('opens below a trigger exactly at the midpoint', () => {
    const position = getTodoMenuPosition(rect({ top: 392, bottom: 408 }), VIEWPORT);

    expect(position.openUp).toBe(false);
    expect(position.top).toBe(414);
  });

  it('keeps a fixed height with room to scroll', () => {
    const position = getTodoMenuPosition(rect(), VIEWPORT);

    expect(position.height).toBe(MENU_HEIGHT);
    expect(position.width).toBe(MENU_WIDTH);
  });

  it('shrinks the height to fit a short viewport', () => {
    const position = getTodoMenuPosition(rect({ top: 160, bottom: 176 }), {
      width: 1280,
      height: 300,
    });

    expect(position.height).toBe(284);
    expect(position.top).toBe(8);
    expect(position.top + position.height).toBeLessThanOrEqual(300 - 8);
  });

  it('keeps the panel inside the viewport when the trigger sits near the right edge', () => {
    const position = getTodoMenuPosition(rect({ right: 1270 }), VIEWPORT);

    expect(position.left).toBe(1014);
    expect(position.left + position.width).toBeLessThanOrEqual(VIEWPORT.width - 8);
  });

  it('keeps the panel inside a narrow viewport', () => {
    const position = getTodoMenuPosition(rect({ right: 230 }), { width: 240, height: 800 });

    expect(position.width).toBe(224);
    expect(position.left).toBe(8);
    expect(position.left + position.width).toBeLessThanOrEqual(240 - 8);
  });
});
