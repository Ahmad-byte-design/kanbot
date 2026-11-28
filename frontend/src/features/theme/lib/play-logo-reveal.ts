const REVEAL_DURATION = 900;

/**
 * Fallback reveal for browsers without the View Transition API. The overlay
 * carries the new theme background and expands from the toggle through the
 * Kanbot logo mask, then removes itself once the page underneath is visible.
 */
export function playLogoReveal(anchor: HTMLElement | null): void {
  if (!anchor || typeof document === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const rect = anchor.getBoundingClientRect();
  const overlay = document.createElement('div');

  overlay.className = 'kanbot-theme-reveal';
  overlay.style.setProperty('--origin-x', `${rect.left + rect.width / 2}px`);
  overlay.style.setProperty('--origin-y', `${rect.top + rect.height / 2}px`);
  overlay.style.setProperty('--reveal-duration', `${REVEAL_DURATION}ms`);

  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    overlay.remove();
  };

  overlay.addEventListener('animationend', remove, { once: true });
  window.setTimeout(remove, REVEAL_DURATION + 200);
  document.body.appendChild(overlay);
}
