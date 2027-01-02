export const SPECTRUM_PAUSED_STORAGE_KEY = "stillpoint:spectrum-paused";
export const PACER_INTERVAL_MS = 250;

export type SpectrumScheduleMode = "static" | "raf" | "interval";

export interface SpectrumMotionInput {
  isPlaying: boolean;
  breathMode: string;
  reducedMotion: boolean;
  visualsPaused: boolean;
}

export function readSpectrumPaused(
  storage?: Pick<Storage, "getItem"> | null,
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!store) return false;
  try {
    const raw = store.getItem(SPECTRUM_PAUSED_STORAGE_KEY);
    return raw === "true" || raw === "1";
  } catch {
    return false;
  }
}

export function writeSpectrumPaused(
  paused: boolean,
  storage?: Pick<Storage, "setItem"> | null,
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!store) return;
  try {
    store.setItem(SPECTRUM_PAUSED_STORAGE_KEY, paused ? "true" : "false");
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Determine how the spectrum canvas & breathing pacer should be scheduled:
 * - "static": render a single frame with no recurring timer or rAF loop
 *   (idle page load, audio paused with pacer off, or visuals paused with pacer off).
 * - "interval": render static visuals while updating the breathing pacer text
 *   every 250ms (reduced-motion or user-paused visuals while pacer is active).
 * - "raf": continuous requestAnimationFrame loop only when motion is allowed
 *   AND either audio is actively playing or the breathing pacer is active.
 */
export function resolveSpectrumSchedule(
  input: SpectrumMotionInput,
): SpectrumScheduleMode {
  const hasBreath = input.breathMode !== "off";
  if (input.reducedMotion || input.visualsPaused) {
    return hasBreath ? "interval" : "static";
  }
  if (!input.isPlaying && !hasBreath) {
    return "static";
  }
  return "raf";
}

/** True only when the spectrum canvas itself should animate live motion. */
export function shouldAnimateSpectrum(input: SpectrumMotionInput): boolean {
  return !input.reducedMotion && !input.visualsPaused && input.isPlaying;
}

export interface SpectrumSchedulerHooks {
  onFrame: (now: number) => void;
  now?: () => number;
  requestFrame?: (cb: (now: number) => void) => number;
  cancelFrame?: (id: number) => void;
  setIntervalFn?: (cb: () => void, ms: number) => ReturnType<typeof setInterval>;
  clearIntervalFn?: (id: ReturnType<typeof setInterval>) => void;
  intervalMs?: number;
}

export interface SpectrumScheduler {
  sync: (input: SpectrumMotionInput) => SpectrumScheduleMode;
  getMode: () => SpectrumScheduleMode | null;
  dispose: () => void;
}

/**
 * Manages transitions between static, 250ms interval, and rAF loops so that
 * toggling audio playback, breathing pacer, user pause, or dynamic
 * `prefers-reduced-motion` never leaks timers or freezes the breathing pacer.
 */
export function createSpectrumScheduler(
  hooks: SpectrumSchedulerHooks,
): SpectrumScheduler {
  const nowFn = hooks.now ?? (() => performance.now());
  const requestFrame =
    hooks.requestFrame ?? ((cb: (ts: number) => void) => requestAnimationFrame(cb));
  const cancelFrame =
    hooks.cancelFrame ?? ((id: number) => cancelAnimationFrame(id));
  const setIntervalFn =
    hooks.setIntervalFn ?? ((cb: () => void, ms: number) => setInterval(cb, ms));
  const clearIntervalFn =
    hooks.clearIntervalFn ?? ((id: ReturnType<typeof setInterval>) => clearInterval(id));
  const intervalMs = hooks.intervalMs ?? PACER_INTERVAL_MS;

  let currentMode: SpectrumScheduleMode | null = null;
  let rafId: number | null = null;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  function stopTimers(): void {
    if (rafId !== null) {
      cancelFrame(rafId);
      rafId = null;
    }
    if (intervalId !== null) {
      clearIntervalFn(intervalId);
      intervalId = null;
    }
  }

  function sync(input: SpectrumMotionInput): SpectrumScheduleMode {
    const nextMode = resolveSpectrumSchedule(input);

    if (nextMode === "static") {
      stopTimers();
      currentMode = "static";
      hooks.onFrame(nowFn());
      return nextMode;
    }

    if (nextMode === currentMode) {
      return nextMode;
    }

    stopTimers();
    currentMode = nextMode;

    if (nextMode === "interval") {
      hooks.onFrame(nowFn());
      intervalId = setIntervalFn(() => {
        hooks.onFrame(nowFn());
      }, intervalMs);
      return nextMode;
    }

    const loop = (ts: number) => {
      if (currentMode !== "raf") return;
      hooks.onFrame(ts);
      if (currentMode === "raf") {
        rafId = requestFrame(loop);
      }
    };
    rafId = requestFrame(loop);
    return nextMode;
  }

  function dispose(): void {
    stopTimers();
    currentMode = null;
  }

  return {
    sync,
    getMode: () => currentMode,
    dispose,
  };
}
