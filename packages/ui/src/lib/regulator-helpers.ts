import type { Preset, SoundCatalog } from "./api.js";
import { encodeMixHash, type MixSnapshot } from "./stillpoint-audio-core.mjs";

export const LOCAL_PRESETS_KEY = "stillpoint:mixes:v1";
export const MAX_LOCAL_PRESETS = 24;
export const FADE_OUT_WINDOW_SEC = 15;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadLocalPresets(storage: StorageLike | null = defaultStorage()): Preset[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LOCAL_PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Preset[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalPresets(
  presets: Preset[],
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(LOCAL_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota / privacy-mode errors
  }
}

export function upsertLocalPreset(
  existing: readonly Preset[],
  name: string,
  layers: Preset["layers"],
  id = `mix-${Date.now()}`,
): Preset[] {
  const trimmed = name.trim();
  const preset: Preset = { id, name: trimmed, layers };
  const lowered = trimmed.toLowerCase();
  return [preset, ...existing.filter((p) => p.name.toLowerCase() !== lowered)].slice(
    0,
    MAX_LOCAL_PRESETS,
  );
}

export function removeLocalPreset(existing: readonly Preset[], id: string): Preset[] {
  return existing.filter((p) => p.id !== id);
}

export interface TimerTickResult {
  remainingSec: number;
  completed: boolean;
  nextPreFadeVolume: number | null;
  fadeVolume: number | null;
}

export function computeTimerTick(
  endTime: number,
  nowMs: number,
  preFadeVolume: number | null,
  currentMasterVolume: number,
): TimerTickResult {
  const remainingSec = Math.max(0, Math.ceil((endTime - nowMs) / 1000));
  if (remainingSec <= 0) {
    return {
      remainingSec: 0,
      completed: true,
      nextPreFadeVolume: preFadeVolume,
      fadeVolume: null,
    };
  }
  if (remainingSec <= FADE_OUT_WINDOW_SEC) {
    const baseVolume = preFadeVolume ?? currentMasterVolume;
    const ratio = remainingSec / FADE_OUT_WINDOW_SEC;
    return {
      remainingSec,
      completed: false,
      nextPreFadeVolume: baseVolume,
      fadeVolume: baseVolume * ratio * ratio,
    };
  }
  return {
    remainingSec,
    completed: false,
    nextPreFadeVolume: preFadeVolume,
    fadeVolume: null,
  };
}

export function mergeCatalogTaglines(
  serverCatalog: SoundCatalog,
  staticCatalog: SoundCatalog,
): SoundCatalog {
  const taglineById = new Map<string, string>();
  for (const s of staticCatalog.sounds) {
    if (s.tagline) taglineById.set(s.id, s.tagline);
  }
  return {
    ...serverCatalog,
    sounds: serverCatalog.sounds.map((s) => {
      const tagline = taglineById.get(s.id);
      return tagline ? { ...s, tagline } : s;
    }),
  };
}

export interface ShareEnvironment {
  location?: { origin: string; pathname: string };
  history?: { replaceState: (data: unknown, unused: string, url?: string | null) => void };
  clipboard?: { writeText?: (text: string) => Promise<void> };
}

export interface ShareMixResult {
  hash: string;
  url: string;
  copied: boolean;
}

export async function shareMixLink(
  snapshot: Partial<MixSnapshot>,
  env?: ShareEnvironment,
): Promise<ShareMixResult> {
  const hash = encodeMixHash(snapshot);
  const loc = env?.location ?? (typeof window !== "undefined" ? window.location : { origin: "", pathname: "" });
  const hist = env?.history ?? (typeof window !== "undefined" ? window.history : undefined);
  const clip = env?.clipboard ?? (typeof navigator !== "undefined" ? navigator.clipboard : undefined);
  const url = `${loc.origin}${loc.pathname}${hash}`;
  try {
    hist?.replaceState(null, "", hash);
    if (clip?.writeText) {
      await clip.writeText(url);
      return { hash, url, copied: true };
    }
    return { hash, url, copied: false };
  } catch {
    return { hash, url, copied: false };
  }
}
