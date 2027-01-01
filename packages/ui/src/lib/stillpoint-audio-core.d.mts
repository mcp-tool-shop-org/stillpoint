export const MAX_LAYERS: number;
export const CATEGORIES: readonly string[];

export interface SoundCatalogItem {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly tagline: string;
}

export const SOUNDS: readonly SoundCatalogItem[];
export const SOUND_MAP: Map<string, SoundCatalogItem>;

export interface StaticSoundCatalog {
  categories: string[];
  sounds: SoundCatalogItem[];
  grouped: Record<string, SoundCatalogItem[]>;
}

export function buildStaticCatalog(): StaticSoundCatalog;

export interface MixLayerSpec {
  soundId: string;
  volume: number;
  pan: number;
  tone: number;
}

export interface CuratedScene {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly accent: string;
  readonly layers: readonly MixLayerSpec[];
}

export const CURATED_SCENES: readonly CuratedScene[];

export interface BreathingPhase {
  readonly key: string;
  readonly label: string;
  readonly duration: number;
  readonly from: number;
  readonly to: number;
}

export interface BreathingPattern {
  readonly id: string;
  readonly name: string;
  readonly cadence: string;
  readonly phases: readonly BreathingPhase[];
}

export const BREATHING_PATTERNS: readonly BreathingPattern[];

export interface BreathState {
  active: boolean;
  phase: string;
  label: string;
  progress: number;
  scale: number;
  remainingSec: number;
}

export function computeBreathState(patternId: string, elapsedSec: number): BreathState;
export function clamp(val: unknown, min: number, max: number, fallback?: number): number;

export interface MixSnapshot {
  layers: MixLayerSpec[];
  masterVolume: number;
  masterWarmth: number;
  breath: string;
}

export function normalizeMixSnapshot(snapshot: Partial<MixSnapshot> | null | undefined): MixSnapshot;
export function encodeMixHash(snapshot: Partial<MixSnapshot>): string;
export function decodeMixHash(hash: string): MixSnapshot | null;

export const SOUND_RECIPES: Readonly<Record<string, Record<string, unknown>>>;

export interface EngineLayerSnapshot {
  soundId: string;
  playbackId: string;
  volume: number;
  pan: number;
  tone: number;
  muted: boolean;
  solo: boolean;
}

export interface EngineSnapshot {
  audioState: string;
  paused: boolean;
  masterVolume: number;
  masterWarmth: number;
  masterMuted: boolean;
  soloSoundId: string | null;
  layers: EngineLayerSnapshot[];
}

export class StillpointWebAudioEngine {
  constructor(options?: { createAudioContext?: () => AudioContext; random?: () => number });
  subscribe(listener: (snap: EngineSnapshot) => void): () => void;
  ensureRunning(): Promise<string>;
  addLayer(soundId: string, options?: { volume?: number; pan?: number; tone?: number; fadeSec?: number }): Promise<string>;
  removeLayer(soundIdOrPlaybackId: string, fadeMs?: number): boolean;
  setLayerVolume(soundIdOrPlaybackId: string, volume: number): boolean;
  setLayerPan(soundIdOrPlaybackId: string, pan: number): boolean;
  setLayerTone(soundIdOrPlaybackId: string, tone: number): boolean;
  toggleMute(soundIdOrPlaybackId: string): boolean;
  toggleSolo(soundIdOrPlaybackId: string): boolean;
  setMasterVolume(level: number): void;
  setMasterWarmth(warmth: number): void;
  toggleMasterMute(): boolean;
  togglePause(): Promise<boolean>;
  loadMix(layers: readonly Partial<MixLayerSpec>[], options?: { masterVolume?: number; masterWarmth?: number }): Promise<void>;
  loadScene(sceneId: string): Promise<CuratedScene>;
  stopAll(fadeMs?: number): void;
  getFrequencyData(targetArray?: Uint8Array): Uint8Array | null;
  getSnapshot(): EngineSnapshot;
  dispose(): void;
}
