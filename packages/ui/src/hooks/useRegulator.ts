import { useState, useEffect, useCallback, useRef } from "react";
import {
  api,
  type MixerState,
  type SoundCatalog,
  type DeviceInfo,
  type Preset,
} from "../lib/api.js";
import {
  buildStaticCatalog,
  CURATED_SCENES,
  decodeMixHash,
  encodeMixHash,
  StillpointWebAudioEngine,
  type EngineSnapshot,
} from "../lib/stillpoint-audio-core.mjs";

const API_BASE = import.meta.env.VITE_API_BASE || "/api";
const LOCAL_PRESETS_KEY = "stillpoint:mixes:v1";

export type EngineMode = "browser" | "server";

const STATIC_CATALOG: SoundCatalog = buildStaticCatalog();

const INITIAL_SERVER_STATE: MixerState = {
  layers: [],
  deviceId: null,
  masterVolume: 0.8,
  timer: null,
  error: null,
};

function loadLocalPresets(): Preset[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalPresets(presets: Preset[]): void {
  try {
    window.localStorage.setItem(LOCAL_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors
  }
}

export function useRegulator() {
  const engineRef = useRef<StillpointWebAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new StillpointWebAudioEngine();
  }

  const [mode, setMode] = useState<EngineMode>("browser");
  const [serverAvailable, setServerAvailable] = useState(false);
  const [serverState, setServerState] = useState<MixerState>(INITIAL_SERVER_STATE);
  const [browserSnap, setBrowserSnap] = useState<EngineSnapshot>(() => engineRef.current!.getSnapshot());
  const [catalog, setCatalog] = useState<SoundCatalog>(STATIC_CATALOG);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [stopping, setStopping] = useState(false);
  const [serverPresets, setServerPresets] = useState<Preset[]>([]);
  const [localPresets, setLocalPresets] = useState<Preset[]>(() => loadLocalPresets());
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [breathMode, setBreathMode] = useState<string>("off");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [timerEndTime, setTimerEndTime] = useState<number | null>(null);
  const [timerDisplay, setTimerDisplay] = useState<number | null>(null);
  const [browserError, setBrowserError] = useState<{ code: string; message: string } | null>(null);

  const muteMap = useRef<Map<string, number>>(new Map());
  const masterVolumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const preFadeVolumeRef = useRef<number | null>(null);

  // Subscribe to local WebAudio engine updates & dispose on unmount
  useEffect(() => {
    const engine = engineRef.current!;
    const unsub = engine.subscribe((snap) => setBrowserSnap(snap));
    return () => {
      unsub();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Hydrate mix from URL hash on initial load (waits for user gesture to resume AudioContext if needed)
  useEffect(() => {
    const decoded = decodeMixHash(window.location.hash);
    if (!decoded) return;
    if (decoded.breath) setBreathMode(decoded.breath);
    const engine = engineRef.current;
    if (!engine) return;
    engine.loadMix(decoded.layers, {
      masterVolume: decoded.masterVolume,
      masterWarmth: decoded.masterWarmth,
    }).then(() => {
      setStatusMessage("Loaded shared mix from link — click Play if audio is paused.");
    }).catch(() => {
      // Browser autoplay gate may keep AudioContext suspended until Play click
    });
  }, []);

  // Probe local Stillpoint server (REST + SSE) without blocking standalone browser audio
  useEffect(() => {
    let cancelled = false;
    let es: EventSource | null = null;

    api.getSounds().then((data) => {
      if (cancelled) return;
      setCatalog({
        ...data,
        sounds: data.sounds.map((s) => {
          const base = STATIC_CATALOG.sounds.find((st) => st.id === s.id);
          return base ? { ...s, tagline: base.tagline } : s;
        }),
      });
      setServerAvailable(true);
      api.getDevices().then((d) => { if (!cancelled) setDevices(d); }).catch(() => {});
      api.getPresets().then((p) => { if (!cancelled) setServerPresets(p); }).catch(() => {});

      es = new EventSource(`${API_BASE}/events`);
      es.onmessage = (e) => {
        if (cancelled) return;
        try {
          const next = JSON.parse(e.data) as MixerState;
          setServerState(next);
          setServerAvailable(true);
          // Only auto-switch to server mode if native SonicRuntime is actually running
          if (!next.error || (next.error.code !== "runtime_missing" && next.error.code !== "runtime_connect_failed")) {
            setMode((prev) => (prev === "server" ? "server" : prev));
          }
        } catch {
          // Ignore malformed SSE payload
        }
      };
      es.onerror = () => {
        if (cancelled) return;
        setServerAvailable(false);
        setMode("browser");
      };
    }).catch(() => {
      // Standalone browser WebAudio mode — no local server needed
      if (!cancelled) {
        setServerAvailable(false);
        setMode("browser");
      }
    });

    return () => {
      cancelled = true;
      es?.close();
      for (const timer of volumeTimers.current.values()) clearTimeout(timer);
      volumeTimers.current.clear();
      if (masterVolumeTimer.current) clearTimeout(masterVolumeTimer.current);
    };
  }, []);

  // Active countdown timer & smooth 15-second exponential fade-out in Browser mode
  const effectiveEndTime = mode === "server" ? (serverState.timer?.endTime ?? null) : timerEndTime;

  useEffect(() => {
    if (!effectiveEndTime) {
      setTimerDisplay(null);
      preFadeVolumeRef.current = null;
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((effectiveEndTime - Date.now()) / 1000));
      setTimerDisplay(remaining);

      if (mode === "browser" && engineRef.current) {
        if (remaining <= 15 && remaining > 0) {
          if (preFadeVolumeRef.current === null) {
            preFadeVolumeRef.current = engineRef.current.getSnapshot().masterVolume;
          }
          const ratio = remaining / 15;
          engineRef.current.setMasterVolume(preFadeVolumeRef.current * ratio * ratio);
        }
        if (remaining <= 0) {
          engineRef.current.stopAll(400);
          if (preFadeVolumeRef.current !== null) {
            const restore = preFadeVolumeRef.current;
            preFadeVolumeRef.current = null;
            setTimeout(() => engineRef.current?.setMasterVolume(restore), 500);
          }
          setTimerEndTime(null);
          setActiveSceneId(null);
          setStatusMessage("Sleep timer completed — mix faded out gently.");
        }
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [effectiveEndTime, mode]);

  const activeState: MixerState = mode === "server"
    ? serverState
    : {
        layers: browserSnap.layers,
        deviceId: null,
        masterVolume: browserSnap.masterVolume,
        timer: timerEndTime ? { endTime: timerEndTime } : null,
        error: browserError,
      };

  const announce = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  const addLayer = useCallback(async (soundId: string) => {
    setActiveSceneId(null);
    setBrowserError(null);
    if (mode === "browser") {
      try {
        await engineRef.current?.addLayer(soundId, { volume: 0.52, pan: 0, tone: 0.55 });
        const meta = STATIC_CATALOG.sounds.find((s) => s.id === soundId);
        announce(`Added ${meta?.name ?? soundId}`);
      } catch (err) {
        setBrowserError({ code: "layer_limit", message: err instanceof Error ? err.message : String(err) });
      }
      return;
    }
    try {
      await api.addLayer(soundId, 0.52);
    } catch {
      // Server error arrives via SSE
    }
  }, [mode, announce]);

  const removeLayer = useCallback(async (playbackId: string) => {
    setActiveSceneId(null);
    if (mode === "browser") {
      engineRef.current?.removeLayer(playbackId);
      return;
    }
    try {
      await api.removeLayer(playbackId);
    } catch {
      // Error via SSE
    }
  }, [mode]);

  const setLayerVolume = useCallback((playbackId: string, level: number) => {
    if (mode === "browser") {
      engineRef.current?.setLayerVolume(playbackId, level);
      return;
    }
    let prevVolume = level;
    setServerState((s) => {
      const existing = s.layers.find((l) => l.playbackId === playbackId);
      if (existing) prevVolume = existing.volume;
      return {
        ...s,
        layers: s.layers.map((l) => (l.playbackId === playbackId ? { ...l, volume: level } : l)),
      };
    });
    const timers = volumeTimers.current;
    const existingTimer = timers.get(playbackId);
    if (existingTimer) clearTimeout(existingTimer);
    timers.set(
      playbackId,
      setTimeout(() => {
        api.setLayerVolume(playbackId, level).catch(() => {
          setServerState((s) => ({
            ...s,
            layers: s.layers.map((l) => (l.playbackId === playbackId ? { ...l, volume: prevVolume } : l)),
          }));
        });
        timers.delete(playbackId);
      }, 80),
    );
  }, [mode]);

  const setLayerPan = useCallback((playbackId: string, pan: number) => {
    if (mode === "browser") {
      engineRef.current?.setLayerPan(playbackId, pan);
    }
  }, [mode]);

  const setLayerTone = useCallback((playbackId: string, tone: number) => {
    if (mode === "browser") {
      engineRef.current?.setLayerTone(playbackId, tone);
    }
  }, [mode]);

  const toggleMute = useCallback((playbackId: string, currentVolume: number) => {
    if (mode === "browser") {
      engineRef.current?.toggleMute(playbackId);
      return;
    }
    if (muteMap.current.has(playbackId)) {
      const prev = muteMap.current.get(playbackId) ?? 0.5;
      muteMap.current.delete(playbackId);
      setLayerVolume(playbackId, prev);
    } else {
      muteMap.current.set(playbackId, currentVolume);
      setLayerVolume(playbackId, 0);
    }
  }, [mode, setLayerVolume]);

  const toggleSolo = useCallback((playbackId: string) => {
    if (mode === "browser") {
      engineRef.current?.toggleSolo(playbackId);
    }
  }, [mode]);

  const isMuted = useCallback((playbackId: string) => {
    if (mode === "browser") {
      return browserSnap.layers.find((l) => l.playbackId === playbackId)?.muted ?? false;
    }
    return muteMap.current.has(playbackId);
  }, [mode, browserSnap.layers]);

  const stopAll = useCallback(async () => {
    setActiveSceneId(null);
    setTimerEndTime(null);
    if (mode === "browser") {
      engineRef.current?.stopAll(240);
      announce("Stopped all layers and cleared timer.");
      return;
    }
    setStopping(true);
    try {
      await api.stopAll();
      if (serverState.timer) await api.cancelTimer().catch(() => {});
    } catch {
      // Error via SSE
    } finally {
      setStopping(false);
    }
  }, [mode, serverState.timer, announce]);

  const togglePause = useCallback(async () => {
    if (mode !== "browser" || !engineRef.current) return;
    if (browserSnap.layers.length === 0) {
      const scene = await engineRef.current.loadScene(CURATED_SCENES[0].id);
      setActiveSceneId(scene.id);
      announce(`Playing ${scene.name}`);
      return;
    }
    const nowPaused = await engineRef.current.togglePause();
    announce(nowPaused ? "Paused soundscape" : "Resumed soundscape");
  }, [mode, browserSnap.layers.length, announce]);

  const loadScene = useCallback(async (sceneId: string) => {
    const scene = CURATED_SCENES.find((s) => s.id === sceneId);
    if (!scene) return;
    setBrowserError(null);
    setActiveSceneId(sceneId);
    if (mode === "browser") {
      await engineRef.current?.loadScene(sceneId);
      announce(`Loaded scene ${scene.name}`);
      return;
    }
    try {
      await api.stopAll();
      for (const l of scene.layers) {
        await api.addLayer(l.soundId, l.volume, 450);
      }
      announce(`Loaded scene ${scene.name}`);
    } catch {
      // Server SSE reports any errors
    }
  }, [mode, announce]);

  const setDevice = useCallback(async (deviceId: string | null) => {
    if (mode !== "server") return;
    try {
      await api.setDevice(deviceId);
    } catch {
      setServerState((s) => ({ ...s, error: { code: "device_failed", message: "Could not switch audio device" } }));
    }
  }, [mode]);

  const setMasterVolume = useCallback((level: number) => {
    if (mode === "browser") {
      engineRef.current?.setMasterVolume(level);
      return;
    }
    setServerState((s) => ({ ...s, masterVolume: level }));
    if (masterVolumeTimer.current) clearTimeout(masterVolumeTimer.current);
    masterVolumeTimer.current = setTimeout(() => {
      api.setMasterVolume(level).catch(() => {});
      masterVolumeTimer.current = null;
    }, 80);
  }, [mode]);

  const setMasterWarmth = useCallback((warmth: number) => {
    if (mode === "browser") {
      engineRef.current?.setMasterWarmth(warmth);
    }
  }, [mode]);

  const toggleMasterMute = useCallback(() => {
    if (mode === "browser") {
      const m = engineRef.current?.toggleMasterMute();
      announce(m ? "Master output muted" : "Master output unmuted");
    }
  }, [mode, announce]);

  const savePreset = useCallback(async (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return false;
    if (mode === "browser") {
      const snap = engineRef.current?.getSnapshot();
      if (!snap || snap.layers.length === 0) return false;
      const preset: Preset = {
        id: `mix-${Date.now()}`,
        name: trimmed,
        layers: snap.layers.map((l) => ({ soundId: l.soundId, volume: l.volume, pan: l.pan, tone: l.tone })),
      };
      setLocalPresets((prev) => {
        const next = [preset, ...prev.filter((p) => p.name.toLowerCase() !== trimmed.toLowerCase())].slice(0, 24);
        saveLocalPresets(next);
        return next;
      });
      announce(`Saved mix "${trimmed}"`);
      return true;
    }
    try {
      const preset = await api.savePreset(trimmed);
      setServerPresets((ps) => [...ps, preset]);
      announce(`Saved mix "${trimmed}"`);
      return true;
    } catch {
      setServerState((s) => ({ ...s, error: { code: "preset_save_failed", message: "Could not save preset" } }));
      return false;
    }
  }, [mode, announce]);

  const loadPreset = useCallback(async (id: string) => {
    setActiveSceneId(null);
    if (mode === "browser") {
      const preset = localPresets.find((p) => p.id === id);
      if (!preset) return;
      await engineRef.current?.loadMix(preset.layers);
      announce(`Loaded mix "${preset.name}"`);
      return;
    }
    try {
      await api.loadPreset(id);
    } catch {
      setServerState((s) => ({ ...s, error: { code: "preset_load_failed", message: "Could not load preset" } }));
    }
  }, [mode, localPresets, announce]);

  const deletePreset = useCallback(async (id: string) => {
    if (mode === "browser") {
      setLocalPresets((prev) => {
        const next = prev.filter((p) => p.id !== id);
        saveLocalPresets(next);
        return next;
      });
      announce("Deleted saved mix");
      return;
    }
    try {
      await api.deletePreset(id);
      setServerPresets((ps) => ps.filter((p) => p.id !== id));
    } catch {
      setServerState((s) => ({ ...s, error: { code: "preset_delete_failed", message: "Could not delete preset" } }));
    }
  }, [mode, announce]);

  const setTimer = useCallback(async (seconds: number) => {
    if (mode === "browser") {
      preFadeVolumeRef.current = null;
      setTimerEndTime(Date.now() + seconds * 1000);
      announce(`Sleep timer set for ${Math.round(seconds / 60)} minutes`);
      return;
    }
    try {
      await api.setTimer(seconds);
    } catch {
      setServerState((s) => ({ ...s, error: { code: "timer_failed", message: "Could not set sleep timer" } }));
    }
  }, [mode, announce]);

  const cancelTimer = useCallback(async () => {
    if (mode === "browser") {
      if (preFadeVolumeRef.current !== null && engineRef.current) {
        engineRef.current.setMasterVolume(preFadeVolumeRef.current);
        preFadeVolumeRef.current = null;
      }
      setTimerEndTime(null);
      announce("Sleep timer cancelled");
      return;
    }
    try {
      await api.cancelTimer();
    } catch {
      setServerState((s) => ({ ...s, error: { code: "timer_cancel_failed", message: "Could not cancel sleep timer" } }));
    }
  }, [mode, announce]);

  const copyShareLink = useCallback(async () => {
    const hash = encodeMixHash({
      layers: activeState.layers.map((l) => ({
        soundId: l.soundId,
        volume: l.volume,
        pan: l.pan ?? 0,
        tone: l.tone ?? 0.5,
      })),
      masterVolume: activeState.masterVolume,
      masterWarmth: browserSnap.masterWarmth,
      breath: breathMode,
    });
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      window.history.replaceState(null, "", hash);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      announce("Shareable mix link copied to clipboard");
      return true;
    } catch {
      announce("Updated URL hash with current mix");
      return true;
    }
  }, [activeState.layers, activeState.masterVolume, browserSnap.masterWarmth, breathMode, announce]);

  const getFrequencyData = useCallback((buf?: Uint8Array) => {
    return engineRef.current?.getFrequencyData(buf) ?? null;
  }, []);

  return {
    mode,
    setMode,
    serverAvailable,
    state: activeState,
    browserSnap,
    catalog,
    devices,
    stopping,
    presets: mode === "server" ? serverPresets : localPresets,
    activeSceneId,
    breathMode,
    setBreathMode,
    statusMessage,
    timerDisplay,
    addLayer,
    removeLayer,
    setLayerVolume,
    setLayerPan,
    setLayerTone,
    toggleMute,
    toggleSolo,
    isMuted,
    stopAll,
    togglePause,
    loadScene,
    setDevice,
    setMasterVolume,
    setMasterWarmth,
    toggleMasterMute,
    savePreset,
    loadPreset,
    deletePreset,
    setTimer,
    cancelTimer,
    copyShareLink,
    getFrequencyData,
  };
}
