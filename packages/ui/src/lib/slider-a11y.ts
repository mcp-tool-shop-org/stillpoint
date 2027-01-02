/**
 * Accessible slider formatting, keyboard pan-reset, and repeated live-region helpers
 * shared across Stillpoint desktop UI and landing web studio.
 */

export interface SliderKeyEventLike {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/**
 * Human-readable aria-valuetext for percentage sliders (volume, warmth, tone).
 */
export function formatPercentValueText(
  pct: number,
  options?: { muted?: boolean; suffix?: string },
): string {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const base = options?.suffix ? `${clamped}% ${options.suffix}` : `${clamped}%`;
  return options?.muted ? `${base}, muted` : base;
}

/**
 * Human-readable aria-valuetext for stereo pan sliders (-1..1).
 */
export function formatPanValueText(pan: number): string {
  const pct = Math.max(-100, Math.min(100, Math.round(pan * 100)));
  if (Math.abs(pct) <= 3) return "Center";
  return pct < 0 ? `${Math.abs(pct)}% left` : `${pct}% right`;
}

/**
 * Returns true when a keyboard shortcut on a focused pan slider should reset pan to center.
 * Supports 0, Enter, Backspace, and Delete without Ctrl/Alt/Meta modifiers.
 */
export function isPanCenterResetKey(event: SliderKeyEventLike): boolean {
  if (event.altKey || event.ctrlKey || event.metaKey) return false;
  return (
    event.key === "0" ||
    event.key === "Enter" ||
    event.key === "Backspace" ||
    event.key === "Delete"
  );
}

/**
 * Ensures consecutive identical announcements still mutate the live-region DOM node
 * so screen readers reliably announce repeated actions.
 */
export function formatLiveAnnouncement(message: string, seq: number): string {
  const trimmed = message.trim();
  if (!trimmed) return "";
  return seq % 2 === 1 ? `${trimmed}\u200B` : trimmed;
}
