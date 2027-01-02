import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PACER_INTERVAL_MS,
  SPECTRUM_PAUSED_STORAGE_KEY,
  createSpectrumScheduler,
  readSpectrumPaused,
  resolveSpectrumSchedule,
  shouldAnimateSpectrum,
  writeSpectrumPaused,
} from "../src/lib/spectrum-motion.ts";

describe("spectrum canvas pause & motion controls (a105d0b5)", () => {
  it("persists and restores spectrum pause preference and degrades cleanly on storage errors", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    assert.strictEqual(readSpectrumPaused(storage), false);
    writeSpectrumPaused(true, storage);
    assert.strictEqual(store.get(SPECTRUM_PAUSED_STORAGE_KEY), "true");
    assert.strictEqual(readSpectrumPaused(storage), true);

    writeSpectrumPaused(false, storage);
    assert.strictEqual(store.get(SPECTRUM_PAUSED_STORAGE_KEY), "false");
    assert.strictEqual(readSpectrumPaused(storage), false);

    store.set(SPECTRUM_PAUSED_STORAGE_KEY, "1");
    assert.strictEqual(readSpectrumPaused(storage), true);

    assert.strictEqual(readSpectrumPaused(null), false);
    assert.doesNotThrow(() => writeSpectrumPaused(true, null));

    const throwingStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    assert.strictEqual(readSpectrumPaused(throwingStorage), false);
    assert.doesNotThrow(() => writeSpectrumPaused(true, throwingStorage));
  });

  it("never auto-starts continuous rAF when audio is paused and breathing pacer is off", () => {
    assert.strictEqual(
      resolveSpectrumSchedule({
        isPlaying: false,
        breathMode: "off",
        reducedMotion: false,
        visualsPaused: false,
      }),
      "static",
    );
    assert.strictEqual(
      shouldAnimateSpectrum({
        isPlaying: false,
        breathMode: "off",
        reducedMotion: false,
        visualsPaused: false,
      }),
      false,
    );
  });

  it("uses rAF only when motion is allowed and playback or breathing pacer is active", () => {
    assert.strictEqual(
      resolveSpectrumSchedule({
        isPlaying: true,
        breathMode: "off",
        reducedMotion: false,
        visualsPaused: false,
      }),
      "raf",
    );
    assert.strictEqual(
      shouldAnimateSpectrum({
        isPlaying: true,
        breathMode: "off",
        reducedMotion: false,
        visualsPaused: false,
      }),
      true,
    );

    assert.strictEqual(
      resolveSpectrumSchedule({
        isPlaying: false,
        breathMode: "coherent",
        reducedMotion: false,
        visualsPaused: false,
      }),
      "raf",
    );
    assert.strictEqual(
      shouldAnimateSpectrum({
        isPlaying: false,
        breathMode: "coherent",
        reducedMotion: false,
        visualsPaused: false,
      }),
      false,
    );
  });

  it("falls back to static or 250ms pacer interval when visuals are paused or reduced-motion is enabled", () => {
    assert.strictEqual(
      resolveSpectrumSchedule({
        isPlaying: true,
        breathMode: "off",
        reducedMotion: false,
        visualsPaused: true,
      }),
      "static",
    );
    assert.strictEqual(
      resolveSpectrumSchedule({
        isPlaying: true,
        breathMode: "box",
        reducedMotion: false,
        visualsPaused: true,
      }),
      "interval",
    );
    assert.strictEqual(
      resolveSpectrumSchedule({
        isPlaying: true,
        breathMode: "off",
        reducedMotion: true,
        visualsPaused: false,
      }),
      "static",
    );
    assert.strictEqual(
      resolveSpectrumSchedule({
        isPlaying: false,
        breathMode: "4-7-8",
        reducedMotion: true,
        visualsPaused: false,
      }),
      "interval",
    );
    assert.strictEqual(
      shouldAnimateSpectrum({
        isPlaying: true,
        breathMode: "box",
        reducedMotion: false,
        visualsPaused: true,
      }),
      false,
    );
    assert.strictEqual(
      shouldAnimateSpectrum({
        isPlaying: true,
        breathMode: "box",
        reducedMotion: true,
        visualsPaused: false,
      }),
      false,
    );
  });

  it("scheduler handles idle load, user pause, and dynamic prefers-reduced-motion without freezing pacer", () => {
    let clock = 1000;
    const frames: number[] = [];

    let nextRafId = 1;
    const rafCallbacks = new Map<number, (ts: number) => void>();
    let nextIntervalId = 1;
    const intervalCallbacks = new Map<number, { cb: () => void; ms: number }>();

    const scheduler = createSpectrumScheduler({
      onFrame: (ts) => frames.push(ts),
      now: () => clock,
      requestFrame: (cb) => {
        const id = nextRafId++;
        rafCallbacks.set(id, cb);
        return id;
      },
      cancelFrame: (id) => {
        rafCallbacks.delete(id);
      },
      setIntervalFn: (cb, ms) => {
        const id = nextIntervalId++;
        intervalCallbacks.set(id, { cb, ms });
        return id as unknown as ReturnType<typeof setInterval>;
      },
      clearIntervalFn: (id) => {
        intervalCallbacks.delete(id as unknown as number);
      },
    });

    // 1. Idle page load: 1 static frame, 0 rAFs, 0 intervals
    assert.strictEqual(
      scheduler.sync({ isPlaying: false, breathMode: "off", reducedMotion: false, visualsPaused: false }),
      "static",
    );
    assert.strictEqual(scheduler.getMode(), "static");
    assert.strictEqual(frames.length, 1);
    assert.strictEqual(rafCallbacks.size, 0);
    assert.strictEqual(intervalCallbacks.size, 0);

    // 2. Start playback + breathing pacer -> switches to rAF
    assert.strictEqual(
      scheduler.sync({ isPlaying: true, breathMode: "box", reducedMotion: false, visualsPaused: false }),
      "raf",
    );
    assert.strictEqual(rafCallbacks.size, 1);
    assert.strictEqual(intervalCallbacks.size, 0);

    // Same-mode sync does not duplicate timers
    scheduler.sync({ isPlaying: true, breathMode: "box", reducedMotion: false, visualsPaused: false });
    assert.strictEqual(rafCallbacks.size, 1);

    // Run one rAF frame
    const [[rafId, rafCb]] = Array.from(rafCallbacks.entries());
    rafCallbacks.delete(rafId);
    clock = 1016;
    rafCb(clock);
    assert.strictEqual(frames.length, 2);
    assert.strictEqual(rafCallbacks.size, 1, "rAF re-scheduled while active");

    // 3. Dynamic prefers-reduced-motion toggle ON -> cancels rAF and starts 250ms pacer interval!
    clock = 1050;
    assert.strictEqual(
      scheduler.sync({ isPlaying: true, breathMode: "box", reducedMotion: true, visualsPaused: false }),
      "interval",
    );
    assert.strictEqual(rafCallbacks.size, 0, "rAF must be cancelled on reduced-motion change");
    assert.strictEqual(intervalCallbacks.size, 1, "interval must start so breathing pacer does not freeze");
    const [[, intervalEntry]] = Array.from(intervalCallbacks.entries());
    assert.strictEqual(intervalEntry.ms, PACER_INTERVAL_MS);

    // Interval tick advances the breathing pacer
    clock = 1300;
    intervalEntry.cb();
    assert.strictEqual(frames[frames.length - 1], 1300);

    // 4. Dynamic prefers-reduced-motion toggle OFF, user pauses visuals while pacer off -> static
    clock = 1400;
    assert.strictEqual(
      scheduler.sync({ isPlaying: true, breathMode: "off", reducedMotion: false, visualsPaused: true }),
      "static",
    );
    assert.strictEqual(rafCallbacks.size, 0);
    assert.strictEqual(intervalCallbacks.size, 0);

    // 5. User resumes visuals while playing -> returns to rAF
    assert.strictEqual(
      scheduler.sync({ isPlaying: true, breathMode: "off", reducedMotion: false, visualsPaused: false }),
      "raf",
    );
    assert.strictEqual(rafCallbacks.size, 1);

    // 6. Dispose cleans up everything
    scheduler.dispose();
    assert.strictEqual(rafCallbacks.size, 0);
    assert.strictEqual(intervalCallbacks.size, 0);
    assert.strictEqual(scheduler.getMode(), null);
  });
});
