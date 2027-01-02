import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { api, type MixerState, type Preset, type SoundCatalog } from "../src/lib/api.ts";
import {
  CONNECTION_LOST_ERROR,
  createRegulatorError,
  extractErrorMessage,
  type RegulatorError,
} from "../src/lib/regulator-errors.ts";
import {
  computeTimerTick,
  FADE_OUT_WINDOW_SEC,
  loadLocalPresets,
  LOCAL_PRESETS_KEY,
  MAX_LOCAL_PRESETS,
  mergeCatalogTaglines,
  removeLocalPreset,
  saveLocalPresets,
  shareMixLink,
  upsertLocalPreset,
  type StorageLike,
} from "../src/lib/regulator-helpers.ts";
import {
  createBrowserAudioAdapter,
  createServerAudioAdapter,
  handleSseDisconnect,
  type BrowserEngineLike,
  type EngineMode,
  type ServerApiLike,
} from "../src/lib/regulator-adapters.ts";
import {
  buildStaticCatalog,
  CURATED_SCENES,
  type EngineSnapshot,
} from "../src/lib/stillpoint-audio-core.mjs";

function makeMemoryStorage(): { store: Map<string, string>; storage: StorageLike } {
  const store = new Map<string, string>();
  return {
    store,
    storage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
}

function makeFakeEngine(initial?: Partial<EngineSnapshot>): {
  engine: BrowserEngineLike;
  calls: string[];
  snapshot: EngineSnapshot;
  failNext: (method: string, err: Error) => void;
} {
  const calls: string[] = [];
  const failures = new Map<string, Error>();
  const snapshot: EngineSnapshot = {
    audioState: "running",
    paused: false,
    masterVolume: 0.8,
    masterWarmth: 0.5,
    masterMuted: false,
    soloSoundId: null,
    layers: [],
    ...initial,
  };

  const maybeFail = (method: string) => {
    const err = failures.get(method);
    if (err) {
      failures.delete(method);
      throw err;
    }
  };

  const engine: BrowserEngineLike = {
    async addLayer(soundId, options) {
      calls.push(`addLayer:${soundId}:${options?.volume ?? ""}`);
      maybeFail("addLayer");
      const playbackId = `pb-${soundId}`;
      snapshot.layers.push({
        soundId,
        playbackId,
        volume: options?.volume ?? 0.5,
        pan: options?.pan ?? 0,
        tone: options?.tone ?? 0.5,
        muted: false,
        solo: false,
      });
      return playbackId;
    },
    removeLayer(id) {
      calls.push(`removeLayer:${id}`);
      snapshot.layers = snapshot.layers.filter((l) => l.playbackId !== id);
      return true;
    },
    setLayerVolume(id, volume) {
      calls.push(`setLayerVolume:${id}:${volume}`);
      return true;
    },
    setLayerPan(id, pan) {
      calls.push(`setLayerPan:${id}:${pan}`);
      return true;
    },
    setLayerTone(id, tone) {
      calls.push(`setLayerTone:${id}:${tone}`);
      return true;
    },
    toggleMute(id) {
      calls.push(`toggleMute:${id}`);
      const layer = snapshot.layers.find((l) => l.playbackId === id);
      if (layer) layer.muted = !layer.muted;
      return true;
    },
    toggleSolo(id) {
      calls.push(`toggleSolo:${id}`);
      return true;
    },
    setMasterVolume(level) {
      calls.push(`setMasterVolume:${level}`);
      snapshot.masterVolume = level;
    },
    setMasterWarmth(warmth) {
      calls.push(`setMasterWarmth:${warmth}`);
      snapshot.masterWarmth = warmth;
    },
    toggleMasterMute() {
      snapshot.masterMuted = !snapshot.masterMuted;
      calls.push(`toggleMasterMute:${snapshot.masterMuted}`);
      return snapshot.masterMuted;
    },
    async togglePause() {
      calls.push("togglePause");
      maybeFail("togglePause");
      snapshot.paused = !snapshot.paused;
      return snapshot.paused;
    },
    async loadMix(layers) {
      calls.push(`loadMix:${layers.length}`);
      maybeFail("loadMix");
    },
    async loadScene(sceneId) {
      calls.push(`loadScene:${sceneId}`);
      maybeFail("loadScene");
      const scene = CURATED_SCENES.find((s) => s.id === sceneId) ?? CURATED_SCENES[0];
      return scene;
    },
    stopAll(fadeMs) {
      calls.push(`stopAll:${fadeMs ?? ""}`);
      snapshot.layers = [];
    },
    getSnapshot() {
      return snapshot;
    },
  };

  return {
    engine,
    calls,
    snapshot,
    failNext: (method, err) => {
      failures.set(method, err);
    },
  };
}

function makeFakeServerApi(): {
  api: ServerApiLike;
  calls: string[];
  failMethod: (method: keyof ServerApiLike, err: Error) => void;
} {
  const calls: string[] = [];
  const failures = new Map<string, Error>();

  const check = (method: string) => {
    const err = failures.get(method);
    if (err) {
      failures.delete(method);
      throw err;
    }
  };

  const serverApi: ServerApiLike = {
    async addLayer(soundId, volume, fadeMs) {
      calls.push(`addLayer:${soundId}:${volume ?? ""}:${fadeMs ?? ""}`);
      check("addLayer");
      return { playbackId: `srv-${soundId}` };
    },
    async removeLayer(playbackId) {
      calls.push(`removeLayer:${playbackId}`);
      check("removeLayer");
      return { ok: true };
    },
    async setLayerVolume(playbackId, level) {
      calls.push(`setLayerVolume:${playbackId}:${level}`);
      check("setLayerVolume");
      return { ok: true };
    },
    async stopAll() {
      calls.push("stopAll");
      check("stopAll");
      return { ok: true };
    },
    async setDevice(deviceId) {
      calls.push(`setDevice:${deviceId}`);
      check("setDevice");
      return { ok: true };
    },
    async setMasterVolume(level) {
      calls.push(`setMasterVolume:${level}`);
      check("setMasterVolume");
      return { ok: true };
    },
    async savePreset(name) {
      calls.push(`savePreset:${name}`);
      check("savePreset");
      return { id: `preset-${name}`, name, layers: [] };
    },
    async loadPreset(id) {
      calls.push(`loadPreset:${id}`);
      check("loadPreset");
      return { ok: true };
    },
    async deletePreset(id) {
      calls.push(`deletePreset:${id}`);
      check("deletePreset");
      return { ok: true };
    },
    async setTimer(seconds) {
      calls.push(`setTimer:${seconds}`);
      check("setTimer");
      return { endTime: Date.now() + seconds * 1000 };
    },
    async cancelTimer() {
      calls.push("cancelTimer");
      check("cancelTimer");
      return { ok: true };
    },
  };

  return {
    api: serverApi,
    calls,
    failMethod: (method, err) => {
      failures.set(method, err);
    },
  };
}

describe("regulator error helpers", () => {
  it("extracts messages from Error, string, and falls back on blank or unknown values", () => {
    assert.equal(extractErrorMessage(new Error("  Maximum 8 layers  "), "fallback"), "Maximum 8 layers");
    assert.equal(extractErrorMessage(new Error("   "), "fallback"), "fallback");
    assert.equal(extractErrorMessage("  Device busy  ", "fallback"), "Device busy");
    assert.equal(extractErrorMessage("", "fallback"), "fallback");
    assert.equal(extractErrorMessage(null, "fallback"), "fallback");
    assert.equal(extractErrorMessage({ unexpected: true }, "fallback"), "fallback");

    assert.deepEqual(
      createRegulatorError("layer_add_failed", new Error("rain is already playing"), "Could not add layer"),
      { code: "layer_add_failed", message: "rain is already playing" },
    );
    assert.equal(CONNECTION_LOST_ERROR.code, "connection_lost");
  });
});

describe("regulator helpers (presets, timer fade, catalog merge, share link)", () => {
  it("loads, saves, upserts (dedup + cap), and removes local presets safely", () => {
    const { store, storage } = makeMemoryStorage();
    assert.deepEqual(loadLocalPresets(storage), []);
    assert.deepEqual(loadLocalPresets(null), []);

    store.set(LOCAL_PRESETS_KEY, "{bad json");
    assert.deepEqual(loadLocalPresets(storage), []);

    store.set(LOCAL_PRESETS_KEY, JSON.stringify({ notAnArray: true }));
    assert.deepEqual(loadLocalPresets(storage), []);

    const throwingStorage: StorageLike = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("quota"); },
    };
    assert.deepEqual(loadLocalPresets(throwingStorage), []);
    assert.doesNotThrow(() => saveLocalPresets([], throwingStorage));
    assert.doesNotThrow(() => saveLocalPresets([], null));

    const first = upsertLocalPreset([], "  Rain Focus ", [{ soundId: "rain", volume: 0.6 }], "mix-1");
    assert.equal(first.length, 1);
    assert.equal(first[0].name, "Rain Focus");

    // Case-insensitive dedup replaces previous entry at head
    const second = upsertLocalPreset(first, "rain focus", [{ soundId: "wind", volume: 0.4 }], "mix-2");
    assert.equal(second.length, 1);
    assert.equal(second[0].id, "mix-2");

    // Caps at MAX_LOCAL_PRESETS
    let many: Preset[] = [];
    for (let i = 0; i < MAX_LOCAL_PRESETS + 5; i++) {
      many = upsertLocalPreset(many, `Mix ${i}`, [{ soundId: "rain", volume: 0.5 }], `mix-${i}`);
    }
    assert.equal(many.length, MAX_LOCAL_PRESETS);

    saveLocalPresets(second, storage);
    assert.deepEqual(loadLocalPresets(storage), second);

    assert.deepEqual(removeLocalPreset(second, "mix-2"), []);
  });

  it("computes sleep timer countdown and 15-second quadratic fade-out", () => {
    const now = 100_000;
    // Outside fade window (> 15s)
    const far = computeTimerTick(now + 60_000, now, null, 0.8);
    assert.deepEqual(far, {
      remainingSec: 60,
      completed: false,
      nextPreFadeVolume: null,
      fadeVolume: null,
    });

    // Entering fade window (15s remaining): captures preFadeVolume = 0.8, ratio = 1
    const edge = computeTimerTick(now + FADE_OUT_WINDOW_SEC * 1000, now, null, 0.8);
    assert.equal(edge.remainingSec, 15);
    assert.equal(edge.completed, false);
    assert.equal(edge.nextPreFadeVolume, 0.8);
    assert.ok(edge.fadeVolume !== null && Math.abs(edge.fadeVolume - 0.8) < 1e-9);

    // Mid-fade (5s remaining): uses captured preFadeVolume, ratio = 1/3 -> 0.8 / 9
    const mid = computeTimerTick(now + 5_000, now, 0.8, 0.4);
    assert.equal(mid.remainingSec, 5);
    assert.equal(mid.nextPreFadeVolume, 0.8);
    assert.ok(mid.fadeVolume !== null && Math.abs(mid.fadeVolume - (0.8 * (5 / 15) * (5 / 15))) < 1e-9);

    // Completed (0s remaining)
    const done = computeTimerTick(now - 500, now, 0.8, 0.01);
    assert.deepEqual(done, {
      remainingSec: 0,
      completed: true,
      nextPreFadeVolume: 0.8,
      fadeVolume: null,
    });
  });

  it("merges static catalog taglines into server catalog without mutating unknown sounds", () => {
    const staticCatalog = buildStaticCatalog();
    const firstStatic = staticCatalog.sounds[0];
    const serverCatalog: SoundCatalog = {
      categories: [firstStatic.category, "custom"],
      sounds: [
        { id: firstStatic.id, name: firstStatic.name, category: firstStatic.category },
        { id: "custom-synth", name: "Custom Synth", category: "custom" },
      ],
      grouped: {},
    };
    const merged = mergeCatalogTaglines(serverCatalog, staticCatalog);
    assert.equal(merged.sounds[0].tagline, firstStatic.tagline);
    assert.equal(merged.sounds[1].tagline, undefined);
  });

  it("builds shareable mix links and handles clipboard success, absence, and failure", async () => {
    const replaced: string[] = [];
    const copied: string[] = [];
    const ok = await shareMixLink(
      { layers: [{ soundId: "rain", volume: 0.5, pan: 0, tone: 0.5 }], masterVolume: 0.8 },
      {
        location: { origin: "https://stillpoint.test", pathname: "/app" },
        history: { replaceState: (_d, _u, url) => { if (url) replaced.push(url); } },
        clipboard: { writeText: async (text) => { copied.push(text); } },
      },
    );
    assert.equal(ok.copied, true);
    assert.equal(replaced.length, 1);
    assert.equal(copied[0], ok.url);
    assert.ok(ok.url.startsWith("https://stillpoint.test/app#"));

    const noClipboard = await shareMixLink(
      { layers: [] },
      {
        location: { origin: "https://stillpoint.test", pathname: "/" },
        history: { replaceState: () => {} },
        clipboard: {},
      },
    );
    assert.equal(noClipboard.copied, false);

    const failedClipboard = await shareMixLink(
      { layers: [] },
      {
        location: { origin: "https://stillpoint.test", pathname: "/" },
        history: { replaceState: () => {} },
        clipboard: { writeText: async () => { throw new Error("denied"); } },
      },
    );
    assert.equal(failedClipboard.copied, false);
  });
});

describe("browser audio mode adapter", () => {
  it("delegates WebAudio actions, saves/loads/deletes presets, and surfaces errors", async () => {
    const { engine, calls, failNext } = makeFakeEngine();
    const { storage } = makeMemoryStorage();
    const staticCatalog = buildStaticCatalog();
    let localPresets: Preset[] = [];
    let activeSceneId: string | null = null;
    let error: RegulatorError | null = null;
    let timerEndTime: number | null = null;
    let preFadeVolume: number | null = null;
    const announcements: string[] = [];

    const adapter = createBrowserAudioAdapter({
      getEngine: () => engine,
      staticCatalog,
      getLocalPresets: () => localPresets,
      setLocalPresets: (updater) => { localPresets = updater(localPresets); },
      setActiveSceneId: (id) => { activeSceneId = id; },
      setError: (err) => { error = err; },
      setTimerEndTime: (end) => { timerEndTime = end; },
      getPreFadeVolume: () => preFadeVolume,
      setPreFadeVolume: (vol) => { preFadeVolume = vol; },
      announce: (msg) => { announcements.push(msg); },
      storage,
      now: () => 50_000,
    });

    const firstSound = staticCatalog.sounds[0];
    await adapter.addLayer(firstSound.id);
    assert.equal(error, null);
    assert.equal(announcements.at(-1), `Added ${firstSound.name}`);

    adapter.setLayerVolume(`pb-${firstSound.id}`, 0.7);
    adapter.setLayerPan(`pb-${firstSound.id}`, -0.3);
    adapter.setLayerTone(`pb-${firstSound.id}`, 0.4);
    assert.equal(adapter.isMuted(`pb-${firstSound.id}`), false);
    adapter.toggleMute(`pb-${firstSound.id}`, 0.7);
    assert.equal(adapter.isMuted(`pb-${firstSound.id}`), true);
    adapter.toggleSolo(`pb-${firstSound.id}`);
    adapter.setMasterVolume(0.6);
    adapter.setMasterWarmth(0.3);
    adapter.toggleMasterMute();
    await adapter.setDevice("ignored-in-browser");

    // Preset save/load/delete
    assert.equal(await adapter.savePreset("   "), false);
    assert.equal(await adapter.savePreset("Focus Mix"), true);
    assert.equal(localPresets.length, 1);

    await adapter.loadPreset(localPresets[0].id);
    assert.equal(announcements.at(-1), 'Loaded mix "Focus Mix"');

    // Preset load error surfaces instead of being swallowed
    failNext("loadMix", new Error("AudioContext blocked"));
    await adapter.loadPreset(localPresets[0].id);
    assert.deepEqual(error, { code: "preset_load_failed", message: "AudioContext blocked" });

    await adapter.deletePreset(localPresets[0].id);
    assert.equal(localPresets.length, 0);

    // Timer set & cancel restores preFadeVolume
    await adapter.setTimer(900);
    assert.equal(timerEndTime, 50_000 + 900_000);
    preFadeVolume = 0.75;
    await adapter.cancelTimer();
    assert.equal(timerEndTime, null);
    assert.equal(preFadeVolume, null);
    assert.ok(calls.includes("setMasterVolume:0.75"));

    // Toggle pause with active layers, then error path
    await adapter.togglePause();
    assert.equal(announcements.at(-1), "Paused soundscape");
    failNext("togglePause", new Error("Resume failed"));
    await adapter.togglePause();
    assert.deepEqual(error, { code: "playback_failed", message: "Resume failed" });

    // Remove layer & stopAll -> togglePause loads default scene
    await adapter.removeLayer(`pb-${firstSound.id}`);
    await adapter.stopAll();
    assert.equal(await adapter.savePreset("Empty Mix"), false);
    await adapter.togglePause();
    assert.equal(activeSceneId, CURATED_SCENES[0].id);

    // Scene load success, unknown scene no-op, and error path
    await adapter.loadScene("nonexistent-scene");
    await adapter.loadScene(CURATED_SCENES[0].id);
    assert.equal(activeSceneId, CURATED_SCENES[0].id);
    failNext("loadScene", new Error("Synth init failed"));
    await adapter.loadScene(CURATED_SCENES[0].id);
    assert.equal(activeSceneId, null);
    assert.deepEqual(error, { code: "scene_load_failed", message: "Synth init failed" });

    // Add layer error path
    failNext("addLayer", new Error("Maximum 8 layers reached"));
    await adapter.addLayer(firstSound.id);
    assert.deepEqual(error, { code: "layer_limit", message: "Maximum 8 layers reached" });

    adapter.dispose();
  });
});

describe("server audio mode adapter (error propagation & rollback)", () => {
  it("preserves exact server error messages instead of swallowing rejected requests", async () => {
    const { api: fakeApi, failMethod } = makeFakeServerApi();
    let state: MixerState = {
      layers: [{ soundId: "rain", playbackId: "pb-1", volume: 0.6 }],
      deviceId: null,
      masterVolume: 0.8,
      timer: { endTime: Date.now() + 60_000 },
      error: null,
    };
    let serverPresets: Preset[] = [];
    let activeSceneId: string | null = null;
    let stopping = false;
    const announcements: string[] = [];

    const adapter = createServerAudioAdapter({
      api: fakeApi,
      getServerState: () => state,
      setServerState: (updater) => { state = updater(state); },
      setServerPresets: (updater) => { serverPresets = updater(serverPresets); },
      setActiveSceneId: (id) => { activeSceneId = id; },
      setStopping: (s) => { stopping = s; },
      announce: (msg) => { announcements.push(msg); },
      debounceMs: 10,
    });

    // addLayer failure preserves server message (e.g. 409 already playing)
    failMethod("addLayer", new Error("rain is already playing"));
    await adapter.addLayer("rain");
    assert.deepEqual(state.error, {
      code: "layer_add_failed",
      message: "rain is already playing",
    });

    // removeLayer failure preserves server message (e.g. 404 Layer not found)
    failMethod("removeLayer", new Error("Layer not found"));
    await adapter.removeLayer("pb-missing");
    assert.deepEqual(state.error, {
      code: "layer_remove_failed",
      message: "Layer not found",
    });

    // setDevice failure preserves server message instead of replacing with generic text
    failMethod("setDevice", new Error("deviceId must be a string or null"));
    await adapter.setDevice("bad-dev");
    assert.deepEqual(state.error, {
      code: "device_failed",
      message: "deviceId must be a string or null",
    });

    // savePreset / loadPreset / deletePreset preserve server messages
    assert.equal(await adapter.savePreset("   "), false);
    failMethod("savePreset", new Error("Disk full"));
    assert.equal(await adapter.savePreset("Night"), false);
    assert.deepEqual(state.error, { code: "preset_save_failed", message: "Disk full" });

    assert.equal(await adapter.savePreset("Night"), true);
    assert.equal(serverPresets.length, 1);

    failMethod("loadPreset", new Error("Preset not found"));
    await adapter.loadPreset("missing");
    assert.deepEqual(state.error, { code: "preset_load_failed", message: "Preset not found" });

    failMethod("deletePreset", new Error("Preset locked"));
    await adapter.deletePreset(serverPresets[0].id);
    assert.deepEqual(state.error, { code: "preset_delete_failed", message: "Preset locked" });
    await adapter.deletePreset(serverPresets[0].id);
    assert.equal(serverPresets.length, 0);

    // setTimer / cancelTimer preserve server messages
    failMethod("setTimer", new Error("minutes must be between 1 and 480"));
    await adapter.setTimer(60);
    assert.deepEqual(state.error, { code: "timer_failed", message: "minutes must be between 1 and 480" });

    failMethod("cancelTimer", new Error("Timer service unavailable"));
    await adapter.cancelTimer();
    assert.deepEqual(state.error, { code: "timer_cancel_failed", message: "Timer service unavailable" });

    // stopAll failure surfaces error and resets stopping flag
    failMethod("stopAll", new Error("Engine hung"));
    await adapter.stopAll();
    assert.equal(stopping, false);
    assert.deepEqual(state.error, { code: "stop_all_failed", message: "Engine hung" });

    // stopAll with active timer surfaces cancelTimer failure
    failMethod("cancelTimer", new Error("Cancel failed"));
    await adapter.stopAll();
    assert.equal(stopping, false);
    assert.deepEqual(state.error, { code: "timer_cancel_failed", message: "Cancel failed" });

    // loadScene failure clears activeSceneId and surfaces server error
    failMethod("addLayer", new Error("Too many requests — slow down"));
    await adapter.loadScene(CURATED_SCENES[0].id);
    assert.equal(activeSceneId, null);
    assert.deepEqual(state.error, {
      code: "scene_load_failed",
      message: "Too many requests — slow down",
    });

    // loadScene success sets activeSceneId and announces
    await adapter.loadScene(CURATED_SCENES[0].id);
    assert.equal(activeSceneId, CURATED_SCENES[0].id);
    assert.equal(announcements.at(-1), `Loaded scene ${CURATED_SCENES[0].name}`);

    // Browser-only no-ops do not throw in server mode, and master mute toggles cleanly
    adapter.setLayerPan("pb-1", 0.5);
    adapter.setLayerTone("pb-1", 0.5);
    adapter.toggleSolo("pb-1");
    adapter.setMasterWarmth(0.5);
    assert.equal(adapter.isMasterMuted(), false);
    adapter.toggleMasterMute();
    assert.equal(adapter.isMasterMuted(), true);
    assert.equal(state.masterVolume, 0);
    assert.equal(announcements.at(-1), "Master output muted");
    adapter.toggleMasterMute();
    assert.equal(adapter.isMasterMuted(), false);
    assert.equal(state.masterVolume, 0.8);
    assert.equal(announcements.at(-1), "Master output unmuted");
    await adapter.togglePause();

    adapter.dispose();
  });

  it("rolls back optimistic layer and master volumes and reports errors on debounced rejection", async () => {
    const { api: fakeApi, failMethod } = makeFakeServerApi();
    let state: MixerState = {
      layers: [{ soundId: "rain", playbackId: "pb-1", volume: 0.6 }],
      deviceId: null,
      masterVolume: 0.8,
      timer: null,
      error: null,
    };

    const adapter = createServerAudioAdapter({
      api: fakeApi,
      getServerState: () => state,
      setServerState: (updater) => { state = updater(state); },
      setServerPresets: () => {},
      setActiveSceneId: () => {},
      setStopping: () => {},
      announce: () => {},
      debounceMs: 10,
    });

    // Optimistic layer volume update + rejection rolls back and sets error
    failMethod("setLayerVolume", new Error("Failed to set volume"));
    adapter.setLayerVolume("pb-1", 0.2);
    assert.equal(state.layers[0].volume, 0.2);
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(state.layers[0].volume, 0.6);
    assert.deepEqual(state.error, { code: "volume_failed", message: "Failed to set volume" });

    // Optimistic master volume update + rejection rolls back and sets error
    failMethod("setMasterVolume", new Error("level (0-1) required"));
    adapter.setMasterVolume(0.3);
    assert.equal(state.masterVolume, 0.3);
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(state.masterVolume, 0.8);
    assert.deepEqual(state.error, {
      code: "master_volume_failed",
      message: "level (0-1) required",
    });

    // Server mute toggle tracks muteMap and unmutes back
    assert.equal(adapter.isMuted("pb-1"), false);
    adapter.toggleMute("pb-1", 0.6);
    assert.equal(adapter.isMuted("pb-1"), true);
    adapter.toggleMute("pb-1", 0);
    assert.equal(adapter.isMuted("pb-1"), false);

    adapter.dispose();
  });

  it("surfaces connection_lost error when SSE disconnects while in server mode, and stays silent in browser mode", () => {
    let available = true;
    let mode: EngineMode = "server";
    let browserError: RegulatorError | null = null;

    handleSseDisconnect("server", {
      setServerAvailable: (v) => { available = v; },
      setMode: (m) => { mode = m; },
      setBrowserError: (e) => { browserError = e; },
    });

    assert.equal(available, false);
    assert.equal(mode, "browser");
    assert.deepEqual(browserError, CONNECTION_LOST_ERROR);

    // Disconnecting while already in browser mode does not flash an error banner
    browserError = null;
    available = true;
    handleSseDisconnect("browser", {
      setServerAvailable: (v) => { available = v; },
      setMode: (m) => { mode = m; },
      setBrowserError: (e) => { browserError = e; },
    });
    assert.equal(available, false);
    assert.equal(browserError, null);
  });
});

describe("api client error parsing", () => {
  it("reads JSON { error } messages from both GET and POST error responses", async () => {
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith("/devices")) {
          return new Response(JSON.stringify({ error: "Audio backend offline" }), {
            status: 500,
            statusText: "Internal Server Error",
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response("not json", {
          status: 503,
          statusText: "Service Unavailable",
        });
      }) as typeof fetch;

      await assert.rejects(() => api.getDevices(), /Audio backend offline/);
      await assert.rejects(() => api.stopAll(), /Service Unavailable/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
