import type { MixerState, Preset, RegulatorApi, SoundCatalog } from "./api.js";
import {
  CONNECTION_LOST_ERROR,
  createRegulatorError,
  type RegulatorError,
} from "./regulator-errors.js";
import {
  removeLocalPreset,
  saveLocalPresets,
  upsertLocalPreset,
  type StorageLike,
} from "./regulator-helpers.js";
import {
  CURATED_SCENES,
  type CuratedScene,
  type EngineSnapshot,
  type MixLayerSpec,
} from "./stillpoint-audio-core.mjs";

export type EngineMode = "browser" | "server";

export interface BrowserEngineLike {
  addLayer(soundId: string, options?: { volume?: number; pan?: number; tone?: number }): Promise<string>;
  removeLayer(id: string): boolean;
  setLayerVolume(id: string, volume: number): boolean;
  setLayerPan(id: string, pan: number): boolean;
  setLayerTone(id: string, tone: number): boolean;
  toggleMute(id: string): boolean;
  toggleSolo(id: string): boolean;
  setMasterVolume(level: number): void;
  setMasterWarmth(warmth: number): void;
  toggleMasterMute(): boolean;
  togglePause(): Promise<boolean>;
  loadMix(layers: readonly Partial<MixLayerSpec>[], options?: { masterVolume?: number; masterWarmth?: number }): Promise<void>;
  loadScene(sceneId: string): Promise<CuratedScene>;
  stopAll(fadeMs?: number): void;
  getSnapshot(): EngineSnapshot;
}

export type ServerApiLike = Pick<
  RegulatorApi,
  | "addLayer"
  | "removeLayer"
  | "setLayerVolume"
  | "stopAll"
  | "setDevice"
  | "setMasterVolume"
  | "savePreset"
  | "loadPreset"
  | "deletePreset"
  | "setTimer"
  | "cancelTimer"
>;

export interface RegulatorModeAdapter {
  addLayer(soundId: string): Promise<void>;
  removeLayer(playbackId: string): Promise<void>;
  setLayerVolume(playbackId: string, level: number): void;
  setLayerPan(playbackId: string, pan: number): void;
  setLayerTone(playbackId: string, tone: number): void;
  toggleMute(playbackId: string, currentVolume: number): void;
  toggleSolo(playbackId: string): void;
  isMuted(playbackId: string): boolean;
  stopAll(): Promise<void>;
  togglePause(): Promise<void>;
  loadScene(sceneId: string): Promise<void>;
  setDevice(deviceId: string | null): Promise<void>;
  setMasterVolume(level: number): void;
  setMasterWarmth(warmth: number): void;
  toggleMasterMute(): void;
  isMasterMuted(): boolean;
  savePreset(rawName: string): Promise<boolean>;
  loadPreset(id: string): Promise<void>;
  deletePreset(id: string): Promise<void>;
  setTimer(seconds: number): Promise<void>;
  cancelTimer(): Promise<void>;
  dispose(): void;
}

export interface BrowserAdapterDeps {
  getEngine: () => BrowserEngineLike | null;
  staticCatalog: SoundCatalog;
  getLocalPresets: () => Preset[];
  setLocalPresets: (updater: (prev: Preset[]) => Preset[]) => void;
  setActiveSceneId: (id: string | null) => void;
  setError: (err: RegulatorError | null) => void;
  setTimerEndTime: (endTime: number | null) => void;
  getPreFadeVolume: () => number | null;
  setPreFadeVolume: (vol: number | null) => void;
  announce: (msg: string) => void;
  storage?: StorageLike | null;
  now?: () => number;
}

export function createBrowserAudioAdapter(deps: BrowserAdapterDeps): RegulatorModeAdapter {
  const now = deps.now ?? Date.now;

  return {
    async addLayer(soundId: string): Promise<void> {
      deps.setActiveSceneId(null);
      deps.setError(null);
      try {
        await deps.getEngine()?.addLayer(soundId, { volume: 0.52, pan: 0, tone: 0.55 });
        const meta = deps.staticCatalog.sounds.find((s) => s.id === soundId);
        deps.announce(`Added ${meta?.name ?? soundId}`);
      } catch (err) {
        deps.setError(createRegulatorError("layer_limit", err, "Could not add layer"));
      }
    },

    async removeLayer(playbackId: string): Promise<void> {
      deps.setActiveSceneId(null);
      const existing = deps.getEngine()?.getSnapshot().layers.find((l) => l.playbackId === playbackId);
      const meta = existing ? deps.staticCatalog.sounds.find((s) => s.id === existing.soundId) : undefined;
      deps.getEngine()?.removeLayer(playbackId);
      deps.announce(`Removed ${meta?.name ?? existing?.soundId ?? "layer"}`);
    },

    setLayerVolume(playbackId: string, level: number): void {
      deps.getEngine()?.setLayerVolume(playbackId, level);
    },

    setLayerPan(playbackId: string, pan: number): void {
      deps.getEngine()?.setLayerPan(playbackId, pan);
    },

    setLayerTone(playbackId: string, tone: number): void {
      deps.getEngine()?.setLayerTone(playbackId, tone);
    },

    toggleMute(playbackId: string): void {
      const engine = deps.getEngine();
      if (!engine) return;
      const before = engine.getSnapshot().layers.find((l) => l.playbackId === playbackId);
      const name = before
        ? (deps.staticCatalog.sounds.find((s) => s.id === before.soundId)?.name ?? before.soundId)
        : "layer";
      engine.toggleMute(playbackId);
      const nowMuted = engine.getSnapshot().layers.find((l) => l.playbackId === playbackId)?.muted ?? false;
      deps.announce(nowMuted ? `Muted ${name}` : `Unmuted ${name}`);
    },

    toggleSolo(playbackId: string): void {
      const engine = deps.getEngine();
      if (!engine) return;
      const before = engine.getSnapshot().layers.find((l) => l.playbackId === playbackId);
      const name = before
        ? (deps.staticCatalog.sounds.find((s) => s.id === before.soundId)?.name ?? before.soundId)
        : "layer";
      engine.toggleSolo(playbackId);
      const nowSolo = engine.getSnapshot().layers.find((l) => l.playbackId === playbackId)?.solo ?? false;
      deps.announce(nowSolo ? `Soloed ${name}` : `Unsoloed ${name}`);
    },

    isMuted(playbackId: string): boolean {
      return deps.getEngine()?.getSnapshot().layers.find((l) => l.playbackId === playbackId)?.muted ?? false;
    },

    async stopAll(): Promise<void> {
      deps.setActiveSceneId(null);
      deps.setTimerEndTime(null);
      deps.setPreFadeVolume(null);
      deps.getEngine()?.stopAll(240);
      deps.announce("Stopped all layers and cleared timer.");
    },

    async togglePause(): Promise<void> {
      const engine = deps.getEngine();
      if (!engine) return;
      deps.setError(null);
      try {
        if (engine.getSnapshot().layers.length === 0) {
          const scene = await engine.loadScene(CURATED_SCENES[0].id);
          deps.setActiveSceneId(scene.id);
          deps.announce(`Playing ${scene.name}`);
          return;
        }
        const nowPaused = await engine.togglePause();
        deps.announce(nowPaused ? "Paused soundscape" : "Resumed soundscape");
      } catch (err) {
        deps.setError(createRegulatorError("playback_failed", err, "Could not toggle playback"));
      }
    },

    async loadScene(sceneId: string): Promise<void> {
      const scene = CURATED_SCENES.find((s) => s.id === sceneId);
      if (!scene) return;
      deps.setError(null);
      deps.setActiveSceneId(sceneId);
      try {
        await deps.getEngine()?.loadScene(sceneId);
        deps.announce(`Loaded scene ${scene.name}`);
      } catch (err) {
        deps.setActiveSceneId(null);
        deps.setError(createRegulatorError("scene_load_failed", err, `Could not load scene "${scene.name}"`));
      }
    },

    async setDevice(): Promise<void> {
      // Output device selection is only supported in server mode
    },

    setMasterVolume(level: number): void {
      deps.getEngine()?.setMasterVolume(level);
    },

    setMasterWarmth(warmth: number): void {
      deps.getEngine()?.setMasterWarmth(warmth);
    },

    toggleMasterMute(): void {
      const muted = deps.getEngine()?.toggleMasterMute();
      deps.announce(muted ? "Master output muted" : "Master output unmuted");
    },

    isMasterMuted(): boolean {
      return deps.getEngine()?.getSnapshot().masterMuted ?? false;
    },

    async savePreset(rawName: string): Promise<boolean> {
      const trimmed = rawName.trim();
      if (!trimmed) return false;
      const snap = deps.getEngine()?.getSnapshot();
      if (!snap || snap.layers.length === 0) return false;
      const layers = snap.layers.map((l) => ({
        soundId: l.soundId,
        volume: l.volume,
        pan: l.pan,
        tone: l.tone,
      }));
      deps.setLocalPresets((prev) => {
        const next = upsertLocalPreset(prev, trimmed, layers, `mix-${now()}`);
        saveLocalPresets(next, deps.storage);
        return next;
      });
      deps.announce(`Saved mix "${trimmed}"`);
      return true;
    },

    async loadPreset(id: string): Promise<void> {
      deps.setActiveSceneId(null);
      deps.setError(null);
      const preset = deps.getLocalPresets().find((p) => p.id === id);
      if (!preset) return;
      try {
        await deps.getEngine()?.loadMix(preset.layers);
        deps.announce(`Loaded mix "${preset.name}"`);
      } catch (err) {
        deps.setError(createRegulatorError("preset_load_failed", err, `Could not load mix "${preset.name}"`));
      }
    },

    async deletePreset(id: string): Promise<void> {
      deps.setLocalPresets((prev) => {
        const next = removeLocalPreset(prev, id);
        saveLocalPresets(next, deps.storage);
        return next;
      });
      deps.announce("Deleted saved mix");
    },

    async setTimer(seconds: number): Promise<void> {
      deps.setPreFadeVolume(null);
      deps.setTimerEndTime(now() + seconds * 1000);
      deps.announce(`Sleep timer set for ${Math.round(seconds / 60)} minutes`);
    },

    async cancelTimer(): Promise<void> {
      const preFade = deps.getPreFadeVolume();
      if (preFade !== null) {
        deps.getEngine()?.setMasterVolume(preFade);
        deps.setPreFadeVolume(null);
      }
      deps.setTimerEndTime(null);
      deps.announce("Sleep timer cancelled");
    },

    dispose(): void {
      // Engine lifecycle is owned by the hook mount effect
    },
  };
}

export interface ServerAdapterDeps {
  api: ServerApiLike;
  getServerState: () => MixerState;
  setServerState: (updater: (prev: MixerState) => MixerState) => void;
  setServerPresets: (updater: (prev: Preset[]) => Preset[]) => void;
  setActiveSceneId: (id: string | null) => void;
  setStopping: (stopping: boolean) => void;
  announce: (msg: string) => void;
  getCatalog?: () => SoundCatalog;
  getServerPresets?: () => Preset[];
  onMasterMutedChange?: (muted: boolean) => void;
  debounceMs?: number;
}

export function createServerAudioAdapter(deps: ServerAdapterDeps): RegulatorModeAdapter {
  const debounceMs = deps.debounceMs ?? 80;
  const muteMap = new Map<string, number>();
  const volumeTimers = new Map<string, ReturnType<typeof setTimeout>>();
  let masterVolumeTimer: ReturnType<typeof setTimeout> | null = null;
  let masterMuted = false;
  let preMuteMasterVolume = 0.8;

  const setMasterMuted = (next: boolean) => {
    masterMuted = next;
    deps.onMasterMutedChange?.(next);
  };

  const soundName = (soundId: string): string =>
    deps.getCatalog?.().sounds.find((s) => s.id === soundId)?.name ?? soundId;

  const setError = (code: string, err: unknown, fallback: string) => {
    const error = createRegulatorError(code, err, fallback);
    deps.setServerState((s) => ({ ...s, error }));
  };

  const clearError = () => {
    deps.setServerState((s) => (s.error ? { ...s, error: null } : s));
  };

  const adapter: RegulatorModeAdapter = {
    async addLayer(soundId: string): Promise<void> {
      deps.setActiveSceneId(null);
      clearError();
      try {
        await deps.api.addLayer(soundId, 0.52);
        deps.announce(`Added ${soundName(soundId)}`);
      } catch (err) {
        setError("layer_add_failed", err, "Could not add layer");
      }
    },

    async removeLayer(playbackId: string): Promise<void> {
      deps.setActiveSceneId(null);
      const existing = deps.getServerState().layers.find((l) => l.playbackId === playbackId);
      try {
        await deps.api.removeLayer(playbackId);
        muteMap.delete(playbackId);
        deps.announce(`Removed ${existing ? soundName(existing.soundId) : "layer"}`);
      } catch (err) {
        setError("layer_remove_failed", err, "Could not remove layer");
      }
    },

    setLayerVolume(playbackId: string, level: number): void {
      let prevVolume = level;
      deps.setServerState((s) => {
        const existing = s.layers.find((l) => l.playbackId === playbackId);
        if (existing) prevVolume = existing.volume;
        return {
          ...s,
          layers: s.layers.map((l) => (l.playbackId === playbackId ? { ...l, volume: level } : l)),
        };
      });
      const existingTimer = volumeTimers.get(playbackId);
      if (existingTimer) clearTimeout(existingTimer);
      volumeTimers.set(
        playbackId,
        setTimeout(() => {
          volumeTimers.delete(playbackId);
          deps.api.setLayerVolume(playbackId, level).catch((err) => {
            const error = createRegulatorError("volume_failed", err, "Could not update layer volume");
            deps.setServerState((s) => ({
              ...s,
              error,
              layers: s.layers.map((l) =>
                l.playbackId === playbackId ? { ...l, volume: prevVolume } : l,
              ),
            }));
          });
        }, debounceMs),
      );
    },

    setLayerPan(): void {
      // Spatial pan is browser-mode only
    },

    setLayerTone(): void {
      // Per-layer tone filter is browser-mode only
    },

    toggleMute(playbackId: string, currentVolume: number): void {
      const existing = deps.getServerState().layers.find((l) => l.playbackId === playbackId);
      const label = existing ? soundName(existing.soundId) : "layer";
      if (muteMap.has(playbackId)) {
        const prev = muteMap.get(playbackId) ?? 0.5;
        muteMap.delete(playbackId);
        adapter.setLayerVolume(playbackId, prev);
        deps.announce(`Unmuted ${label}`);
      } else {
        muteMap.set(playbackId, currentVolume);
        adapter.setLayerVolume(playbackId, 0);
        deps.announce(`Muted ${label}`);
      }
    },

    toggleSolo(): void {
      // Solo is browser-mode only
    },

    isMuted(playbackId: string): boolean {
      return muteMap.has(playbackId);
    },

    async stopAll(): Promise<void> {
      deps.setActiveSceneId(null);
      deps.setStopping(true);
      try {
        await deps.api.stopAll();
        muteMap.clear();
        if (deps.getServerState().timer) {
          try {
            await deps.api.cancelTimer();
          } catch (err) {
            setError("timer_cancel_failed", err, "Could not cancel sleep timer");
          }
        }
        deps.announce("Stopped all layers and cleared timer.");
      } catch (err) {
        setError("stop_all_failed", err, "Could not stop layers");
      } finally {
        deps.setStopping(false);
      }
    },

    async togglePause(): Promise<void> {
      // Pause/resume is browser-mode only
    },

    async loadScene(sceneId: string): Promise<void> {
      const scene = CURATED_SCENES.find((s) => s.id === sceneId);
      if (!scene) return;
      clearError();
      deps.setActiveSceneId(sceneId);
      try {
        await deps.api.stopAll();
        for (const layer of scene.layers) {
          await deps.api.addLayer(layer.soundId, layer.volume, 450);
        }
        deps.announce(`Loaded scene ${scene.name}`);
      } catch (err) {
        deps.setActiveSceneId(null);
        setError("scene_load_failed", err, `Could not load scene "${scene.name}"`);
      }
    },

    async setDevice(deviceId: string | null): Promise<void> {
      try {
        await deps.api.setDevice(deviceId);
        deps.announce(deviceId ? "Switched audio output device" : "Switched to default audio output device");
      } catch (err) {
        setError("device_failed", err, "Could not switch audio device");
      }
    },

    setMasterVolume(level: number): void {
      if (masterMuted && level > 0) {
        setMasterMuted(false);
      }
      if (!masterMuted && level > 0) {
        preMuteMasterVolume = level;
      }
      let prevMasterVolume = deps.getServerState().masterVolume;
      deps.setServerState((s) => {
        prevMasterVolume = s.masterVolume;
        return { ...s, masterVolume: level };
      });
      if (masterVolumeTimer) clearTimeout(masterVolumeTimer);
      masterVolumeTimer = setTimeout(() => {
        masterVolumeTimer = null;
        deps.api.setMasterVolume(level).catch((err) => {
          const error = createRegulatorError(
            "master_volume_failed",
            err,
            "Could not update master volume",
          );
          deps.setServerState((s) => ({
            ...s,
            masterVolume: prevMasterVolume,
            error,
          }));
        });
      }, debounceMs);
    },

    setMasterWarmth(): void {
      // Master warmth filter is browser-mode only
    },

    toggleMasterMute(): void {
      if (masterMuted) {
        const restore = preMuteMasterVolume > 0 ? preMuteMasterVolume : 0.8;
        setMasterMuted(false);
        adapter.setMasterVolume(restore);
        deps.announce("Master output unmuted");
      } else {
        const current = deps.getServerState().masterVolume;
        preMuteMasterVolume = current > 0 ? current : 0.8;
        setMasterMuted(true);
        adapter.setMasterVolume(0);
        deps.announce("Master output muted");
      }
    },

    isMasterMuted(): boolean {
      return masterMuted;
    },

    async savePreset(rawName: string): Promise<boolean> {
      const trimmed = rawName.trim();
      if (!trimmed) return false;
      try {
        const preset = await deps.api.savePreset(trimmed);
        deps.setServerPresets((ps) => [...ps, preset]);
        deps.announce(`Saved mix "${trimmed}"`);
        return true;
      } catch (err) {
        setError("preset_save_failed", err, "Could not save preset");
        return false;
      }
    },

    async loadPreset(id: string): Promise<void> {
      deps.setActiveSceneId(null);
      const preset = deps.getServerPresets?.().find((p) => p.id === id);
      try {
        await deps.api.loadPreset(id);
        deps.announce(preset ? `Loaded mix "${preset.name}"` : "Loaded saved mix");
      } catch (err) {
        setError("preset_load_failed", err, "Could not load preset");
      }
    },

    async deletePreset(id: string): Promise<void> {
      const preset = deps.getServerPresets?.().find((p) => p.id === id);
      try {
        await deps.api.deletePreset(id);
        deps.setServerPresets((ps) => ps.filter((p) => p.id !== id));
        deps.announce(preset ? `Deleted saved mix "${preset.name}"` : "Deleted saved mix");
      } catch (err) {
        setError("preset_delete_failed", err, "Could not delete preset");
      }
    },

    async setTimer(seconds: number): Promise<void> {
      try {
        await deps.api.setTimer(seconds);
        deps.announce(`Sleep timer set for ${Math.round(seconds / 60)} minutes`);
      } catch (err) {
        setError("timer_failed", err, "Could not set sleep timer");
      }
    },

    async cancelTimer(): Promise<void> {
      try {
        await deps.api.cancelTimer();
        deps.announce("Sleep timer cancelled");
      } catch (err) {
        setError("timer_cancel_failed", err, "Could not cancel sleep timer");
      }
    },

    dispose(): void {
      for (const timer of volumeTimers.values()) clearTimeout(timer);
      volumeTimers.clear();
      if (masterVolumeTimer) {
        clearTimeout(masterVolumeTimer);
        masterVolumeTimer = null;
      }
    },
  };

  return adapter;
}

export function handleSseDisconnect(
  currentMode: EngineMode,
  callbacks: {
    setServerAvailable: (available: boolean) => void;
    setMode: (mode: EngineMode) => void;
    setBrowserError: (error: RegulatorError | null) => void;
  },
): void {
  callbacks.setServerAvailable(false);
  if (currentMode === "server") {
    callbacks.setMode("browser");
    callbacks.setBrowserError(CONNECTION_LOST_ERROR);
  }
}
