import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { RegulatorState } from "./state.ts";

// Dynamic import so the module is re-evaluated each time we mutate env vars
async function loadCreateEngineManager() {
  // Force re-import by appending a cache-bust query (tsx/esm respects this)
  const { createEngineManager } = await import("./engine-manager.ts");
  return createEngineManager;
}

describe("createEngineManager — unavailable engine fallback", () => {
  let origPath: string | undefined;

  afterEach(() => {
    if (origPath === undefined) {
      delete process.env.SONIC_RUNTIME_PATH;
    } else {
      process.env.SONIC_RUNTIME_PATH = origPath;
    }
  });

  it("uses unavailable engine and sets runtime_missing error when SONIC_RUNTIME_PATH is unset", async () => {
    origPath = process.env.SONIC_RUNTIME_PATH;
    delete process.env.SONIC_RUNTIME_PATH;

    const createEngineManager = await loadCreateEngineManager();
    const state = new RegulatorState();
    const manager = await createEngineManager(state);

    try {
      assert.ok(manager.engine, "engine should be set");
      assert.strictEqual(manager.sidecar, null, "sidecar should be null on unavailable engine path");
      const err = state.current.error;
      assert.ok(err !== null, "error should be set");
      assert.strictEqual(err!.code, "runtime_missing");
      assert.ok(err!.message.length > 0);
      assert.deepEqual(await manager.engine.get_devices(), []);
      await assert.rejects(manager.engine.play(
        { kind: "asset", asset_ref: "rain" },
        { loop: true, initial_volume: 0.1 },
      ), /Audio engine not found/);
    } finally {
      manager.dispose();
    }
  });

  it("uses unavailable engine when SONIC_RUNTIME_PATH points to non-existent file", async () => {
    origPath = process.env.SONIC_RUNTIME_PATH;
    process.env.SONIC_RUNTIME_PATH = "/nonexistent/path/to/sonic-runtime-binary";

    const createEngineManager = await loadCreateEngineManager();
    const state = new RegulatorState();
    const manager = await createEngineManager(state);

    try {
      assert.ok(manager.engine, "engine should be set");
      assert.strictEqual(manager.sidecar, null, "sidecar should be null");
      const err = state.current.error;
      assert.ok(err !== null, "error should be set for missing runtime");
    } finally {
      manager.dispose();
    }
  });

  it("dispose() is idempotent — calling twice does not throw", async () => {
    origPath = process.env.SONIC_RUNTIME_PATH;
    delete process.env.SONIC_RUNTIME_PATH;

    const createEngineManager = await loadCreateEngineManager();
    const state = new RegulatorState();
    const manager = await createEngineManager(state);

    // First dispose
    assert.doesNotThrow(() => manager.dispose());
    // Second dispose — should be a no-op
    assert.doesNotThrow(() => manager.dispose());
  });
});

describe("FT-S-015: clearAllLayers on engine restart", () => {
  it("clearAllLayers() removes all layers and emits change", () => {
    const state = new RegulatorState();
    state.addLayer("heavy-rain", "pb-1", 0.8);
    state.addLayer("brook", "pb-2", 0.5);
    assert.strictEqual(state.current.layers.length, 2);

    let changeEmitted = false;
    state.once("change", () => { changeEmitted = true; });

    state.clearAllLayers();

    assert.strictEqual(state.current.layers.length, 0);
    assert.ok(changeEmitted, "change event should be emitted after clearAllLayers");
  });

  it("clearAllLayers() is idempotent when already empty", () => {
    const state = new RegulatorState();
    assert.strictEqual(state.current.layers.length, 0);
    assert.doesNotThrow(() => state.clearAllLayers());
    assert.strictEqual(state.current.layers.length, 0);
  });

  it("after clearAllLayers(), new layers can be added normally", () => {
    const state = new RegulatorState();
    state.addLayer("ocean", "pb-1", 1.0);
    state.clearAllLayers();
    state.addLayer("campfire", "pb-2", 0.7);
    assert.strictEqual(state.current.layers.length, 1);
    assert.strictEqual(state.current.layers[0].soundId, "campfire");
  });
});
