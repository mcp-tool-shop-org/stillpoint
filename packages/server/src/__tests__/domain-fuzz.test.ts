import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import fc from "fast-check";
import { RegulatorState } from "../state.ts";
import {
  SOUNDS,
  findSound,
  invalidateCatalog,
  scanCustomSounds,
  soundAssetRef,
} from "../presets.ts";
import * as presetStore from "../preset-store.ts";
import { createServer, listenLocal } from "../server.ts";

const FUZZ_SEED = 20261207;

function makeMockEngine() {
  let counter = 0;
  return {
    play: async (_source: unknown, _opts: unknown) => `fuzz-pb-${counter++}`,
    stop: async (_pbId: string) => {},
    set_volume: async (_pbId: string, _vol: number) => {},
    get_devices: async () => [],
    dispose: () => {},
    handlePlaybackEnded: (_pbId: string, _reason: unknown) => {},
  };
}

function startServer(
  engine: ReturnType<typeof makeMockEngine>,
  state: RegulatorState,
): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const app = createServer(engine as never, state);
    const http = listenLocal(app, 0, () => {
      const { address, port } = http.address() as AddressInfo;
      assert.equal(address, "127.0.0.1");
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((res, rej) =>
            http.close((err) => (err ? rej(err) : res())),
          ),
      });
    });
    http.on("error", reject);
  });
}

it("serves the health endpoint on the production loopback listener", async () => {
  const server = await startServer(makeMockEngine(), new RegulatorState());
  try {
    const response = await fetch(server.url + "/health");
    assert.equal(response.status, 200);
    assert.equal((await response.json()).ok, true);
  } finally {
    await server.close();
  }
});

describe("Fuzz: RegulatorState invariants", () => {
  it("setMasterVolume always clamps any finite number into [0, 1]", () => {
    fc.assert(
      fc.property(
        fc.double({ noNaN: true, noDefaultInfinity: true }),
        (level) => {
          const state = new RegulatorState();
          state.setMasterVolume(level);
          const actual = state.current.masterVolume;
          assert.ok(actual >= 0 && actual <= 1, `out of range: ${actual}`);
          assert.strictEqual(actual, Math.max(0, Math.min(1, level)));
        },
      ),
      { seed: FUZZ_SEED, numRuns: 200 },
    );
  });

  it("setLayerVolume clamps existing layers to [0, 1] and is a no-op for unknown playbackIds", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 32 }),
        fc.string({ minLength: 1, maxLength: 32 }),
        fc.double({ noNaN: true, noDefaultInfinity: true }),
        (pbId, otherId, level) => {
          const state = new RegulatorState();
          state.addLayer("heavy-rain", pbId, 0.5);

          let emits = 0;
          state.on("change", () => {
            emits++;
          });

          if (otherId !== pbId) {
            state.setLayerVolume(otherId, level);
            assert.strictEqual(emits, 0);
            assert.strictEqual(state.current.layers[0].volume, 0.5);
          }

          state.setLayerVolume(pbId, level);
          assert.strictEqual(emits, 1);
          const v = state.current.layers[0].volume;
          assert.ok(v >= 0 && v <= 1);
          assert.strictEqual(v, Math.max(0, Math.min(1, level)));
        },
      ),
      { seed: FUZZ_SEED + 1, numRuns: 200 },
    );
  });

  it("arbitrary mixer operation sequences preserve model & snapshot isolation invariants", () => {
    type Op =
      | { kind: "add"; soundId: string; playbackId: string; volume: number }
      | { kind: "remove"; playbackId: string }
      | { kind: "removeBySound"; soundId: string }
      | { kind: "setVol"; playbackId: string; volume: number }
      | { kind: "clear" }
      | { kind: "device"; deviceId: string | null }
      | { kind: "master"; level: number }
      | { kind: "timer"; minutes: number }
      | { kind: "clearTimer" }
      | { kind: "error"; code: string; message: string }
      | { kind: "clearError" };

    const soundArb = fc.constantFrom("heavy-rain", "brook", "ocean", "campfire", "white-noise");
    const pbArb = fc.constantFrom("pb-1", "pb-2", "pb-3", "pb-4", "pb-5");
    const finiteVol = fc.double({ min: -5, max: 5, noNaN: true });

    const opArb: fc.Arbitrary<Op> = fc.oneof(
      fc.record({ kind: fc.constant("add" as const), soundId: soundArb, playbackId: pbArb, volume: fc.double({ min: 0, max: 1, noNaN: true }) }),
      fc.record({ kind: fc.constant("remove" as const), playbackId: pbArb }),
      fc.record({ kind: fc.constant("removeBySound" as const), soundId: soundArb }),
      fc.record({ kind: fc.constant("setVol" as const), playbackId: pbArb, volume: finiteVol }),
      fc.record({ kind: fc.constant("clear" as const) }),
      fc.record({ kind: fc.constant("device" as const), deviceId: fc.option(fc.string({ maxLength: 24 }), { nil: null }) }),
      fc.record({ kind: fc.constant("master" as const), level: finiteVol }),
      fc.record({ kind: fc.constant("timer" as const), minutes: fc.integer({ min: 1, max: 480 }) }),
      fc.record({ kind: fc.constant("clearTimer" as const) }),
      fc.record({ kind: fc.constant("error" as const), code: fc.string({ minLength: 1, maxLength: 16 }), message: fc.string({ maxLength: 32 }) }),
      fc.record({ kind: fc.constant("clearError" as const) }),
    );

    fc.assert(
      fc.property(fc.array(opArb, { minLength: 1, maxLength: 40 }), (ops) => {
        const state = new RegulatorState();
        let expectedLayers: { soundId: string; playbackId: string; volume: number }[] = [];
        let expectedDevice: string | null = null;
        let expectedMaster = 1.0;
        let hasError = false;

        for (const op of ops) {
          switch (op.kind) {
            case "add":
              state.addLayer(op.soundId, op.playbackId, op.volume);
              expectedLayers.push({
                soundId: op.soundId,
                playbackId: op.playbackId,
                volume: op.volume,
              });
              hasError = false;
              break;
            case "remove":
              state.removeLayer(op.playbackId);
              expectedLayers = expectedLayers.filter((l) => l.playbackId !== op.playbackId);
              break;
            case "removeBySound": {
              const removed = state.removeLayerBySound(op.soundId);
              const idx = expectedLayers.findIndex((l) => l.soundId === op.soundId);
              if (idx === -1) {
                assert.strictEqual(removed, undefined);
              } else {
                const [exp] = expectedLayers.splice(idx, 1);
                assert.deepStrictEqual(removed, exp);
              }
              break;
            }
            case "setVol": {
              state.setLayerVolume(op.playbackId, op.volume);
              const target = expectedLayers.find((l) => l.playbackId === op.playbackId);
              if (target) {
                target.volume = Math.max(0, Math.min(1, op.volume));
              }
              break;
            }
            case "clear":
              state.clearAllLayers();
              expectedLayers = [];
              break;
            case "device":
              state.setDevice(op.deviceId);
              expectedDevice = op.deviceId;
              break;
            case "master":
              state.setMasterVolume(op.level);
              expectedMaster = Math.max(0, Math.min(1, op.level));
              break;
            case "timer":
              state.setTimer(op.minutes);
              assert.ok(state.current.timer !== null);
              break;
            case "clearTimer":
              state.clearTimer();
              assert.strictEqual(state.current.timer, null);
              break;
            case "error":
              state.setError(op.code, op.message);
              hasError = true;
              break;
            case "clearError": {
              let emitted = 0;
              const listener = () => {
                emitted++;
              };
              state.on("change", listener);
              state.clearError();
              state.off("change", listener);
              assert.strictEqual(emitted, hasError ? 1 : 0);
              hasError = false;
              break;
            }
          }

          const snap = state.current;
          assert.deepStrictEqual(snap.layers, expectedLayers);
          assert.strictEqual(snap.deviceId, expectedDevice);
          assert.strictEqual(snap.masterVolume, expectedMaster);
          assert.ok(snap.masterVolume >= 0 && snap.masterVolume <= 1);
          assert.strictEqual(snap.error !== null, hasError);

          for (const sid of ["heavy-rain", "brook", "ocean", "campfire", "white-noise"]) {
            assert.strictEqual(
              state.hasSound(sid),
              expectedLayers.some((l) => l.soundId === sid),
            );
          }

          // Snapshot deep-copy isolation check
          if (snap.layers.length > 0) {
            const origVol = snap.layers[0].volume;
            snap.layers[0].volume = -999;
            assert.strictEqual(state.current.layers[0].volume, origVol);
          }
          if (snap.timer) {
            const origEnd = snap.timer.endTime;
            snap.timer.endTime = -1;
            assert.strictEqual(state.current.timer?.endTime, origEnd);
          }
        }
      }),
      { seed: FUZZ_SEED + 2, numRuns: 150 },
    );
  });
});

describe("Fuzz: sound catalog & path traversal guards", () => {
  it("soundAssetRef rejects every custom sound ID containing traversal, separators, NUL, or empty stem", () => {
    const origCustom = process.env.STILLPOINT_CUSTOM_PATH;
    process.env.STILLPOINT_CUSTOM_PATH = "/safe/custom";
    try {
      const badToken = fc.constantFrom("/", "\\", "..", "\0");
      const badStem = fc.oneof(
        fc.constant(""),
        fc
          .tuple(
            fc.string({ maxLength: 16 }),
            badToken,
            fc.string({ maxLength: 16 }),
          )
          .map(([a, tok, b]) => `${a}${tok}${b}`),
      );

      fc.assert(
        fc.property(badStem, (stem) => {
          assert.throws(
            () =>
              soundAssetRef({
                id: `custom:${stem}`,
                name: "Bad",
                category: "Custom",
              }),
            /Invalid custom sound id/,
          );
        }),
        { seed: FUZZ_SEED + 3, numRuns: 200 },
      );
    } finally {
      if (origCustom === undefined) delete process.env.STILLPOINT_CUSTOM_PATH;
      else process.env.STILLPOINT_CUSTOM_PATH = origCustom;
    }
  });

  it("soundAssetRef produces normalized file:/// URIs without backslashes for safe custom stems", () => {
    const origCustom = process.env.STILLPOINT_CUSTOM_PATH;
    process.env.STILLPOINT_CUSTOM_PATH = "C:\\audio\\custom";
    try {
      const safeStem = fc
        .stringMatching(/^[a-zA-Z0-9_-]{1,40}$/)
        .filter((s) => !s.includes(".."));

      fc.assert(
        fc.property(safeStem, (stem) => {
          const ref = soundAssetRef({
            id: `custom:${stem}`,
            name: stem,
            category: "Custom",
          });
          assert.ok(ref.startsWith("file:///"), `unexpected prefix: ${ref}`);
          assert.ok(ref.endsWith(`/${stem}.wav`), `unexpected suffix: ${ref}`);
          assert.ok(!ref.includes("\\"), `backslash leaked into URI: ${ref}`);
        }),
        { seed: FUZZ_SEED + 4, numRuns: 150 },
      );
    } finally {
      if (origCustom === undefined) delete process.env.STILLPOINT_CUSTOM_PATH;
      else process.env.STILLPOINT_CUSTOM_PATH = origCustom;
    }
  });

  it("findSound never throws for arbitrary IDs and matches built-in catalog exactly", () => {
    const origCustom = process.env.STILLPOINT_CUSTOM_PATH;
    process.env.STILLPOINT_CUSTOM_PATH = "/nonexistent/stillpoint-fuzz-dir";
    const builtinIds = new Set(SOUNDS.map((s) => s.id));
    try {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.string({ maxLength: 64 }),
            fc.constantFrom(...SOUNDS.map((s) => s.id)),
            fc.string({ maxLength: 32 }).map((s) => `custom:${s}`),
          ),
          (id) => {
            const found = findSound(id);
            if (builtinIds.has(id)) {
              assert.ok(found !== undefined);
              assert.strictEqual(found!.id, id);
            } else {
              assert.strictEqual(found, undefined);
            }
          },
        ),
        { seed: FUZZ_SEED + 5, numRuns: 200 },
      );
    } finally {
      if (origCustom === undefined) delete process.env.STILLPOINT_CUSTOM_PATH;
      else process.env.STILLPOINT_CUSTOM_PATH = origCustom;
    }
  });

  it("scanCustomSounds never throws on arbitrary valid or malformed _meta.json payloads", () => {
    const origCustom = process.env.STILLPOINT_CUSTOM_PATH;
    const tmpDir = mkdtempSync(join(tmpdir(), "stillpoint-fuzz-meta-"));
    writeFileSync(join(tmpDir, "ambient-test.wav"), "");
    process.env.STILLPOINT_CUSTOM_PATH = tmpDir;
    invalidateCatalog();

    try {
      const payloadArb = fc.oneof(
        fc.string({ maxLength: 200 }),
        fc.jsonValue().map((v) => JSON.stringify(v)),
        fc
          .record({
            name: fc.jsonValue(),
            category: fc.jsonValue(),
          })
          .map((o) => JSON.stringify({ "ambient-test": o })),
        fc
          .record({
            name: fc.string({ minLength: 1, maxLength: 24 }),
            category: fc.string({ minLength: 1, maxLength: 24 }),
          })
          .map((o) => JSON.stringify({ "ambient-test": o })),
      );

      fc.assert(
        fc.property(payloadArb, (rawMeta) => {
          writeFileSync(join(tmpDir, "_meta.json"), rawMeta, "utf-8");
          const sounds = scanCustomSounds();
          assert.strictEqual(sounds.length, 1);
          assert.strictEqual(sounds[0].id, "custom:ambient-test");
          assert.strictEqual(typeof sounds[0].name, "string");
          assert.ok(sounds[0].name.trim().length > 0);
          assert.strictEqual(typeof sounds[0].category, "string");
          assert.ok(sounds[0].category.trim().length > 0);
        }),
        { seed: FUZZ_SEED + 6, numRuns: 100 },
      );
    } finally {
      invalidateCatalog();
      if (origCustom === undefined) delete process.env.STILLPOINT_CUSTOM_PATH;
      else process.env.STILLPOINT_CUSTOM_PATH = origCustom;
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("Fuzz: preset-store persistence & corruption resilience", () => {
  it("save/load/list/remove round-trips arbitrary preset payloads cleanly", () => {
    const origData = process.env.STILLPOINT_DATA_PATH;
    const tmpDir = mkdtempSync(join(tmpdir(), "stillpoint-fuzz-presets-"));
    process.env.STILLPOINT_DATA_PATH = tmpDir;

    try {
      const layerArb = fc
        .record({
          soundId: fc.constantFrom(...SOUNDS.map((s) => s.id)),
          volume: fc.double({ min: 0, max: 1, noNaN: true }).map((v) => (Object.is(v, -0) ? 0 : v)),
        })
        .map(({ soundId, volume }) => ({ soundId, volume }));

      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 60 }),
          fc.array(layerArb, { maxLength: 8 }),
          (name, layers) => {
            const saved = presetStore.save(name, layers);
            assert.strictEqual(saved.name, name);
            assert.deepStrictEqual(saved.layers, layers);

            const loaded = presetStore.load(saved.id);
            assert.deepStrictEqual(loaded, saved);
            assert.ok(presetStore.list().some((p) => p.id === saved.id));

            assert.strictEqual(presetStore.remove(saved.id), true);
            assert.strictEqual(presetStore.remove(saved.id), false);
            assert.strictEqual(presetStore.load(saved.id), undefined);
          },
        ),
        { seed: FUZZ_SEED + 7, numRuns: 50 },
      );
    } finally {
      if (origData === undefined) delete process.env.STILLPOINT_DATA_PATH;
      else process.env.STILLPOINT_DATA_PATH = origData;
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("list() returns [] and never throws on arbitrary malformed presets.json content", () => {
    const origData = process.env.STILLPOINT_DATA_PATH;
    const tmpDir = mkdtempSync(join(tmpdir(), "stillpoint-fuzz-corrupt-"));
    process.env.STILLPOINT_DATA_PATH = tmpDir;

    try {
      const corruptPayload = fc.oneof(
        fc.string({ maxLength: 200 }).filter((s) => {
          try {
            return !Array.isArray(JSON.parse(s));
          } catch {
            return true;
          }
        }),
        fc.jsonValue().filter((v) => !Array.isArray(v)).map((v) => JSON.stringify(v)),
      );

      fc.assert(
        fc.property(corruptPayload, (raw) => {
          writeFileSync(join(tmpDir, "presets.json"), raw, "utf-8");
          const items = presetStore.list();
          assert.deepStrictEqual(items, []);
        }),
        { seed: FUZZ_SEED + 8, numRuns: 60 },
      );
    } finally {
      if (origData === undefined) delete process.env.STILLPOINT_DATA_PATH;
      else process.env.STILLPOINT_DATA_PATH = origData;
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("Fuzz: HTTP API validation boundaries", () => {
  let url: string;
  let close: () => Promise<void>;
  let state: RegulatorState;

  before(async () => {
    state = new RegulatorState();
    const engine = makeMockEngine();
    ({ url, close } = await startServer(engine, state));
  });

  after(async () => {
    await fetch(`${url}/api/timer`, { method: "DELETE" }).catch(() => {});
    await close();
  });

  it("POST /api/volume/master rejects invalid levels with 400 and never mutates state", async () => {
    state.setMasterVolume(0.42);
    const invalidLevel = fc.oneof(
      fc.double({ min: 1.0001, max: 1e6, noNaN: true }),
      fc.double({ min: -1e6, max: -0.0001, noNaN: true }),
      fc.string({ maxLength: 24 }),
      fc.boolean(),
      fc.constant(null),
      fc.constant({}),
      fc.constant([]),
    );

    await fc.assert(
      fc.asyncProperty(invalidLevel, async (level) => {
        const res = await fetch(`${url}/api/volume/master`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ level }),
        });
        assert.strictEqual(res.status, 400);
        assert.strictEqual(state.current.masterVolume, 0.42);
      }),
      { seed: FUZZ_SEED + 9, numRuns: 25 },
    );
  });

  it("POST /api/timer rejects out-of-range or non-numeric minutes with 400", async () => {
    const invalidMinutes = fc.oneof(
      fc.double({ min: -1e5, max: 0, noNaN: true }),
      fc.double({ min: 480.001, max: 1e5, noNaN: true }),
      fc.string({ maxLength: 20 }),
      fc.boolean(),
      fc.constant(null),
    );

    await fc.assert(
      fc.asyncProperty(invalidMinutes, async (minutes) => {
        const res = await fetch(`${url}/api/timer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ minutes }),
        });
        assert.strictEqual(res.status, 400);
        assert.strictEqual(state.current.timer, null);
      }),
      { seed: FUZZ_SEED + 10, numRuns: 25 },
    );
  });

  it("POST /api/layers/add rejects traversal and unknown soundIds without adding layers", async () => {
    const builtinIds = new Set(SOUNDS.map((s) => s.id));
    const badSoundId = fc
      .oneof(
        fc.constant("../etc/passwd"),
        fc.constant("custom:../secret"),
        fc.constant("custom:a\\b"),
        fc.string({ maxLength: 32 }),
      )
      .filter((s) => !builtinIds.has(s));

    await fc.assert(
      fc.asyncProperty(badSoundId, async (soundId) => {
        const res = await fetch(`${url}/api/layers/add`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ soundId }),
        });
        assert.ok(res.status === 400 || res.status === 404, `unexpected status ${res.status}`);
        assert.strictEqual(state.current.layers.length, 0);
      }),
      { seed: FUZZ_SEED + 11, numRuns: 25 },
    );
  });

  it("POST /api/device rejects non-string non-null deviceId values with 400", async () => {
    const invalidDevice = fc.oneof(
      fc.integer(),
      fc.boolean(),
      fc.constant({}),
      fc.constant([]),
    );

    await fc.assert(
      fc.asyncProperty(invalidDevice, async (deviceId) => {
        const res = await fetch(`${url}/api/device`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deviceId }),
        });
        assert.strictEqual(res.status, 400);
      }),
      { seed: FUZZ_SEED + 12, numRuns: 20 },
    );
  });
});
