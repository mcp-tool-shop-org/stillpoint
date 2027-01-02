import { useState, useEffect, useCallback, useRef } from "react";
import {
  api,
  type MixerState,
  type SoundCatalog,
  type DeviceInfo,
  type Preset,
} from "../lib/api.js";
import {
  createBrowserAudioAdapter,
  createServerAudioAdapter,
  handleSseDisconnect,
  type EngineMode,
  type RegulatorModeAdapter,
} from "../lib/regulator-adapters.js";
import type { RegulatorError } from "../lib/regulator-errors.js";
import {
  computeTimerTick,
  loadLocalPresets,
  mergeCatalogTaglines,
  shareMixLink,
} from "../lib/regulator-helpers.js";
import { formatLiveAnnouncement } from "../lib/slider-a11y.js";
import {
  buildStaticCatalog,
  decodeMixHash,
  StillpointWebAudioEngine,
  type EngineSnapshot,
} from "../lib/stillpoint-audio-core.mjs";

export type { EngineMode };

const API_BASE = import.meta.env?.VITE_API_BASE || "/api";
const STATIC_CATALOG: SoundCatalog = buildStaticCatalog();

const INITIAL_SERVER_STATE: MixerState = {
  layers: [],
  deviceId: null,
  masterVolume: 0.8,
  timer: null,
  error: null,
};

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
  const [serverMasterMuted, setServerMasterMuted] = useState<boolean>(false);
  const [timerEndTime, setTimerEndTime] = useState<number | null>(null);
  const [timerDisplay, setTimerDisplay] = useState<number | null>(null);
  const [browserError, setBrowserError] = useState<RegulatorError | null>(null);

  const modeRef = useRef<EngineMode>(mode);
  modeRef.current = mode;
  const serverStateRef = useRef<MixerState>(serverState);
  serverStateRef.current = serverState;
  const localPresetsRef = useRef<Preset[]>(localPresets);
  localPresetsRef.current = localPresets;
  const serverPresetsRef = useRef<Preset[]>(serverPresets);
  serverPresetsRef.current = serverPresets;
  const catalogRef = useRef<SoundCatalog>(catalog);
  catalogRef.current = catalog;
  const preFadeVolumeRef = useRef<number | null>(null);
  const announceSeqRef = useRef<number>(0);

  const announce = useCallback((msg: string) => {
    announceSeqRef.current += 1;
    setStatusMessage(formatLiveAnnouncement(msg, announceSeqRef.current));
  }, []);

  const browserAdapterRef = useRef<RegulatorModeAdapter | null>(null);
  if (!browserAdapterRef.current) {
    browserAdapterRef.current = createBrowserAudioAdapter({
      getEngine: () => engineRef.current,
      staticCatalog: STATIC_CATALOG,
      getLocalPresets: () => localPresetsRef.current,
      setLocalPresets,
      setActiveSceneId,
      setError: setBrowserError,
      setTimerEndTime,
      getPreFadeVolume: () => preFadeVolumeRef.current,
      setPreFadeVolume: (vol) => {
        preFadeVolumeRef.current = vol;
      },
      announce,
    });
  }

  const serverAdapterRef = useRef<RegulatorModeAdapter | null>(null);
  if (!serverAdapterRef.current) {
    serverAdapterRef.current = createServerAudioAdapter({
      api,
      getServerState: () => serverStateRef.current,
      setServerState,
      setServerPresets,
      setActiveSceneId,
      setStopping,
      announce,
      getCatalog: () => catalogRef.current,
      getServerPresets: () => serverPresetsRef.current,
      onMasterMutedChange: setServerMasterMuted,
    });
  }

  const activeAdapter = mode === "server" ? serverAdapterRef.current : browserAdapterRef.current;

  // Subscribe to local WebAudio engine updates & dispose on unmount
  useEffect(() => {
    const engine = engineRef.current!;
    const unsub = engine.subscribe((snap) => setBrowserSnap(snap));
    return () => {
      unsub();
      engine.dispose();
      engineRef.current = null;
      serverAdapterRef.current?.dispose();
    };
  }, []);

  // Announce native Tauri minimize-to-tray feedback if running inside the desktop shell
  useEffect(() => {
    const tauriEvent = (
      window as unknown as {
        __TAURI__?: {
          event?: {
            listen?: (
              event: string,
              handler: (ev: { payload?: unknown }) => void,
            ) => Promise<() => void>;
          };
        };
      }
    ).__TAURI__?.event;
    if (!tauriEvent?.listen) return;
    let unlisten: (() => void) | undefined;
    let active = true;
    void tauriEvent
      .listen("stillpoint:hidden-to-tray", (ev) => {
        if (!active) return;
        const msg =
          typeof ev.payload === "string" && ev.payload.trim()
            ? ev.payload
            : "Stillpoint minimized to the system tray. Open the Stillpoint tray icon to restore or quit.";
        announce(msg);
      })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});
    return () => {
      active = false;
      unlisten?.();
    };
  }, [announce]);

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
      setCatalog(mergeCatalogTaglines(data, STATIC_CATALOG));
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
          setBrowserError((prev) => (prev?.code === "connection_lost" ? null : prev));
        } catch {
          // Ignore malformed SSE payload
        }
      };
      es.onerror = () => {
        if (cancelled) return;
        handleSseDisconnect(modeRef.current, {
          setServerAvailable,
          setMode,
          setBrowserError,
        });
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
      const currentMaster = engineRef.current?.getSnapshot().masterVolume ?? 0.8;
      const result = computeTimerTick(
        effectiveEndTime,
        Date.now(),
        preFadeVolumeRef.current,
        currentMaster,
      );
      setTimerDisplay(result.remainingSec);

      if (mode === "browser" && engineRef.current) {
        preFadeVolumeRef.current = result.nextPreFadeVolume;
        if (result.fadeVolume !== null) {
          engineRef.current.setMasterVolume(result.fadeVolume);
        }
        if (result.completed) {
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

  const addLayer = useCallback((soundId: string) => activeAdapter.addLayer(soundId), [activeAdapter]);
  const removeLayer = useCallback((playbackId: string) => activeAdapter.removeLayer(playbackId), [activeAdapter]);
  const setLayerVolume = useCallback((playbackId: string, level: number) => activeAdapter.setLayerVolume(playbackId, level), [activeAdapter]);
  const setLayerPan = useCallback((playbackId: string, pan: number) => activeAdapter.setLayerPan(playbackId, pan), [activeAdapter]);
  const setLayerTone = useCallback((playbackId: string, tone: number) => activeAdapter.setLayerTone(playbackId, tone), [activeAdapter]);
  const toggleMute = useCallback((playbackId: string, currentVolume: number) => activeAdapter.toggleMute(playbackId, currentVolume), [activeAdapter]);
  const toggleSolo = useCallback((playbackId: string) => activeAdapter.toggleSolo(playbackId), [activeAdapter]);
  const isMuted = useCallback((playbackId: string) => activeAdapter.isMuted(playbackId), [activeAdapter, browserSnap.layers]);
  const stopAll = useCallback(() => activeAdapter.stopAll(), [activeAdapter]);
  const togglePause = useCallback(() => activeAdapter.togglePause(), [activeAdapter]);
  const loadScene = useCallback((sceneId: string) => activeAdapter.loadScene(sceneId), [activeAdapter]);
  const setDevice = useCallback((deviceId: string | null) => activeAdapter.setDevice(deviceId), [activeAdapter]);
  const setMasterVolume = useCallback((level: number) => activeAdapter.setMasterVolume(level), [activeAdapter]);
  const setMasterWarmth = useCallback((warmth: number) => activeAdapter.setMasterWarmth(warmth), [activeAdapter]);
  const toggleMasterMute = useCallback(() => activeAdapter.toggleMasterMute(), [activeAdapter]);
  const savePreset = useCallback((rawName: string) => activeAdapter.savePreset(rawName), [activeAdapter]);
  const loadPreset = useCallback((id: string) => activeAdapter.loadPreset(id), [activeAdapter]);
  const deletePreset = useCallback((id: string) => activeAdapter.deletePreset(id), [activeAdapter]);
  const setTimer = useCallback((seconds: number) => activeAdapter.setTimer(seconds), [activeAdapter]);
  const cancelTimer = useCallback(() => activeAdapter.cancelTimer(), [activeAdapter]);

  const copyShareLink = useCallback(async () => {
    const result = await shareMixLink({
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
    announce(
      result.copied
        ? "Shareable mix link copied to clipboard"
        : "Updated URL hash with current mix",
    );
    return true;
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
    masterMuted: mode === "server" ? serverMasterMuted : browserSnap.masterMuted,
    catalog,
    devices,
    stopping,
    presets: mode === "server" ? serverPresets : localPresets,
    activeSceneId,
    breathMode,
    setBreathMode,
    statusMessage,
    announce,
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
