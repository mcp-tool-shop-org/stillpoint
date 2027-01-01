import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES as SERVER_CATEGORIES, SOUNDS as SERVER_SOUNDS } from "../presets.ts";
import {
  MAX_LAYERS,
  CATEGORIES,
  SOUNDS,
  SOUND_MAP,
  SOUND_RECIPES,
  CURATED_SCENES,
  BREATHING_PATTERNS,
  buildStaticCatalog,
  computeBreathState,
  encodeMixHash,
  decodeMixHash,
  normalizeMixSnapshot,
  StillpointWebAudioEngine,
} from "../../../ui/src/lib/stillpoint-audio-core.mjs";

// Minimal deterministic AudioContext harness for real graph verification without a browser
function makeMockAudioContext() {
  const created = { buffers: 0, sources: 0, oscs: 0, filters: 0, gains: 0, panners: 0, closed: false };
  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime(v: number) { this.value = v; },
    linearRampToValueAtTime(v: number) { this.value = v; },
    exponentialRampToValueAtTime(v: number) { this.value = v; },
    setTargetAtTime(v: number) { this.value = v; },
  });
  const makeNode = () => ({
    connect() { return this; },
    disconnect() {},
  });

  const ctx = {
    state: "suspended",
    sampleRate: 44100,
    currentTime: 0,
    destination: makeNode(),
    async resume() { this.state = "running"; },
    async close() { this.state = "closed"; created.closed = true; },
    createBuffer(channels: number, length: number, sr: number) {
      created.buffers++;
      const chs = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        duration: length / sr,
        numberOfChannels: channels,
        sampleRate: sr,
        getChannelData(i: number) { return chs[i]; },
      };
    },
    createBufferSource() {
      created.sources++;
      return { ...makeNode(), buffer: null, loop: false, start() {}, stop() {} };
    },
    createOscillator() {
      created.oscs++;
      return { ...makeNode(), type: "sine", frequency: makeParam(440), detune: makeParam(0), start() {}, stop() {} };
    },
    createBiquadFilter() {
      created.filters++;
      return { ...makeNode(), type: "lowpass", frequency: makeParam(1000), Q: makeParam(1) };
    },
    createGain() {
      created.gains++;
      return { ...makeNode(), gain: makeParam(1) };
    },
    createStereoPanner() {
      created.panners++;
      return { ...makeNode(), pan: makeParam(0) };
    },
    createDelay() {
      return { ...makeNode(), delayTime: makeParam(0.25) };
    },
    createDynamicsCompressor() {
      return {
        ...makeNode(),
        threshold: makeParam(-10),
        knee: makeParam(12),
        ratio: makeParam(8),
        attack: makeParam(0.005),
        release: makeParam(0.18),
      };
    },
    createAnalyser() {
      return {
        ...makeNode(),
        fftSize: 256,
        frequencyBinCount: 128,
        smoothingTimeConstant: 0.8,
        getByteFrequencyData(arr: Uint8Array) { arr.fill(64); },
      };
    },
  };
  return { ctx: ctx as unknown as AudioContext, created };
}

it("admits only one voice per sound and enforces the cap after concurrent resumes", async () => {
  const { ctx, created } = makeMockAudioContext();
  let release!: () => void;
  const resumed = new Promise<void>(resolve => { release = resolve; });
  ctx.resume = () => resumed;
  const engine = new StillpointWebAudioEngine({ createAudioContext: () => ctx, random: () => 0.5 });
  try {
    const sounds = SOUNDS.slice(0, MAX_LAYERS + 1);
    const pending = [engine.addLayer(sounds[0].id), ...sounds.map(s => engine.addLayer(s.id))];
    release();
    const results = await Promise.allSettled(pending);
    assert.equal(results[0].status, "fulfilled");
    assert.deepEqual(results[0], results[1]);
    assert.equal(results.at(-1)?.status, "rejected");
    assert.equal(engine.getSnapshot().layers.length, MAX_LAYERS);
    assert.equal(created.panners, MAX_LAYERS);
  } finally {
    engine.dispose();
  }
});

it("cannot create a voice when a suspended context resumes after disposal", async () => {
  const { ctx, created } = makeMockAudioContext();
  const engine = new StillpointWebAudioEngine({ createAudioContext: () => ctx });
  const request = engine.addLayer("summer-night");
  engine.dispose();
  await assert.rejects(request, /cancelled/);
  assert.equal(created.panners, 0);
});

it("stops stochastic callbacks during a pending fade before closing the context", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const { ctx, created } = makeMockAudioContext();
  const engine = new StillpointWebAudioEngine({ createAudioContext: () => ctx, random: () => 0.5 });
  await engine.addLayer("summer-night");
  t.mock.timers.tick(5_000);
  engine.removeLayer("summer-night", 10_000);
  engine.dispose();
  const counts = { ...created };
  assert.equal(counts.closed, true);
  t.mock.timers.tick(30_000);
  assert.deepEqual(created, counts);
});

describe("stillpoint-audio-core catalog parity & recipes", () => {
  it("matches @stillpoint/server CATEGORIES and SOUNDS 1:1 across all 50 sounds", () => {
    assert.deepStrictEqual([...CATEGORIES], [...SERVER_CATEGORIES]);
    assert.strictEqual(SOUNDS.length, SERVER_SOUNDS.length);
    assert.strictEqual(SOUNDS.length, 50);

    for (let i = 0; i < SERVER_SOUNDS.length; i++) {
      assert.strictEqual(SOUNDS[i].id, SERVER_SOUNDS[i].id);
      assert.strictEqual(SOUNDS[i].name, SERVER_SOUNDS[i].name);
      assert.strictEqual(SOUNDS[i].category, SERVER_SOUNDS[i].category);
      assert.ok(SOUNDS[i].tagline.length > 0, `missing tagline for ${SOUNDS[i].id}`);
    }
  });

  it("provides a valid synthesis recipe for every single one of the 50 sounds", () => {
    const validKinds = new Set(["rain", "water", "ocean", "wind", "fire", "night", "noise", "drone", "tone", "mechanical"]);
    for (const s of SOUNDS) {
      const recipe = SOUND_RECIPES[s.id];
      assert.ok(recipe, `missing SOUND_RECIPES entry for ${s.id}`);
      assert.ok(validKinds.has(String(recipe.kind)), `invalid kind for ${s.id}: ${recipe.kind}`);
    }
    assert.strictEqual(Object.keys(SOUND_RECIPES).length, 50);
  });

  it("buildStaticCatalog groups all 50 sounds across all 10 categories", () => {
    const cat = buildStaticCatalog();
    assert.strictEqual(cat.categories.length, 10);
    assert.strictEqual(cat.sounds.length, 50);
    const totalGrouped = Object.values(cat.grouped).reduce((sum, list) => sum + list.length, 0);
    assert.strictEqual(totalGrouped, 50);
  });

  it("all 6 curated scenes reference valid catalog sounds and clamped parameters", () => {
    assert.strictEqual(CURATED_SCENES.length, 6);
    for (const scene of CURATED_SCENES) {
      assert.ok(scene.layers.length >= 2 && scene.layers.length <= MAX_LAYERS);
      for (const l of scene.layers) {
        assert.ok(SOUND_MAP.has(l.soundId), `scene ${scene.id} references unknown sound ${l.soundId}`);
        assert.ok(l.volume >= 0 && l.volume <= 1);
        assert.ok(l.pan >= -1 && l.pan <= 1);
        assert.ok(l.tone >= 0 && l.tone <= 1);
      }
    }
  });
});

describe("stillpoint-audio-core breathing pacer & URL mix codec", () => {
  it("computes smooth breathing phases for box, downshift, coherent, and off", () => {
    assert.strictEqual(computeBreathState("off", 5).active, false);
    assert.strictEqual(BREATHING_PATTERNS.length, 4);

    const boxInhale = computeBreathState("box", 2.0);
    assert.strictEqual(boxInhale.active, true);
    assert.strictEqual(boxInhale.phase, "inhale");
    assert.ok(boxInhale.scale > 0.5 && boxInhale.scale < 0.8);

    const downshiftExhale = computeBreathState("downshift", 15.0);
    assert.strictEqual(downshiftExhale.phase, "exhale");
    assert.ok(downshiftExhale.remainingSec > 3.9 && downshiftExhale.remainingSec < 4.1);

    const coherentWrap = computeBreathState("coherent", 11.0);
    assert.strictEqual(coherentWrap.phase, "inhale");
  });

  it("round-trips mix snapshots through encodeMixHash and decodeMixHash safely", () => {
    const hash = encodeMixHash({
      layers: [
        { soundId: "rain-on-roof", volume: 0.62, pan: -0.25, tone: 0.48 },
        { soundId: "fireplace", volume: 0.54, pan: 0.3, tone: 0.6 },
        { soundId: "not-real", volume: 0.9, pan: 0, tone: 0.5 },
      ],
      masterVolume: 0.78,
      masterWarmth: 0.64,
      breath: "coherent",
    });
    assert.ok(hash.startsWith("#mix="));
    const decoded = decodeMixHash(hash);
    assert.ok(decoded !== null);
    assert.strictEqual(decoded.layers.length, 2);
    assert.strictEqual(decoded.layers[0].soundId, "rain-on-roof");
    assert.strictEqual(decoded.layers[0].volume, 0.62);
    assert.strictEqual(decoded.layers[0].pan, -0.25);
    assert.strictEqual(decoded.layers[0].tone, 0.48);
    assert.strictEqual(decoded.masterVolume, 0.78);
    assert.strictEqual(decoded.masterWarmth, 0.64);
    assert.strictEqual(decoded.breath, "coherent");

    assert.strictEqual(decodeMixHash(""), null);
    assert.strictEqual(decodeMixHash("#mix=bogus:50"), null);
  });

  it("enforces MAX_LAYERS and deduplication in normalizeMixSnapshot", () => {
    const many = SOUNDS.slice(0, 12).map((s) => ({ soundId: s.id, volume: 1.5, pan: -3, tone: -1 }));
    many.unshift({ soundId: SOUNDS[0].id, volume: 0.4, pan: 0, tone: 0.5 });
    const norm = normalizeMixSnapshot({ layers: many, masterVolume: 2, masterWarmth: -5, breath: "invalid" });
    assert.strictEqual(norm.layers.length, MAX_LAYERS);
    assert.strictEqual(norm.layers[0].volume, 0.4);
    assert.strictEqual(norm.layers[1].volume, 1);
    assert.strictEqual(norm.layers[1].pan, -1);
    assert.strictEqual(norm.layers[1].tone, 0);
    assert.strictEqual(norm.masterVolume, 1);
    assert.strictEqual(norm.masterWarmth, 0);
    assert.strictEqual(norm.breath, "off");
  });
});

describe("StillpointWebAudioEngine full synthesis lifecycle", () => {
  it("synthesizes all 10 categories cleanly, supports pan/tone/mute/solo/scenes, and disposes without leaks", async () => {
    const { ctx, created } = makeMockAudioContext();
    const engine = new StillpointWebAudioEngine({ createAudioContext: () => ctx });

    // Load a curated scene
    await engine.loadScene("cozy-hearth");
    let snap = engine.getSnapshot();
    assert.strictEqual(snap.audioState, "running");
    assert.strictEqual(snap.layers.length, 3);
    assert.strictEqual(created.buffers, 3, "should build white, pink, brown stereo buffers once");

    // Per-layer volume, pan, tone, mute, solo
    assert.strictEqual(engine.setLayerVolume("fireplace", 0.72), true);
    assert.strictEqual(engine.setLayerPan("fireplace", -0.35), true);
    assert.strictEqual(engine.setLayerTone("fireplace", 0.8), true);
    assert.strictEqual(engine.toggleMute("fireplace"), true);
    assert.strictEqual(engine.toggleSolo("fireplace"), true);
    snap = engine.getSnapshot();
    const fp = snap.layers.find((l) => l.soundId === "fireplace")!;
    assert.strictEqual(fp.volume, 0.72);
    assert.strictEqual(fp.pan, -0.35);
    assert.strictEqual(fp.tone, 0.8);
    assert.strictEqual(fp.solo, true);
    assert.strictEqual(fp.muted, false, "soloing a muted layer unmutes it");

    // Master pause, mute, warmth, frequency readout
    assert.strictEqual(await engine.togglePause(), true);
    assert.strictEqual(await engine.togglePause(), false);
    assert.strictEqual(engine.toggleMasterMute(), true);
    engine.setMasterVolume(0.65);
    engine.setMasterWarmth(0.4);
    const freq = engine.getFrequencyData();
    assert.ok(freq && freq.length === 128 && freq[0] === 64);

    // Exercise one voice from every remaining sound category
    engine.stopAll(0);
    const samples = ["thunderstorm", "cave-drips", "rocky-coast", "cold-wind", "summer-night", "tape-hiss", "airy-pad", "singing-bowl"];
    for (const id of samples) {
      await engine.addLayer(id, { volume: 0.4, fadeSec: 0.05 });
    }
    assert.strictEqual(engine.getSnapshot().layers.length, MAX_LAYERS);
    await assert.rejects(() => engine.addLayer("heartbeat"), /Maximum 8 layers/);

    engine.stopAll(0);
    for (const id of ["bell", "organ", "glass", "shimmer", "hollow-pipe", "air-conditioner", "heartbeat", "pulse-beat"]) {
      await engine.addLayer(id, { volume: 0.35, fadeSec: 0.05 });
    }
    assert.strictEqual(engine.getSnapshot().layers.length, 8);

    engine.dispose();
    assert.strictEqual(created.closed, true);
    assert.strictEqual(engine.getSnapshot().layers.length, 0);
  });
});
