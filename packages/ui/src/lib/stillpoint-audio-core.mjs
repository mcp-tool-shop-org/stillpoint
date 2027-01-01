/**
 * Stillpoint WebAudio Soundscape Engine — Pure Zero-Dependency ESM Core.
 *
 * Canonical 50-sound catalog (10 categories) matching @stillpoint/server,
 * 6 curated focus/regulation scenes, 3 breathing pacers, shareable mix URL
 * serialization, and a procedural WebAudio synthesis engine that plays all
 * 50 ambient sounds instantaneously with zero external audio assets.
 */

export const MAX_LAYERS = 8;

export const CATEGORIES = Object.freeze([
  "Rain",
  "Water",
  "Ocean",
  "Wind",
  "Fire",
  "Night",
  "Noise",
  "Drone",
  "Tone",
  "Mechanical",
]);

export const SOUNDS = Object.freeze([
  // Rain (7)
  { id: "heavy-rain", name: "Heavy Rain", category: "Rain", tagline: "Dense steady downpour" },
  { id: "light-rain", name: "Light Rain", category: "Rain", tagline: "Airy gentle shower" },
  { id: "drizzle", name: "Drizzle", category: "Rain", tagline: "Fine misty rainfall" },
  { id: "rain-on-roof", name: "Rain on Roof", category: "Rain", tagline: "Resonant timber shelter" },
  { id: "rain-in-forest", name: "Rain in Forest", category: "Rain", tagline: "Soft canopy leaf drips" },
  { id: "thunderstorm", name: "Thunderstorm", category: "Rain", tagline: "Heavy storm with rolling thunder" },
  { id: "distant-thunder", name: "Distant Thunder", category: "Rain", tagline: "Far-off low horizon rumbles" },

  // Water (5)
  { id: "brook", name: "Brook", category: "Water", tagline: "Babbling pebble stream" },
  { id: "river", name: "River", category: "Water", tagline: "Wide steady river current" },
  { id: "waterfall", name: "Waterfall", category: "Water", tagline: "Full-spectrum cascading torrent" },
  { id: "forest-stream", name: "Forest Stream", category: "Water", tagline: "Bright woodland trickle" },
  { id: "cave-drips", name: "Cave Drips", category: "Water", tagline: "Echoing subterranean drops" },

  // Ocean (5)
  { id: "ocean", name: "Ocean", category: "Ocean", tagline: "Rolling stereo surf swells" },
  { id: "deep-ocean", name: "Deep Ocean", category: "Ocean", tagline: "Cavernous sub-surface tide" },
  { id: "bay", name: "Bay", category: "Ocean", tagline: "Calm lapping shoreline" },
  { id: "distant-shore", name: "Distant Shore", category: "Ocean", tagline: "Soft muffled coastal horizon" },
  { id: "rocky-coast", name: "Rocky Coast", category: "Ocean", tagline: "Crashing swells and sea spray" },

  // Wind (4)
  { id: "gentle-wind", name: "Gentle Wind", category: "Wind", tagline: "Soft sweeping air currents" },
  { id: "cold-wind", name: "Cold Wind", category: "Wind", tagline: "Crisp winter ridge gusts" },
  { id: "mountain-wind", name: "Mountain Wind", category: "Wind", tagline: "Vast hollow alpine drafts" },
  { id: "warm-breeze", name: "Warm Breeze", category: "Wind", tagline: "Open meadow afternoon air" },

  // Fire (2)
  { id: "fireplace", name: "Fireplace", category: "Fire", tagline: "Warm hearth rumble and crackles" },
  { id: "campfire", name: "Campfire", category: "Fire", tagline: "Open-air sparks and night glow" },

  // Night (3)
  { id: "night-field", name: "Night Field", category: "Night", tagline: "Dusk breeze and stereo crickets" },
  { id: "still-night", name: "Still Night", category: "Night", tagline: "Velvet midnight quiet" },
  { id: "summer-night", name: "Summer Night", category: "Night", tagline: "Lush evening chorus" },

  // Noise (7)
  { id: "white-noise", name: "White Noise", category: "Noise", tagline: "Full-band crisp masking" },
  { id: "pink-noise", name: "Pink Noise", category: "Noise", tagline: "Balanced -3 dB/oct comfort" },
  { id: "brown-noise", name: "Brown Noise", category: "Noise", tagline: "Deep -6 dB/oct focus bed" },
  { id: "dark-brown", name: "Dark Brown", category: "Noise", tagline: "Sub-warm lowpass rumble" },
  { id: "brown-surge", name: "Brown Surge", category: "Noise", tagline: "Slow breathing Brownian tide" },
  { id: "static", name: "Static", category: "Noise", tagline: "Soft analog radio snow" },
  { id: "tape-hiss", name: "Tape Hiss", category: "Noise", tagline: "Warm cassette air floor" },

  // Drone (6)
  { id: "deep-drone", name: "Deep Drone", category: "Drone", tagline: "Grounding C2 harmonic floor" },
  { id: "warm-drone", name: "Warm Drone", category: "Drone", tagline: "Lush D2 analog chord bed" },
  { id: "high-drone", name: "High Drone", category: "Drone", tagline: "Luminous upper harmonic mist" },
  { id: "fifth-drone", name: "Fifth Drone", category: "Drone", tagline: "Pure just-intonation open fifth" },
  { id: "deep-pad", name: "Deep Pad", category: "Drone", tagline: "Dark chorused ambient chord" },
  { id: "airy-pad", name: "Airy Pad", category: "Drone", tagline: "Breathy suspended Asus2 shimmer" },

  // Tone (6)
  { id: "singing-bowl", name: "Singing Bowl", category: "Tone", tagline: "Tibetan harmonic bowl overtones" },
  { id: "bell", name: "Bell", category: "Tone", tagline: "Resonant temple bell decay" },
  { id: "organ", name: "Organ", category: "Tone", tagline: "Soft drawbar chord sustain" },
  { id: "glass", name: "Glass", category: "Tone", tagline: "Crystalline glass harp shimmer" },
  { id: "shimmer", name: "Shimmer", category: "Tone", tagline: "Slow pentatonic harmonic bloom" },
  { id: "hollow-pipe", name: "Hollow Pipe", category: "Tone", tagline: "Breathy bamboo flute resonance" },

  // Mechanical (5)
  { id: "air-conditioner", name: "Air Conditioner", category: "Mechanical", tagline: "Steady compressor and airflow" },
  { id: "desk-fan", name: "Desk Fan", category: "Mechanical", tagline: "Close-range crisp blade whir" },
  { id: "floor-fan", name: "Floor Fan", category: "Mechanical", tagline: "Deep box-fan sleep rumble" },
  { id: "heartbeat", name: "Heartbeat", category: "Mechanical", tagline: "Calm 60 BPM resting pulse" },
  { id: "pulse-beat", name: "Pulse Beat", category: "Mechanical", tagline: "Slow 40 BPM regulation swell" },
]);

export const SOUND_MAP = new Map(SOUNDS.map((s) => [s.id, s]));

export function buildStaticCatalog() {
  const grouped = {};
  for (const cat of CATEGORIES) {
    grouped[cat] = SOUNDS.filter((s) => s.category === cat);
  }
  return {
    categories: [...CATEGORIES],
    sounds: [...SOUNDS],
    grouped,
  };
}

export const CURATED_SCENES = Object.freeze([
  {
    id: "deep-focus",
    name: "Deep Focus",
    subtitle: "Warm Brownian masking with open-fifth stability",
    accent: "#a78bfa",
    layers: [
      { soundId: "brown-noise", volume: 0.48, pan: 0, tone: 0.44 },
      { soundId: "fifth-drone", volume: 0.30, pan: 0, tone: 0.38 },
      { soundId: "light-rain", volume: 0.34, pan: 0.08, tone: 0.56 },
    ],
  },
  {
    id: "cozy-hearth",
    name: "Cozy Hearth",
    subtitle: "Timber roof rainfall beside a crackling fireplace",
    accent: "#f59e0b",
    layers: [
      { soundId: "rain-on-roof", volume: 0.56, pan: -0.14, tone: 0.46 },
      { soundId: "fireplace", volume: 0.58, pan: 0.16, tone: 0.52 },
      { soundId: "distant-thunder", volume: 0.34, pan: -0.24, tone: 0.36 },
    ],
  },
  {
    id: "pacific-twilight",
    name: "Pacific Twilight",
    subtitle: "Rolling coastal surf, gentle breeze, evening crickets",
    accent: "#5eead4",
    layers: [
      { soundId: "ocean", volume: 0.54, pan: -0.10, tone: 0.48 },
      { soundId: "gentle-wind", volume: 0.32, pan: 0.22, tone: 0.50 },
      { soundId: "night-field", volume: 0.28, pan: -0.18, tone: 0.56 },
    ],
  },
  {
    id: "zen-sanctuary",
    name: "Zen Sanctuary",
    subtitle: "Woodland stream, Tibetan singing bowl, airy chord",
    accent: "#c084fc",
    layers: [
      { soundId: "forest-stream", volume: 0.44, pan: -0.18, tone: 0.52 },
      { soundId: "singing-bowl", volume: 0.36, pan: 0.12, tone: 0.62 },
      { soundId: "airy-pad", volume: 0.30, pan: 0, tone: 0.46 },
    ],
  },
  {
    id: "midnight-drift",
    name: "Midnight Drift",
    subtitle: "Steady box fan and velvet sub-rumble for rest",
    accent: "#818cf8",
    layers: [
      { soundId: "floor-fan", volume: 0.52, pan: 0, tone: 0.40 },
      { soundId: "dark-brown", volume: 0.46, pan: 0, tone: 0.30 },
      { soundId: "still-night", volume: 0.28, pan: 0.14, tone: 0.45 },
    ],
  },
  {
    id: "calm-downshift",
    name: "Calm Downshift",
    subtitle: "60 BPM heartbeat, warm drone, and soft mist",
    accent: "#34d399",
    layers: [
      { soundId: "heartbeat", volume: 0.44, pan: 0, tone: 0.40 },
      { soundId: "warm-drone", volume: 0.34, pan: 0, tone: 0.42 },
      { soundId: "drizzle", volume: 0.32, pan: 0.10, tone: 0.52 },
    ],
  },
]);

export const BREATHING_PATTERNS = Object.freeze([
  {
    id: "off",
    name: "Off",
    cadence: "Visualizer only",
    phases: [],
  },
  {
    id: "coherent",
    name: "5.5s Coherent",
    cadence: "5.5s in · 5.5s out",
    phases: [
      { key: "inhale", label: "Inhale slowly", duration: 5.5, from: 0.32, to: 1.0 },
      { key: "exhale", label: "Exhale softly", duration: 5.5, from: 1.0, to: 0.32 },
    ],
  },
  {
    id: "box",
    name: "4-4-4-4 Box",
    cadence: "4s in · 4s hold · 4s out · 4s rest",
    phases: [
      { key: "inhale", label: "Inhale", duration: 4, from: 0.32, to: 1.0 },
      { key: "hold-in", label: "Hold", duration: 4, from: 1.0, to: 1.0 },
      { key: "exhale", label: "Exhale", duration: 4, from: 1.0, to: 0.32 },
      { key: "hold-out", label: "Rest", duration: 4, from: 0.32, to: 0.32 },
    ],
  },
  {
    id: "downshift",
    name: "4-7-8 Downshift",
    cadence: "4s in · 7s hold · 8s out",
    phases: [
      { key: "inhale", label: "Inhale", duration: 4, from: 0.32, to: 1.0 },
      { key: "hold-in", label: "Hold gently", duration: 7, from: 1.0, to: 1.0 },
      { key: "exhale", label: "Long exhale", duration: 8, from: 1.0, to: 0.32 },
    ],
  },
]);

export function computeBreathState(patternId, elapsedSec) {
  const pattern = BREATHING_PATTERNS.find((p) => p.id === patternId);
  if (!pattern || pattern.phases.length === 0) {
    return { active: false, phase: "off", label: "Ambient", progress: 0, scale: 0.5, remainingSec: 0 };
  }
  const total = pattern.phases.reduce((sum, ph) => sum + ph.duration, 0);
  const safeElapsed = Number.isFinite(elapsedSec) && elapsedSec >= 0 ? elapsedSec % total : 0;
  let cursor = 0;
  for (const ph of pattern.phases) {
    if (safeElapsed < cursor + ph.duration) {
      const local = safeElapsed - cursor;
      const t = ph.duration > 0 ? local / ph.duration : 0;
      // Smooth cosine ease for organic lung expansion
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      const scale = ph.from + (ph.to - ph.from) * eased;
      return {
        active: true,
        phase: ph.key,
        label: ph.label,
        progress: t,
        scale,
        remainingSec: Math.max(0.1, ph.duration - local),
      };
    }
    cursor += ph.duration;
  }
  return { active: true, phase: "inhale", label: "Inhale", progress: 0, scale: 0.32, remainingSec: 4 };
}

export function clamp(val, min, max, fallback = min) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeMixSnapshot(snapshot) {
  const rawLayers = Array.isArray(snapshot?.layers) ? snapshot.layers : [];
  const seen = new Set();
  const layers = [];
  for (const item of rawLayers) {
    if (!item || typeof item.soundId !== "string") continue;
    if (!SOUND_MAP.has(item.soundId) || seen.has(item.soundId)) continue;
    seen.add(item.soundId);
    layers.push({
      soundId: item.soundId,
      volume: Math.round(clamp(item.volume, 0, 1, 0.5) * 100) / 100,
      pan: Math.round(clamp(item.pan, -1, 1, 0) * 100) / 100,
      tone: Math.round(clamp(item.tone, 0, 1, 0.5) * 100) / 100,
    });
    if (layers.length >= MAX_LAYERS) break;
  }
  const masterVolume = Math.round(clamp(snapshot?.masterVolume, 0, 1, 0.8) * 100) / 100;
  const masterWarmth = Math.round(clamp(snapshot?.masterWarmth, 0, 1, 0.55) * 100) / 100;
  const breath = BREATHING_PATTERNS.some((p) => p.id === snapshot?.breath) ? snapshot.breath : "off";
  return { layers, masterVolume, masterWarmth, breath };
}

export function encodeMixHash(snapshot) {
  const norm = normalizeMixSnapshot(snapshot);
  const params = new URLSearchParams();
  if (norm.layers.length > 0) {
    const encoded = norm.layers
      .map((l) => `${l.soundId}:${Math.round(l.volume * 100)}:${Math.round(l.pan * 100)}:${Math.round(l.tone * 100)}`)
      .join(",");
    params.set("mix", encoded);
  }
  params.set("master", String(Math.round(norm.masterVolume * 100)));
  params.set("warmth", String(Math.round(norm.masterWarmth * 100)));
  if (norm.breath !== "off") params.set("breath", norm.breath);
  return `#${params.toString()}`;
}

export function decodeMixHash(hash) {
  if (typeof hash !== "string" || !hash.trim()) return null;
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw.includes("mix=")) return null;
  try {
    const params = new URLSearchParams(raw);
    const mixStr = params.get("mix");
    if (!mixStr) return null;
    const layers = [];
    for (const part of mixStr.split(",")) {
      const [soundId, volStr, panStr, toneStr] = part.split(":");
      if (!soundId || !SOUND_MAP.has(soundId)) continue;
      layers.push({
        soundId,
        volume: clamp(Number(volStr) / 100, 0, 1, 0.5),
        pan: panStr !== undefined ? clamp(Number(panStr) / 100, -1, 1, 0) : 0,
        tone: toneStr !== undefined ? clamp(Number(toneStr) / 100, 0, 1, 0.5) : 0.5,
      });
    }
    if (layers.length === 0) return null;
    return normalizeMixSnapshot({
      layers,
      masterVolume: params.has("master") ? Number(params.get("master")) / 100 : 0.8,
      masterWarmth: params.has("warmth") ? Number(params.get("warmth")) / 100 : 0.55,
      breath: params.get("breath") || "off",
    });
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Acoustic Synthesis Recipes — All 50 Canonical Sounds
// ---------------------------------------------------------------------------

export const SOUND_RECIPES = Object.freeze({
  // Rain
  "heavy-rain":     { kind: "rain", noise: "pink",  hp: 260, lp: 5800, gain: 0.72, dropRate: 18, dropFreq: [1600, 4200], dropQ: 3.5, bodyHz: 420, rumble: 0.25 },
  "light-rain":     { kind: "rain", noise: "pink",  hp: 900, lp: 7400, gain: 0.52, dropRate: 9,  dropFreq: [2400, 5600], dropQ: 4.5, bodyHz: 0,   rumble: 0.05 },
  "drizzle":        { kind: "rain", noise: "white", hp: 2200,lp: 9200, gain: 0.30, dropRate: 5,  dropFreq: [3200, 6800], dropQ: 5.0, bodyHz: 0,   rumble: 0.0 },
  "rain-on-roof":   { kind: "rain", noise: "pink",  hp: 190, lp: 3400, gain: 0.68, dropRate: 14, dropFreq: [620, 1650],  dropQ: 7.5, bodyHz: 310, rumble: 0.22 },
  "rain-in-forest": { kind: "rain", noise: "pink",  hp: 420, lp: 4600, gain: 0.60, dropRate: 11, dropFreq: [950, 2600],  dropQ: 6.0, bodyHz: 540, rumble: 0.12 },
  "thunderstorm":   { kind: "rain", noise: "pink",  hp: 220, lp: 5400, gain: 0.74, dropRate: 20, dropFreq: [1500, 4000], dropQ: 3.5, bodyHz: 380, rumble: 0.32, thunder: { minSec: 5.5, maxSec: 12.5, gain: 0.95, lp: 155 } },
  "distant-thunder":{ kind: "rain", noise: "brown", hp: 55,  lp: 760,  gain: 0.45, dropRate: 4,  dropFreq: [1100, 2400], dropQ: 3.0, bodyHz: 0,   rumble: 0.30, thunder: { minSec: 7.0, maxSec: 15.0, gain: 0.80, lp: 95  } },

  // Water
  "brook":          { kind: "water", noise: "pink",  bp: 1050, q: 0.9, lp: 4200, gain: 0.54, bubbleRate: 8,  bubbleMin: 420, bubbleMax: 1250, lfoHz: 0.28 },
  "river":          { kind: "water", noise: "brown", bp: 460,  q: 0.6, lp: 1900, gain: 0.74, bubbleRate: 2,  bubbleMin: 280, bubbleMax: 680,  lfoHz: 0.14 },
  "waterfall":      { kind: "water", noise: "pink",  bp: 720,  q: 0.4, lp: 4600, gain: 0.78, bubbleRate: 3,  bubbleMin: 350, bubbleMax: 900,  lfoHz: 0.11, subBrown: 0.38 },
  "forest-stream":  { kind: "water", noise: "pink",  bp: 1550, q: 1.1, lp: 5200, gain: 0.48, bubbleRate: 11, bubbleMin: 560, bubbleMax: 1750, lfoHz: 0.34 },
  "cave-drips":     { kind: "water", noise: "brown", bp: 180,  q: 0.8, lp: 420,  gain: 0.26, bubbleRate: 1.4,bubbleMin: 680, bubbleMax: 1850, lfoHz: 0.08, echo: true },

  // Ocean
  "ocean":          { kind: "ocean", noise: "pink",  lpMin: 210, lpMax: 1750, waveHzA: 0.085, waveHzB: 0.118, gain: 0.72, foam: 0.24 },
  "deep-ocean":     { kind: "ocean", noise: "brown", lpMin: 75,  lpMax: 390,  waveHzA: 0.058, waveHzB: 0.082, gain: 0.82, foam: 0.04 },
  "bay":            { kind: "ocean", noise: "pink",  lpMin: 260, lpMax: 980,  waveHzA: 0.165, waveHzB: 0.215, gain: 0.56, foam: 0.14 },
  "distant-shore":  { kind: "ocean", noise: "brown", lpMin: 140, lpMax: 680,  waveHzA: 0.068, waveHzB: 0.095, gain: 0.68, foam: 0.10 },
  "rocky-coast":    { kind: "ocean", noise: "pink",  lpMin: 260, lpMax: 2900, waveHzA: 0.095, waveHzB: 0.132, gain: 0.76, foam: 0.38 },

  // Wind
  "gentle-wind":    { kind: "wind", noise: "pink",  f1: 320, span1: 180, f2: 580, span2: 240, q: 3.2, lfoA: 0.071, lfoB: 0.113, gain: 0.66 },
  "cold-wind":      { kind: "wind", noise: "white", f1: 680, span1: 420, f2: 1240,span2: 540, q: 6.5, lfoA: 0.092, lfoB: 0.147, gain: 0.52 },
  "mountain-wind":  { kind: "wind", noise: "pink",  f1: 210, span1: 140, f2: 780, span2: 380, q: 4.8, lfoA: 0.055, lfoB: 0.089, gain: 0.68 },
  "warm-breeze":    { kind: "wind", noise: "pink",  f1: 420, span1: 190, f2: 920, span2: 260, q: 1.8, lfoA: 0.083, lfoB: 0.121, gain: 0.56 },

  // Fire
  "fireplace":      { kind: "fire", rumbleLp: 210, rumbleGain: 0.72, crackleRate: 8.5, popRate: 2.4, bright: 0.55 },
  "campfire":       { kind: "fire", rumbleLp: 280, rumbleGain: 0.60, crackleRate: 13.0,popRate: 4.0, bright: 0.80 },

  // Night
  "night-field":    { kind: "night", bedLp: 280, bedGain: 0.24, cricketFreqs: [4180, 4520], chirpRate: 1.5, chirpGain: 0.13 },
  "still-night":    { kind: "night", bedLp: 170, bedGain: 0.28, cricketFreqs: [3920],       chirpRate: 0.45,chirpGain: 0.07 },
  "summer-night":   { kind: "night", bedLp: 360, bedGain: 0.26, cricketFreqs: [4050, 4420, 4860], chirpRate: 2.4, chirpGain: 0.16 },

  // Noise
  "white-noise":    { kind: "noise", noise: "white", hp: 40,  lp: 12000, gain: 0.34 },
  "pink-noise":     { kind: "noise", noise: "pink",  hp: 30,  lp: 10000, gain: 0.56 },
  "brown-noise":    { kind: "noise", noise: "brown", hp: 20,  lp: 1800,  gain: 0.82 },
  "dark-brown":     { kind: "noise", noise: "brown", hp: 20,  lp: 260,   gain: 0.96 },
  "brown-surge":    { kind: "noise", noise: "brown", hp: 20,  lp: 720,   gain: 0.84, swellHz: 0.088, swellDepth: 0.42 },
  "static":         { kind: "noise", noise: "white", hp: 900, lp: 5800,  gain: 0.26, crackle: true },
  "tape-hiss":      { kind: "noise", noise: "white", hp: 2800,lp: 11500, gain: 0.20, humHz: 60 },

  // Drone
  "deep-drone":     { kind: "drone", freqs: [65.41, 98.0, 130.81],               wave: "triangle", lp: 280,  lfoHz: 0.06, detune: 4,  gain: 0.42 },
  "warm-drone":     { kind: "drone", freqs: [73.42, 110.0, 146.83, 185.0],       wave: "triangle", lp: 420,  lfoHz: 0.08, detune: 6,  gain: 0.38 },
  "high-drone":     { kind: "drone", freqs: [220.0, 329.63, 493.88],             wave: "sine",     lp: 1800, lfoHz: 0.07, detune: 5,  gain: 0.24 },
  "fifth-drone":    { kind: "drone", freqs: [65.41, 98.11, 130.81, 196.22],      wave: "sine",     lp: 520,  lfoHz: 0.05, detune: 3,  gain: 0.36 },
  "deep-pad":       { kind: "drone", freqs: [65.41, 98.0, 146.83, 164.81],       wave: "sawtooth", lp: 340,  lfoHz: 0.07, detune: 9,  gain: 0.30 },
  "airy-pad":       { kind: "drone", freqs: [110.0, 164.81, 246.94, 329.63],     wave: "triangle", lp: 1200, lfoHz: 0.09, detune: 7,  gain: 0.26, airGain: 0.08 },

  // Tone
  "singing-bowl":   { kind: "tone", mode: "strike", baseHz: 216.0, partials: [1, 2.76, 5.40, 8.93], decaySec: 9.5,  intervalSec: [7.5, 11.5], gain: 0.30 },
  "bell":           { kind: "tone", mode: "strike", baseHz: 261.63,partials: [1, 2.0, 2.756, 4.07], decaySec: 7.0,  intervalSec: [6.5, 11.0], gain: 0.26 },
  "organ":          { kind: "tone", mode: "sustain",freqs: [130.81, 196.0, 246.94, 329.63], wave: "sine",    lp: 1100, gain: 0.24 },
  "glass":          { kind: "tone", mode: "sustain",freqs: [523.25, 783.99, 1046.5],        wave: "sine",    lp: 3200, gain: 0.16, shimmerHz: 0.19 },
  "shimmer":        { kind: "tone", mode: "bloom",  notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33], gain: 0.20 },
  "hollow-pipe":    { kind: "tone", mode: "pipe",   freqs: [146.83, 220.0], breathHz: 587.33, gain: 0.30 },

  // Mechanical
  "air-conditioner":{ kind: "mechanical", mode: "hum",   humHz: 60,  airLp: 720,  airHp: 110, gain: 0.64, flutterHz: 0 },
  "desk-fan":       { kind: "mechanical", mode: "hum",   humHz: 84,  airLp: 1450, airHp: 210, gain: 0.56, flutterHz: 26 },
  "floor-fan":      { kind: "mechanical", mode: "hum",   humHz: 58,  airLp: 640,  airHp: 90,  gain: 0.72, flutterHz: 18 },
  "heartbeat":      { kind: "mechanical", mode: "heart", bpm: 60,    gain: 0.68 },
  "pulse-beat":     { kind: "mechanical", mode: "pulse", bpm: 40,    baseHz: 73.42, gain: 0.44 },
});

// ---------------------------------------------------------------------------
// Stereo Noise Buffer Bank (6s decorrelated L/R — generated lazily once)
// ---------------------------------------------------------------------------

function createNoiseBuffers(ctx, random) {
  const sr = ctx.sampleRate || 44100;
  const length = Math.max(44100, Math.floor(sr * 6));

  const white = ctx.createBuffer(2, length, sr);
  const pink = ctx.createBuffer(2, length, sr);
  const brown = ctx.createBuffer(2, length, sr);

  for (let ch = 0; ch < 2; ch++) {
    const w = white.getChannelData(ch);
    const p = pink.getChannelData(ch);
    const b = brown.getChannelData(ch);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let lastBrown = 0;
    let maxP = 0.001;
    let maxB = 0.001;

    for (let i = 0; i < length; i++) {
      // Softened Gaussian-like white noise via sum of two uniforms
      const raw = (random() + random() - 1.0);
      w[i] = raw * 0.75;

      // Paul Kellet 7-pole pink noise filter
      b0 = 0.99886 * b0 + raw * 0.0555179;
      b1 = 0.99332 * b1 + raw * 0.0750759;
      b2 = 0.96900 * b2 + raw * 0.1538520;
      b3 = 0.86650 * b3 + raw * 0.3104856;
      b4 = 0.55000 * b4 + raw * 0.5329522;
      b5 = -0.7616 * b5 - raw * 0.0168980;
      const pv = b0 + b1 + b2 + b3 + b4 + b5 + b6 + raw * 0.5362;
      b6 = raw * 0.115926;
      p[i] = pv;
      if (Math.abs(pv) > maxP) maxP = Math.abs(pv);

      // Leaky integrator Brownian noise
      lastBrown = (lastBrown + 0.024 * raw) / 1.024;
      b[i] = lastBrown;
      if (Math.abs(lastBrown) > maxB) maxB = Math.abs(lastBrown);
    }

    // Normalize & crossfade tail smoothly so buffer loops invisibly
    const fadeLen = Math.min(2048, Math.floor(length / 16));
    for (let i = 0; i < length; i++) {
      p[i] = (p[i] / maxP) * 0.82;
      b[i] = (b[i] / maxB) * 0.88;
    }
    for (let i = 0; i < fadeLen; i++) {
      const alpha = i / fadeLen;
      w[i] = w[i] * alpha + w[length - fadeLen + i] * (1 - alpha);
      p[i] = p[i] * alpha + p[length - fadeLen + i] * (1 - alpha);
      b[i] = b[i] * alpha + b[length - fadeLen + i] * (1 - alpha);
    }
  }

  return { white, pink, brown };
}

function toneToCutoffHz(tone) {
  // Exponential sweep from 650 Hz (warm/dark) to 14,500 Hz (open/bright)
  const t = clamp(tone, 0, 1, 0.5);
  return 650 * Math.pow(14500 / 650, t);
}

// ---------------------------------------------------------------------------
// Voice Factory — Synthesizes Each Sound Recipe Cleanly
// ---------------------------------------------------------------------------

function buildVoiceGraph(ctx, buffers, recipe, destination, random) {
  function startLoopingBuffer(ctx, buffer, dest, offsetRatio = random()) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(dest);
    src.start(0, offsetRatio * Math.max(0.1, buffer.duration - 0.2));
    return src;
  }


  const stops = [];
  const timers = new Set();
  const cleanups = [];

  const registerSource = (node) => {
    stops.push(node);
    return node;
  };
  const schedule = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      if (alive) fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const repeat = (fn, ms) => {
    const id = setInterval(() => { if (alive) fn(); }, ms);
    timers.add(id);
    return id;
  };

  let alive = true;
  const voiceGain = ctx.createGain();
  voiceGain.gain.value = recipe.gain ?? 0.5;
  voiceGain.connect(destination);

  const kind = recipe.kind;

  if (kind === "noise") {
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = recipe.hp ?? 25;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = recipe.lp ?? 10000;
    const modGain = ctx.createGain();
    modGain.gain.value = 1;

    hp.connect(lp);
    lp.connect(modGain);
    modGain.connect(voiceGain);
    registerSource(startLoopingBuffer(ctx, buffers[recipe.noise] || buffers.pink, hp));

    if (recipe.swellHz) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = "sine";
      lfo.frequency.value = recipe.swellHz;
      lfoGain.gain.value = recipe.swellDepth ?? 0.35;
      lfo.connect(lfoGain);
      lfoGain.connect(modGain.gain);
      lfo.start();
      registerSource(lfo);
    }

    if (recipe.humHz) {
      const hum = ctx.createOscillator();
      const humG = ctx.createGain();
      hum.type = "sine";
      hum.frequency.value = recipe.humHz;
      humG.gain.value = 0.06;
      hum.connect(humG);
      humG.connect(voiceGain);
      hum.start();
      registerSource(hum);
    }

    if (recipe.crackle) {
      const triggerTick = () => {
        if (!alive) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "square";
        osc.frequency.value = 1800 + random() * 4200;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.04 + random() * 0.04, now + 0.001);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.007);
        osc.connect(g);
        g.connect(voiceGain);
        osc.start(now);
        osc.stop(now + 0.01);
        schedule(triggerTick, 70 + random() * 240);
      };
      schedule(triggerTick, 120);
    }
  } else if (kind === "rain") {
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = recipe.hp ?? 300;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = recipe.lp ?? 5600;
    hp.connect(lp);
    lp.connect(voiceGain);
    registerSource(startLoopingBuffer(ctx, buffers[recipe.noise] || buffers.pink, hp));

    if (recipe.bodyHz > 0) {
      const body = ctx.createBiquadFilter();
      body.type = "bandpass";
      body.frequency.value = recipe.bodyHz;
      body.Q.value = 2.6;
      const bg = ctx.createGain();
      bg.gain.value = 0.35;
      body.connect(bg);
      bg.connect(voiceGain);
      registerSource(startLoopingBuffer(ctx, buffers.brown, body));
    }

    if (recipe.rumble > 0) {
      const rLp = ctx.createBiquadFilter();
      rLp.type = "lowpass";
      rLp.frequency.value = 220;
      const rg = ctx.createGain();
      rg.gain.value = recipe.rumble;
      rLp.connect(rg);
      rg.connect(voiceGain);
      registerSource(startLoopingBuffer(ctx, buffers.brown, rLp));
    }

    // Stochastic droplet patter
    const meanMs = Math.max(40, 1000 / Math.max(1, recipe.dropRate || 8));
    const spawnDrop = () => {
      if (!alive) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffers.white;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      const [lo, hi] = recipe.dropFreq || [1600, 4200];
      bp.frequency.value = lo + random() * (hi - lo);
      bp.Q.value = recipe.dropQ || 4.0;
      const env = ctx.createGain();
      const peak = 0.06 + random() * 0.14;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.018 + random() * 0.024);
      src.connect(bp);
      bp.connect(env);
      env.connect(voiceGain);
      src.start(now, random() * Math.max(0.2, buffers.white.duration - 0.1), 0.05);
      schedule(spawnDrop, meanMs * (0.45 + random() * 1.15));
    };
    schedule(spawnDrop, 140);

    // Stochastic rolling thunder
    if (recipe.thunder) {
      const th = recipe.thunder;
      const spawnThunder = () => {
        if (!alive) return;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = buffers.brown;
        const lpT = ctx.createBiquadFilter();
        lpT.type = "lowpass";
        lpT.frequency.setValueAtTime(th.lp * 1.9, now);
        lpT.frequency.exponentialRampToValueAtTime(Math.max(42, th.lp * 0.6), now + 4.8);
        const env = ctx.createGain();
        const peak = th.gain * (0.65 + random() * 0.4);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(peak, now + 0.22 + random() * 0.35);
        env.gain.linearRampToValueAtTime(peak * 0.55, now + 1.4);
        env.gain.linearRampToValueAtTime(peak * 0.72, now + 2.1);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 5.6);
        src.connect(lpT);
        lpT.connect(env);
        env.connect(voiceGain);
        src.start(now, random() * 0.5, 5.8);
        const nextMs = (th.minSec + random() * (th.maxSec - th.minSec)) * 1000;
        schedule(spawnThunder, nextMs);
      };
      schedule(spawnThunder, 1600 + random() * 2400);
    }
  } else if (kind === "water") {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = recipe.bp ?? 900;
    bp.Q.value = recipe.q ?? 0.8;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = recipe.lp ?? 4000;
    bp.connect(lp);
    lp.connect(voiceGain);
    registerSource(startLoopingBuffer(ctx, buffers[recipe.noise] || buffers.pink, bp));

    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = recipe.lfoHz ?? 0.2;
    lfoG.gain.value = (recipe.bp ?? 900) * 0.26;
    lfo.connect(lfoG);
    lfoG.connect(bp.frequency);
    lfo.start();
    registerSource(lfo);

    if (recipe.subBrown) {
      const subLp = ctx.createBiquadFilter();
      subLp.type = "lowpass";
      subLp.frequency.value = 320;
      const subG = ctx.createGain();
      subG.gain.value = recipe.subBrown;
      subLp.connect(subG);
      subG.connect(voiceGain);
      registerSource(startLoopingBuffer(ctx, buffers.brown, subLp));
    }

    // Echo bus for cave drips
    let bubbleDest = voiceGain;
    if (recipe.echo && typeof ctx.createDelay === "function") {
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.28;
      const fb = ctx.createGain();
      fb.gain.value = 0.42;
      const wet = ctx.createGain();
      wet.gain.value = 0.55;
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(voiceGain);
      const bus = ctx.createGain();
      bus.connect(voiceGain);
      bus.connect(delay);
      bubbleDest = bus;
      cleanups.push(() => {
        try { fb.disconnect(); delay.disconnect(); } catch { /* ignore */ }
      });
    }

    // Minnaert acoustic bubble chirps (rapid upward sine pitch sweep)
    const meanMs = Math.max(70, 1000 / Math.max(0.5, recipe.bubbleRate || 4));
    const spawnBubble = () => {
      if (!alive) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const fStart = recipe.bubbleMin + random() * (recipe.bubbleMax - recipe.bubbleMin);
      const dur = 0.025 + random() * 0.038;
      osc.type = "sine";
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(fStart * (1.45 + random() * 0.5), now + dur);
      const amp = recipe.echo ? 0.28 : 0.10 + random() * 0.08;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(amp, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(env);
      env.connect(bubbleDest);
      osc.start(now);
      osc.stop(now + dur + 0.01);
      schedule(spawnBubble, meanMs * (0.4 + random() * 1.3));
    };
    schedule(spawnBubble, 180);
  } else if (kind === "ocean") {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    const mid = (recipe.lpMin + recipe.lpMax) * 0.5;
    const half = (recipe.lpMax - recipe.lpMin) * 0.5;
    lp.frequency.value = mid;
    lp.Q.value = 0.7;

    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.62;
    lp.connect(swellGain);
    swellGain.connect(voiceGain);
    registerSource(startLoopingBuffer(ctx, buffers[recipe.noise] || buffers.pink, lp));

    const lfoA = ctx.createOscillator();
    const lfoAG = ctx.createGain();
    const lfoACut = ctx.createGain();
    lfoA.frequency.value = recipe.waveHzA;
    lfoAG.gain.value = 0.26;
    lfoACut.gain.value = half * 0.72;
    lfoA.connect(lfoAG);
    lfoA.connect(lfoACut);
    lfoAG.connect(swellGain.gain);
    lfoACut.connect(lp.frequency);
    lfoA.start();
    registerSource(lfoA);

    const lfoB = ctx.createOscillator();
    const lfoBG = ctx.createGain();
    const lfoBCut = ctx.createGain();
    lfoB.frequency.value = recipe.waveHzB;
    lfoBG.gain.value = 0.14;
    lfoBCut.gain.value = half * 0.28;
    lfoB.connect(lfoBG);
    lfoB.connect(lfoBCut);
    lfoBG.connect(swellGain.gain);
    lfoBCut.connect(lp.frequency);
    lfoB.start();
    registerSource(lfoB);

    if (recipe.foam > 0) {
      const foamHp = ctx.createBiquadFilter();
      foamHp.type = "bandpass";
      foamHp.frequency.value = 2600;
      foamHp.Q.value = 0.9;
      const foamG = ctx.createGain();
      foamG.gain.value = recipe.foam * 0.35;
      foamHp.connect(foamG);
      foamG.connect(swellGain);
      registerSource(startLoopingBuffer(ctx, buffers.white, foamHp));
    }
  } else if (kind === "wind") {
    const bp1 = ctx.createBiquadFilter();
    bp1.type = "bandpass";
    bp1.frequency.value = recipe.f1;
    bp1.Q.value = recipe.q;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = "bandpass";
    bp2.frequency.value = recipe.f2;
    bp2.Q.value = recipe.q * 1.15;

    const g1 = ctx.createGain();
    g1.gain.value = 0.65;
    const g2 = ctx.createGain();
    g2.gain.value = 0.45;
    bp1.connect(g1); g1.connect(voiceGain);
    bp2.connect(g2); g2.connect(voiceGain);

    registerSource(startLoopingBuffer(ctx, buffers[recipe.noise] || buffers.pink, bp1, 0.1));
    registerSource(startLoopingBuffer(ctx, buffers[recipe.noise] || buffers.pink, bp2, 0.6));

    const lfoA = ctx.createOscillator();
    const lfoAF = ctx.createGain();
    const lfoAG = ctx.createGain();
    lfoA.frequency.value = recipe.lfoA;
    lfoAF.gain.value = recipe.span1;
    lfoAG.gain.value = 0.28;
    lfoA.connect(lfoAF); lfoAF.connect(bp1.frequency);
    lfoA.connect(lfoAG); lfoAG.connect(g1.gain);
    lfoA.start();
    registerSource(lfoA);

    const lfoB = ctx.createOscillator();
    const lfoBF = ctx.createGain();
    const lfoBG = ctx.createGain();
    lfoB.frequency.value = recipe.lfoB;
    lfoBF.gain.value = recipe.span2;
    lfoBG.gain.value = 0.24;
    lfoB.connect(lfoBF); lfoBF.connect(bp2.frequency);
    lfoB.connect(lfoBG); lfoBG.connect(g2.gain);
    lfoB.start();
    registerSource(lfoB);
  } else if (kind === "fire") {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = recipe.rumbleLp;
    const rGain = ctx.createGain();
    rGain.gain.value = recipe.rumbleGain;
    lp.connect(rGain);
    rGain.connect(voiceGain);
    registerSource(startLoopingBuffer(ctx, buffers.brown, lp));

    // Gentle hearth flicker LFO
    const flicker = ctx.createOscillator();
    const flG = ctx.createGain();
    flicker.frequency.value = 0.42;
    flG.gain.value = 0.16;
    flicker.connect(flG);
    flG.connect(rGain.gain);
    flicker.start();
    registerSource(flicker);

    // Crisp ember crackles
    const crackleMeanMs = Math.max(45, 1000 / Math.max(1, recipe.crackleRate));
    const spawnCrackle = () => {
      if (!alive) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffers.white;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = 2400 + random() * 3600;
      hp.Q.value = 2.8;
      const env = ctx.createGain();
      const peak = (0.18 + random() * 0.34) * recipe.bright;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.001);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.006 + random() * 0.012);
      src.connect(hp); hp.connect(env); env.connect(voiceGain);
      src.start(now, random() * Math.max(0.2, buffers.white.duration - 0.05), 0.025);
      schedule(spawnCrackle, crackleMeanMs * (0.25 + random() * 1.6));
    };
    schedule(spawnCrackle, 90);

    // Warm wood pops
    const popMeanMs = Math.max(180, 1000 / Math.max(0.5, recipe.popRate));
    const spawnPop = () => {
      if (!alive) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "triangle";
      const f0 = 520 + random() * 680;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.018);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.14 + random() * 0.14, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      osc.connect(env); env.connect(voiceGain);
      osc.start(now); osc.stop(now + 0.028);
      schedule(spawnPop, popMeanMs * (0.35 + random() * 1.65));
    };
    schedule(spawnPop, 260);
  } else if (kind === "night") {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = recipe.bedLp;
    const bg = ctx.createGain();
    bg.gain.value = recipe.bedGain;
    lp.connect(bg);
    bg.connect(voiceGain);
    registerSource(startLoopingBuffer(ctx, buffers.brown, lp));

    // Realistic pulsed cricket / katydid chirps
    const meanMs = Math.max(280, 1000 / Math.max(0.2, recipe.chirpRate));
    const spawnChirp = () => {
      if (!alive) return;
      const now = ctx.currentTime;
      const freqs = recipe.cricketFreqs || [4200];
      const baseHz = freqs[Math.floor(random() * freqs.length)] * (0.985 + random() * 0.03);
      const pulses = 3 + Math.floor(random() * 2);
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = baseHz;
      env.gain.setValueAtTime(0.0001, now);
      const amp = recipe.chirpGain * (0.65 + random() * 0.45);
      for (let i = 0; i < pulses; i++) {
        const t0 = now + i * 0.055;
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(amp, t0 + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.044);
      }
      osc.connect(env); env.connect(voiceGain);
      osc.start(now);
      osc.stop(now + pulses * 0.055 + 0.02);
      schedule(spawnChirp, meanMs * (0.5 + random() * 1.1));
    };
    schedule(spawnChirp, 320);
  } else if (kind === "drone") {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = recipe.lp;
    lp.Q.value = 0.7;
    lp.connect(voiceGain);

    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = recipe.lfoHz ?? 0.06;
    lfoG.gain.value = recipe.lp * 0.28;
    lfo.connect(lfoG);
    lfoG.connect(lp.frequency);
    lfo.start();
    registerSource(lfo);

    const perOsc = 0.75 / Math.max(1, recipe.freqs.length * 2);
    for (const hz of recipe.freqs) {
      for (const sign of [-1, 1]) {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = recipe.wave || "triangle";
        osc.frequency.value = hz;
        osc.detune.value = sign * (recipe.detune ?? 4) * (0.85 + random() * 0.3);
        og.gain.value = perOsc;
        osc.connect(og);
        og.connect(lp);
        osc.start();
        registerSource(osc);
      }
    }

    if (recipe.airGain) {
      const airBp = ctx.createBiquadFilter();
      airBp.type = "bandpass";
      airBp.frequency.value = 1800;
      airBp.Q.value = 1.2;
      const ag = ctx.createGain();
      ag.gain.value = recipe.airGain;
      airBp.connect(ag);
      ag.connect(voiceGain);
      registerSource(startLoopingBuffer(ctx, buffers.pink, airBp));
    }
  } else if (kind === "tone") {
    if (recipe.mode === "strike") {
      const triggerStrike = () => {
        if (!alive) return;
        const now = ctx.currentTime;
        const base = recipe.baseHz * (0.996 + random() * 0.008);
        recipe.partials.forEach((ratio, idx) => {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = base * ratio;
          const amp = (0.55 / (idx + 1)) * (idx === 0 ? 1 : 0.7);
          const dec = recipe.decaySec / (1 + idx * 0.55);
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(amp, now + 0.035 + idx * 0.01);
          env.gain.exponentialRampToValueAtTime(0.0001, now + dec);
          osc.connect(env);
          env.connect(voiceGain);
          osc.start(now);
          osc.stop(now + dec + 0.05);
        });
        // Subtle binaural fundamental beat on singing bowl
        const beat = ctx.createOscillator();
        const bEnv = ctx.createGain();
        beat.type = "sine";
        beat.frequency.value = base + 1.7;
        bEnv.gain.setValueAtTime(0.0001, now);
        bEnv.gain.linearRampToValueAtTime(0.28, now + 0.05);
        bEnv.gain.exponentialRampToValueAtTime(0.0001, now + recipe.decaySec);
        beat.connect(bEnv); bEnv.connect(voiceGain);
        beat.start(now); beat.stop(now + recipe.decaySec + 0.05);

        const [minS, maxS] = recipe.intervalSec;
        schedule(triggerStrike, (minS + random() * (maxS - minS)) * 1000);
      };
      schedule(triggerStrike, 80);
    } else if (recipe.mode === "sustain") {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = recipe.lp;
      const g = ctx.createGain();
      g.gain.value = 1;
      lp.connect(g);
      g.connect(voiceGain);
      const each = 0.7 / Math.max(1, recipe.freqs.length);
      for (const hz of recipe.freqs) {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = recipe.wave || "sine";
        osc.frequency.value = hz;
        og.gain.value = each;
        osc.connect(og); og.connect(lp);
        osc.start();
        registerSource(osc);
      }
      if (recipe.shimmerHz) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = recipe.shimmerHz;
        lg.gain.value = 0.25;
        lfo.connect(lg); lg.connect(g.gain);
        lfo.start();
        registerSource(lfo);
      }
    } else if (recipe.mode === "bloom") {
      const spawnNote = () => {
        if (!alive) return;
        const now = ctx.currentTime;
        const hz = recipe.notes[Math.floor(random() * recipe.notes.length)];
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = hz;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.32, now + 2.8);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 8.5);
        osc.connect(env); env.connect(voiceGain);
        osc.start(now); osc.stop(now + 8.6);
        schedule(spawnNote, 2400 + random() * 2600);
      };
      schedule(spawnNote, 60);
      schedule(spawnNote, 1800);
    } else if (recipe.mode === "pipe") {
      for (const hz of recipe.freqs) {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = hz;
        og.gain.value = 0.28;
        osc.connect(og); og.connect(voiceGain);
        osc.start();
        registerSource(osc);
      }
      const breathBp = ctx.createBiquadFilter();
      breathBp.type = "bandpass";
      breathBp.frequency.value = recipe.breathHz;
      breathBp.Q.value = 8.5;
      const bg = ctx.createGain();
      bg.gain.value = 0.42;
      breathBp.connect(bg); bg.connect(voiceGain);
      registerSource(startLoopingBuffer(ctx, buffers.pink, breathBp));
    }
  } else if (kind === "mechanical") {
    if (recipe.mode === "hum") {
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = recipe.airHp;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = recipe.airLp;
      const airG = ctx.createGain();
      airG.gain.value = 0.85;
      hp.connect(lp); lp.connect(airG); airG.connect(voiceGain);
      registerSource(startLoopingBuffer(ctx, buffers.pink, hp));

      const hum1 = ctx.createOscillator();
      const hum1G = ctx.createGain();
      hum1.type = "sine";
      hum1.frequency.value = recipe.humHz;
      hum1G.gain.value = 0.14;
      hum1.connect(hum1G); hum1G.connect(voiceGain);
      hum1.start();
      registerSource(hum1);

      const hum2 = ctx.createOscillator();
      const hum2G = ctx.createGain();
      hum2.type = "sine";
      hum2.frequency.value = recipe.humHz * 2;
      hum2G.gain.value = 0.05;
      hum2.connect(hum2G); hum2G.connect(voiceGain);
      hum2.start();
      registerSource(hum2);

      if (recipe.flutterHz > 0) {
        const fl = ctx.createOscillator();
        const flG = ctx.createGain();
        fl.frequency.value = recipe.flutterHz;
        flG.gain.value = 0.06;
        fl.connect(flG); flG.connect(airG.gain);
        fl.start();
        registerSource(fl);
      }
    } else if (recipe.mode === "heart") {
      const periodMs = Math.round((60 / (recipe.bpm || 60)) * 1000);
      const triggerBeat = () => {
        if (!alive) return;
        const now = ctx.currentTime;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 130;
        lp.connect(voiceGain);
        // S1 lub
        const s1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        s1.type = "sine";
        s1.frequency.setValueAtTime(58, now);
        s1.frequency.exponentialRampToValueAtTime(34, now + 0.16);
        g1.gain.setValueAtTime(0.0001, now);
        g1.gain.linearRampToValueAtTime(0.85, now + 0.025);
        g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
        s1.connect(g1); g1.connect(lp);
        s1.start(now); s1.stop(now + 0.21);
        // S2 dub
        const t2 = now + 0.255;
        const s2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        s2.type = "sine";
        s2.frequency.setValueAtTime(72, t2);
        s2.frequency.exponentialRampToValueAtTime(42, t2 + 0.13);
        g2.gain.setValueAtTime(0.0001, t2);
        g2.gain.linearRampToValueAtTime(0.62, t2 + 0.02);
        g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.16);
        s2.connect(g2); g2.connect(lp);
        s2.start(t2); s2.stop(t2 + 0.18);
      };
      triggerBeat();
      repeat(triggerBeat, periodMs);
    } else if (recipe.mode === "pulse") {
      const periodMs = Math.round((60 / (recipe.bpm || 40)) * 1000);
      const triggerPulse = () => {
        if (!alive) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(recipe.baseHz, now);
        osc.frequency.exponentialRampToValueAtTime(recipe.baseHz * 0.88, now + 0.85);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.62, now + 0.12);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
        osc.connect(env); env.connect(voiceGain);
        osc.start(now); osc.stop(now + 1.0);
      };
      triggerPulse();
      repeat(triggerPulse, periodMs);
    }
  }

  return {
    stop() {
      alive = false;
      for (const id of timers) {
        clearTimeout(id);
        clearInterval(id);
      }
      timers.clear();
      for (const s of stops) {
        try { s.stop(); } catch { /* already stopped */ }
        try { s.disconnect(); } catch { /* ignore */ }
      }
      stops.length = 0;
      for (const fn of cleanups) {
        try { fn(); } catch { /* ignore */ }
      }
      try { voiceGain.disconnect(); } catch { /* ignore */ }
    },
  };
}

// ---------------------------------------------------------------------------
// StillpointWebAudioEngine — Stateful Multi-Layer Soundscape Mixer
// ---------------------------------------------------------------------------

export class StillpointWebAudioEngine {
  #ctxFactory;
  #random;
  #generation = 0;
  #fading = new Map();
  #ctx = null;
  #buffers = null;
  #masterBus = null;
  #masterFilter = null;
  #masterGain = null;
  #limiter = null;
  #analyser = null;
  #layers = new Map();
  #masterVolume = 0.8;
  #masterWarmth = 0.55;
  #masterMuted = false;
  #paused = false;
  #soloSoundId = null;
  #listeners = new Set();
  #nextId = 1;

  constructor(options = {}) {
    this.#random = options.random ?? Math.random;
    this.#ctxFactory = options.createAudioContext || (() => {
      const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctor) throw new Error("WebAudio API is not available in this browser.");
      return new Ctor();
    });
  }

  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #notify() {
    const snap = this.getSnapshot();
    for (const fn of this.#listeners) {
      try { fn(snap); } catch { /* isolate UI subscribers */ }
    }
  }

  #ensureContext() {
    if (this.#ctx) return this.#ctx;
    const ctx = this.#ctxFactory();
    this.#ctx = ctx;
    this.#buffers = createNoiseBuffers(ctx, this.#random);

    this.#masterBus = ctx.createGain();
    this.#masterBus.gain.value = 1;

    this.#masterFilter = ctx.createBiquadFilter();
    this.#masterFilter.type = "lowpass";
    this.#masterFilter.frequency.value = toneToCutoffHz(this.#masterWarmth);
    this.#masterFilter.Q.value = 0.5;

    this.#masterGain = ctx.createGain();
    this.#masterGain.gain.value = this.#effectiveMasterGain();

    // Gentle safety limiter preventing clipping when 8 layers stack
    this.#limiter = typeof ctx.createDynamicsCompressor === "function" ? ctx.createDynamicsCompressor() : null;
    if (this.#limiter) {
      this.#limiter.threshold.value = -10;
      this.#limiter.knee.value = 12;
      this.#limiter.ratio.value = 8;
      this.#limiter.attack.value = 0.005;
      this.#limiter.release.value = 0.18;
    }

    this.#analyser = typeof ctx.createAnalyser === "function" ? ctx.createAnalyser() : null;
    if (this.#analyser) {
      this.#analyser.fftSize = 256;
      this.#analyser.smoothingTimeConstant = 0.84;
    }

    this.#masterBus.connect(this.#masterFilter);
    this.#masterFilter.connect(this.#masterGain);
    let tail = this.#masterGain;
    if (this.#limiter) {
      tail.connect(this.#limiter);
      tail = this.#limiter;
    }
    if (this.#analyser) {
      tail.connect(this.#analyser);
      tail = this.#analyser;
    }
    tail.connect(ctx.destination);
    return ctx;
  }

  #effectiveMasterGain() {
    if (this.#masterMuted || this.#paused) return 0;
    return this.#masterVolume;
  }

  #effectiveLayerGain(entry) {
    if (entry.muted) return 0;
    if (this.#soloSoundId && this.#soloSoundId !== entry.soundId) return 0;
    return entry.volume;
  }

  #applyLayerGains(rampSec = 0.08) {
    if (!this.#ctx) return;
    const now = this.#ctx.currentTime;
    for (const entry of this.#layers.values()) {
      const target = this.#effectiveLayerGain(entry);
      if (typeof entry.gainNode.gain.setTargetAtTime === "function") {
        entry.gainNode.gain.setTargetAtTime(target, now, Math.max(0.015, rampSec / 3));
      } else {
        entry.gainNode.gain.value = target;
      }
    }
  }

  #applyMasterGain(rampSec = 0.08) {
    if (!this.#ctx || !this.#masterGain) return;
    const now = this.#ctx.currentTime;
    const target = this.#effectiveMasterGain();
    if (typeof this.#masterGain.gain.setTargetAtTime === "function") {
      this.#masterGain.gain.setTargetAtTime(target, now, Math.max(0.015, rampSec / 3));
    } else {
      this.#masterGain.gain.value = target;
    }
  }

  async ensureRunning() {
    const ctx = this.#ensureContext();
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      await ctx.resume();
    }
    this.#notify();
    return ctx.state;
  }

  async addLayer(soundId, options = {}) {
    if (!SOUND_MAP.has(soundId)) {
      throw new Error(`Unknown sound: ${soundId}`);
    }
    if (this.#layers.has(soundId)) {
      return this.#layers.get(soundId).playbackId;
    }
    if (this.#layers.size >= MAX_LAYERS) {
      throw new Error(`Maximum ${MAX_LAYERS} layers — remove one first`);
    }

    const generation = this.#generation;
    const ctx = this.#ensureContext();
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      await ctx.resume();
      // Other requests may have completed or the mixer may have stopped.
      // Admit the voice synchronously after the final await.
      if (ctx !== this.#ctx || generation !== this.#generation) {
        throw new Error("Layer request cancelled by stop");
      }
      const existing = this.#layers.get(soundId);
      if (existing) return existing.playbackId;
      if (this.#layers.size >= MAX_LAYERS) {
        throw new Error(`Maximum ${MAX_LAYERS} layers — remove one first`);
      }
    }
    if (this.#paused) {
      this.#paused = false;
      this.#applyMasterGain(0.15);
    }

    const volume = clamp(options.volume, 0, 1, 0.5);
    const pan = clamp(options.pan, -1, 1, 0);
    const tone = clamp(options.tone, 0, 1, 0.5);
    const fadeSec = clamp(options.fadeSec, 0.05, 4.0, 0.45);
    const playbackId = `web-${this.#nextId++}-${soundId}`;

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = "lowpass";
    toneFilter.frequency.value = toneToCutoffHz(tone);
    toneFilter.Q.value = 0.5;

    const gainNode = ctx.createGain();
    gainNode.gain.value = 0.0001;

    const panner = typeof ctx.createStereoPanner === "function" ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      toneFilter.connect(gainNode);
      gainNode.connect(panner);
      panner.connect(this.#masterBus);
    } else {
      toneFilter.connect(gainNode);
      gainNode.connect(this.#masterBus);
    }

    const recipe = SOUND_RECIPES[soundId] || { kind: "noise", noise: "pink", hp: 40, lp: 6000, gain: 0.45 };
    const voice = buildVoiceGraph(ctx, this.#buffers, recipe, toneFilter, this.#random);

    const entry = {
      soundId,
      playbackId,
      volume,
      pan,
      tone,
      muted: false,
      toneFilter,
      gainNode,
      panner,
      voice,
    };
    this.#layers.set(soundId, entry);

    const now = ctx.currentTime;
    const target = this.#effectiveLayerGain(entry);
    if (typeof gainNode.gain.setTargetAtTime === "function") {
      gainNode.gain.setTargetAtTime(target, now, fadeSec / 3);
    } else {
      gainNode.gain.value = target;
    }

    this.#notify();
    return playbackId;
  }

  removeLayer(soundIdOrPlaybackId, fadeMs = 260) {
    let entry = this.#layers.get(soundIdOrPlaybackId);
    if (!entry) {
      for (const candidate of this.#layers.values()) {
        if (candidate.playbackId === soundIdOrPlaybackId) {
          entry = candidate;
          break;
        }
      }
    }
    if (!entry) return false;

    this.#layers.delete(entry.soundId);
    if (this.#soloSoundId === entry.soundId) {
      this.#soloSoundId = null;
      this.#applyLayerGains(0.12);
    }

    const cleanupNow = () => {
      entry.voice.stop();
      try { entry.toneFilter.disconnect(); } catch { /* ignore */ }
      try { entry.gainNode.disconnect(); } catch { /* ignore */ }
      try { entry.panner?.disconnect(); } catch { /* ignore */ }
    };

    if (this.#ctx && fadeMs > 0 && typeof entry.gainNode.gain.setTargetAtTime === "function") {
      const now = this.#ctx.currentTime;
      entry.gainNode.gain.setTargetAtTime(0.0001, now, (fadeMs / 1000) / 3);
      const id = setTimeout(() => {
        if (this.#fading.delete(id)) cleanupNow();
      }, fadeMs + 40);
      this.#fading.set(id, cleanupNow);
    } else {
      cleanupNow();
    }

    this.#notify();
    return true;
  }

  setLayerVolume(soundIdOrPlaybackId, volume) {
    const entry = this.#findLayer(soundIdOrPlaybackId);
    if (!entry) return false;
    entry.volume = clamp(volume, 0, 1, entry.volume);
    if (entry.muted && entry.volume > 0) entry.muted = false;
    this.#applyLayerGains(0.06);
    this.#notify();
    return true;
  }

  setLayerPan(soundIdOrPlaybackId, pan) {
    const entry = this.#findLayer(soundIdOrPlaybackId);
    if (!entry) return false;
    entry.pan = clamp(pan, -1, 1, 0);
    if (entry.panner && this.#ctx) {
      if (typeof entry.panner.pan.setTargetAtTime === "function") {
        entry.panner.pan.setTargetAtTime(entry.pan, this.#ctx.currentTime, 0.03);
      } else {
        entry.panner.pan.value = entry.pan;
      }
    }
    this.#notify();
    return true;
  }

  setLayerTone(soundIdOrPlaybackId, tone) {
    const entry = this.#findLayer(soundIdOrPlaybackId);
    if (!entry) return false;
    entry.tone = clamp(tone, 0, 1, 0.5);
    const hz = toneToCutoffHz(entry.tone);
    if (this.#ctx && typeof entry.toneFilter.frequency.setTargetAtTime === "function") {
      entry.toneFilter.frequency.setTargetAtTime(hz, this.#ctx.currentTime, 0.04);
    } else {
      entry.toneFilter.frequency.value = hz;
    }
    this.#notify();
    return true;
  }

  toggleMute(soundIdOrPlaybackId) {
    const entry = this.#findLayer(soundIdOrPlaybackId);
    if (!entry) return false;
    entry.muted = !entry.muted;
    this.#applyLayerGains(0.08);
    this.#notify();
    return entry.muted;
  }

  toggleSolo(soundIdOrPlaybackId) {
    const entry = this.#findLayer(soundIdOrPlaybackId);
    if (!entry) return false;
    this.#soloSoundId = this.#soloSoundId === entry.soundId ? null : entry.soundId;
    if (this.#soloSoundId === entry.soundId && entry.muted) {
      entry.muted = false;
    }
    this.#applyLayerGains(0.08);
    this.#notify();
    return this.#soloSoundId === entry.soundId;
  }

  setMasterVolume(level) {
    this.#masterVolume = clamp(level, 0, 1, this.#masterVolume);
    if (this.#masterMuted && this.#masterVolume > 0) this.#masterMuted = false;
    this.#applyMasterGain(0.06);
    this.#notify();
  }

  setMasterWarmth(warmth) {
    this.#masterWarmth = clamp(warmth, 0, 1, this.#masterWarmth);
    if (this.#masterFilter && this.#ctx) {
      const hz = toneToCutoffHz(this.#masterWarmth);
      if (typeof this.#masterFilter.frequency.setTargetAtTime === "function") {
        this.#masterFilter.frequency.setTargetAtTime(hz, this.#ctx.currentTime, 0.05);
      } else {
        this.#masterFilter.frequency.value = hz;
      }
    }
    this.#notify();
  }

  toggleMasterMute() {
    this.#masterMuted = !this.#masterMuted;
    this.#applyMasterGain(0.08);
    this.#notify();
    return this.#masterMuted;
  }

  async togglePause() {
    this.#paused = !this.#paused;
    if (!this.#paused && this.#ctx && this.#ctx.state === "suspended" && typeof this.#ctx.resume === "function") {
      await this.#ctx.resume();
    }
    this.#applyMasterGain(0.22);
    this.#notify();
    return this.#paused;
  }

  async loadMix(layers, options = {}) {
    const norm = normalizeMixSnapshot({
      layers,
      masterVolume: options.masterVolume ?? this.#masterVolume,
      masterWarmth: options.masterWarmth ?? this.#masterWarmth,
    });
    this.stopAll(180);
    const generation = this.#generation;
    this.#paused = false;
    if (options.masterVolume !== undefined) this.#masterVolume = norm.masterVolume;
    if (options.masterWarmth !== undefined) this.#masterWarmth = norm.masterWarmth;
    for (const l of norm.layers) {
      if (generation !== this.#generation) return;
      await this.addLayer(l.soundId, { volume: l.volume, pan: l.pan, tone: l.tone, fadeSec: 0.55 });
    }
    this.#applyMasterGain(0.18);
    this.#notify();
  }

  async loadScene(sceneId) {
    const scene = CURATED_SCENES.find((s) => s.id === sceneId);
    if (!scene) throw new Error(`Unknown scene: ${sceneId}`);
    await this.loadMix(scene.layers);
    return scene;
  }

  stopAll(fadeMs = 240) {
    this.#generation++;
    const ids = [...this.#layers.keys()];
    for (const id of ids) {
      this.removeLayer(id, fadeMs);
    }
    this.#soloSoundId = null;
    this.#paused = false;
    this.#notify();
  }

  getFrequencyData(targetArray) {
    if (!this.#analyser) return null;
    const out = targetArray || new Uint8Array(this.#analyser.frequencyBinCount);
    this.#analyser.getByteFrequencyData(out);
    return out;
  }

  getSnapshot() {
    return {
      audioState: this.#ctx ? this.#ctx.state : "idle",
      paused: this.#paused,
      masterVolume: this.#masterVolume,
      masterWarmth: this.#masterWarmth,
      masterMuted: this.#masterMuted,
      soloSoundId: this.#soloSoundId,
      layers: [...this.#layers.values()].map((l) => ({
        soundId: l.soundId,
        playbackId: l.playbackId,
        volume: l.volume,
        pan: l.pan,
        tone: l.tone,
        muted: l.muted,
        solo: this.#soloSoundId === l.soundId,
      })),
    };
  }

  #findLayer(soundIdOrPlaybackId) {
    if (this.#layers.has(soundIdOrPlaybackId)) return this.#layers.get(soundIdOrPlaybackId);
    for (const entry of this.#layers.values()) {
      if (entry.playbackId === soundIdOrPlaybackId) return entry;
    }
    return null;
  }

  dispose() {
    this.stopAll(0);
    for (const [id, cleanup] of this.#fading) {
      clearTimeout(id);
      cleanup();
    }
    this.#fading.clear();
    if (this.#ctx && typeof this.#ctx.close === "function") {
      try { this.#ctx.close(); } catch { /* ignore */ }
    }
    this.#ctx = null;
    this.#buffers = null;
    this.#masterBus = null;
    this.#masterFilter = null;
    this.#masterGain = null;
    this.#limiter = null;
    this.#analyser = null;
    this.#listeners.clear();
  }
}
