import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRegulator } from "./hooks/useRegulator.js";
import { SpectrumHorizon } from "./components/SpectrumHorizon.js";
import { SoundPicker } from "./components/SoundPicker.js";
import { LayerStrip } from "./components/LayerStrip.js";
import { DeviceSelect } from "./components/DeviceSelect.js";
import { ErrorBanner } from "./components/ErrorBanner.js";
import { CURATED_SCENES, MAX_LAYERS } from "./lib/stillpoint-audio-core.mjs";
import {
  readShortcutMode,
  resolveShortcutAction,
  writeShortcutMode,
  type ShortcutMode,
} from "./lib/shortcuts.js";
import { formatPercentValueText } from "./lib/slider-a11y.js";
import "./app.css";

const TIMER_OPTIONS: { label: string; seconds: number }[] = [
  { label: "15m", seconds: 15 * 60 },
  { label: "30m", seconds: 30 * 60 },
  { label: "1h", seconds: 60 * 60 },
  { label: "2h", seconds: 120 * 60 },
];

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function App() {
  const {
    mode,
    setMode,
    serverAvailable,
    state,
    browserSnap,
    masterMuted,
    catalog,
    devices,
    stopping,
    presets,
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
  } = useRegulator();

  const [mixName, setMixName] = useState("");
  const [shareCopied, setShareCopied] = useState(false);
  const [shortcutMode, setShortcutMode] = useState<ShortcutMode>(() => readShortcutMode());

  const mainRef = useRef<HTMLElement | null>(null);
  const timerCancelRef = useRef<HTMLButtonElement | null>(null);
  const firstTimerBtnRef = useRef<HTMLButtonElement | null>(null);
  const mixNameInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFocusRef = useRef<
    | { kind: "layer-remove"; targetPlaybackId: string | null; fallbackSoundId: string }
    | { kind: "timer-cancel" }
    | { kind: "timer-options" }
    | { kind: "preset-delete"; targetPresetId: string | null }
    | null
  >(null);

  const handleShortcutModeChange = (next: ShortcutMode) => {
    setShortcutMode(next);
    writeShortcutMode(next);
  };

  const layerCount = state.layers.length;
  const isPlaying = mode === "browser"
    ? layerCount > 0 && !browserSnap.paused && browserSnap.audioState === "running"
    : layerCount > 0;

  // Dynamic window title
  useEffect(() => {
    document.title = layerCount > 0
      ? `Stillpoint — ${layerCount} layer${layerCount > 1 ? "s" : ""}`
      : "Stillpoint — Ambient Soundscape Studio";
  }, [layerCount]);

  // Keyboard shortcuts (WCAG 2.2 SC 2.1.4: modifier-scoped by default, configurable to Off / Alt+Shift / Single key)
  useEffect(() => {
    if (shortcutMode === "off") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const action = resolveShortcutAction(e, {
        shortcutMode,
        audioMode: mode,
        layerCount,
      });
      if (!action) return;
      e.preventDefault();
      if (action === "toggle-play") {
        void togglePause();
      } else if (action === "stop-all") {
        void stopAll();
      } else if (action === "toggle-master-mute") {
        toggleMasterMute();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcutMode, mode, layerCount, togglePause, stopAll, toggleMasterMute]);

  const activeSoundIds = useMemo(
    () => new Set(state.layers.map((l) => l.soundId)),
    [state.layers],
  );

  const soundMap = useMemo(() => {
    const m = new Map<string, (typeof catalog.sounds)[0]>();
    for (const s of catalog.sounds) m.set(s.id, s);
    return m;
  }, [catalog.sounds]);

  // Honest status pill reflecting exact output state
  const { statusLabel, statusTone } = useMemo((): { statusLabel: string; statusTone: "live" | "ready" | "muted" | "solo" } => {
    if (layerCount === 0) {
      return { statusLabel: "WebAudio Ready · Pick a scene or sound", statusTone: "ready" };
    }
    if (mode === "browser" && browserSnap.paused) {
      return { statusLabel: `Paused · ${layerCount} layer${layerCount === 1 ? "" : "s"}`, statusTone: "ready" };
    }
    const allMuted = state.layers.every((l) => isMuted(l.playbackId) || l.volume === 0);
    if (masterMuted || state.masterVolume === 0 || allMuted) {
      return { statusLabel: "Muted · 0% Output", statusTone: "muted" };
    }
    if (mode === "browser" && browserSnap.soloSoundId) {
      const soloName = soundMap.get(browserSnap.soloSoundId)?.name ?? browserSnap.soloSoundId;
      return { statusLabel: `Solo · ${soloName}`, statusTone: "solo" };
    }
    const engineLabel = mode === "server" ? "SonicRuntime" : "Live WebAudio";
    return { statusLabel: `${engineLabel} · ${layerCount} layer${layerCount === 1 ? "" : "s"}`, statusTone: "live" };
  }, [layerCount, mode, browserSnap, masterMuted, state.layers, state.masterVolume, isMuted, soundMap]);

  const handleRemoveLayer = (playbackId: string) => {
    const idx = state.layers.findIndex((l) => l.playbackId === playbackId);
    const removed = idx >= 0 ? state.layers[idx] : undefined;
    if (removed) {
      const remaining = state.layers.filter((l) => l.playbackId !== playbackId);
      const neighbor = remaining[Math.min(idx, remaining.length - 1)] ?? null;
      pendingFocusRef.current = {
        kind: "layer-remove",
        targetPlaybackId: neighbor ? neighbor.playbackId : null,
        fallbackSoundId: removed.soundId,
      };
    }
    void removeLayer(playbackId);
  };

  const handleSetTimer = (seconds: number) => {
    pendingFocusRef.current = { kind: "timer-cancel" };
    void setTimer(seconds);
  };

  const handleCancelTimer = () => {
    pendingFocusRef.current = { kind: "timer-options" };
    void cancelTimer();
  };

  const handleDeletePreset = (id: string) => {
    const idx = presets.findIndex((p) => p.id === id);
    const remaining = presets.filter((p) => p.id !== id);
    const neighbor = remaining[Math.min(Math.max(idx, 0), remaining.length - 1)] ?? null;
    pendingFocusRef.current = {
      kind: "preset-delete",
      targetPresetId: neighbor ? neighbor.id : null,
    };
    void deletePreset(id);
  };

  const timerActive = timerDisplay !== null;

  useLayoutEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;

    if (pending.kind === "layer-remove") {
      if (pending.targetPlaybackId) {
        const nextBtn = document.querySelector<HTMLButtonElement>(
          `[data-layer-remove="${CSS.escape(pending.targetPlaybackId)}"]`,
        );
        if (nextBtn) {
          pendingFocusRef.current = null;
          nextBtn.focus();
          return;
        }
      }
      if (state.layers.length === 0) {
        pendingFocusRef.current = null;
        const pill = document.querySelector<HTMLButtonElement>(
          `[data-sound-id="${CSS.escape(pending.fallbackSoundId)}"]`,
        );
        if (pill && !pill.disabled) {
          pill.focus();
        } else {
          document.getElementById("sp-search-input")?.focus();
        }
      }
    } else if (pending.kind === "timer-cancel" && timerActive) {
      pendingFocusRef.current = null;
      timerCancelRef.current?.focus();
    } else if (pending.kind === "timer-options" && !timerActive) {
      pendingFocusRef.current = null;
      firstTimerBtnRef.current?.focus();
    } else if (pending.kind === "preset-delete") {
      if (pending.targetPresetId) {
        const nextDel = document.querySelector<HTMLButtonElement>(
          `[data-preset-delete="${CSS.escape(pending.targetPresetId)}"]`,
        );
        if (nextDel) {
          pendingFocusRef.current = null;
          nextDel.focus();
          return;
        }
      }
      if (presets.length === 0) {
        pendingFocusRef.current = null;
        mixNameInputRef.current?.focus();
      }
    }
  }, [state.layers, timerActive, presets]);

  const handleToggleSound = (soundId: string) => {
    const existing = state.layers.find((l) => l.soundId === soundId);
    if (existing) {
      void removeLayer(existing.playbackId);
    } else {
      void addLayer(soundId);
    }
  };

  const handleSavePreset = async () => {
    const name = mixName.trim() || `Mix ${presets.length + 1}`;
    const ok = await savePreset(name);
    if (ok) setMixName("");
  };

  const handleShare = async () => {
    await copyShareLink();
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 1800);
  };

  return (
    <div className="stillpoint">
      <header className="sp-header">
        <div className="sp-brand">
          <span className="sp-monogram" aria-hidden="true">SP</span>
          <div>
            <h1>Stillpoint</h1>
            <p className="sp-tagline">Ambient soundscape mixer for focus &amp; regulation</p>
          </div>
        </div>

        <div className="sp-header-right">
          {serverAvailable ? (
            <div className="sp-mode-switch" role="group" aria-label="Audio engine mode">
              <button
                type="button"
                className={`sp-mode-btn${mode === "browser" ? " sp-mode-btn--active" : ""}`}
                aria-pressed={mode === "browser"}
                onClick={() => setMode("browser")}
              >
                WebAudio
              </button>
              <button
                type="button"
                className={`sp-mode-btn${mode === "server" ? " sp-mode-btn--active" : ""}`}
                aria-pressed={mode === "server"}
                onClick={() => setMode("server")}
              >
                Local Server
              </button>
            </div>
          ) : (
            <span className="sp-engine-badge">WebAudio · 50 Synth Sounds</span>
          )}

          {mode === "server" && (
            <DeviceSelect
              devices={devices}
              currentDeviceId={state.deviceId}
              onChange={setDevice}
            />
          )}
        </div>
      </header>

      <ErrorBanner
        error={state.error}
        onDismissFocus={() => mainRef.current?.focus()}
      />

      <main id="sp-main" ref={mainRef} className="sp-main" tabIndex={-1}>
        <div className="sp-studio">
          <SpectrumHorizon
            isPlaying={isPlaying}
            layerCount={layerCount}
            breathMode={breathMode}
            onBreathModeChange={setBreathMode}
            getFrequencyData={getFrequencyData}
            statusLabel={statusLabel}
            statusTone={statusTone}
          />

          {/* Curated Focus & Regulation Scenes */}
          <section className="sp-section" aria-label="Curated Focus and Regulation Scenes">
            <div className="sp-section-header">
              <h2 className="sp-section-title">Curated Focus &amp; Regulation Scenes</h2>
              <span className="sp-section-meta">One-click mixes</span>
            </div>
            <div className="sp-scenes-grid">
              {CURATED_SCENES.map((scene) => {
                const active = activeSceneId === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    className={`sp-scene-card${active ? " sp-scene-card--active" : ""}`}
                    aria-pressed={active}
                    onClick={() => void loadScene(scene.id)}
                  >
                    <div className="sp-scene-top">
                      <span className="sp-scene-name">{scene.name}</span>
                      <span className="sp-scene-count">{scene.layers.length} layers</span>
                    </div>
                    <span className="sp-scene-sub">{scene.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Master Console */}
          <section className="sp-console" aria-label="Master Controls">
            <div className="sp-console-left">
              {mode === "browser" && (
                <button
                  type="button"
                  className="sp-btn-primary"
                  onClick={() => void togglePause()}
                >
                  {isPlaying ? "Pause" : "Play"}
                </button>
              )}
              <button
                type="button"
                className={`sp-btn-secondary${masterMuted ? " sp-btn-secondary--muted" : ""}`}
                aria-pressed={masterMuted}
                onClick={toggleMasterMute}
              >
                Mute
              </button>
              <button
                type="button"
                className="sp-btn-secondary"
                onClick={() => void stopAll()}
                disabled={stopping || layerCount === 0}
              >
                {stopping ? "Stopping…" : "Stop All"}
              </button>

              <label className="sp-master-slider">
                <span className="sp-slider-head">
                  <span>Master</span>
                  <span className="sp-mono">{Math.round((state.masterVolume ?? 0.8) * 100)}%</span>
                </span>
                <input
                  type="range"
                  className="layer-fader"
                  min={0}
                  max={100}
                  value={Math.round((state.masterVolume ?? 0.8) * 100)}
                  onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                  aria-label="Master volume"
                  aria-valuetext={formatPercentValueText(
                    Math.round((state.masterVolume ?? 0.8) * 100),
                    { muted: masterMuted },
                  )}
                />
              </label>

              {mode === "browser" && (
                <label className="sp-master-slider">
                  <span className="sp-slider-head">
                    <span>Warmth</span>
                    <span className="sp-mono">{Math.round(browserSnap.masterWarmth * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    className="layer-fader layer-fader--tone"
                    min={0}
                    max={100}
                    value={Math.round(browserSnap.masterWarmth * 100)}
                    onChange={(e) => setMasterWarmth(Number(e.target.value) / 100)}
                    aria-label="Master warmth filter"
                    aria-valuetext={formatPercentValueText(
                      Math.round(browserSnap.masterWarmth * 100),
                      { suffix: "warmth" },
                    )}
                  />
                </label>
              )}
            </div>

            <div className="sp-console-right">
              <div className="sp-timer-group" role="group" aria-label="Sleep timer">
                <span className="sp-timer-label">Sleep</span>
                {timerDisplay !== null ? (
                  <>
                    <span className="sp-timer-countdown" role="status" aria-live="off">
                      {formatCountdown(timerDisplay)}
                    </span>
                    <button
                      ref={timerCancelRef}
                      type="button"
                      className="sp-chip-btn"
                      onClick={handleCancelTimer}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  TIMER_OPTIONS.map((opt, idx) => (
                    <button
                      key={opt.seconds}
                      ref={idx === 0 ? firstTimerBtnRef : undefined}
                      type="button"
                      className="sp-chip-btn"
                      aria-pressed={false}
                      onClick={() => handleSetTimer(opt.seconds)}
                    >
                      {opt.label}
                    </button>
                  ))
                )}
              </div>

              <div className="sp-save-group">
                <input
                  ref={mixNameInputRef}
                  type="text"
                  className="sp-save-input"
                  placeholder="Mix name…"
                  value={mixName}
                  maxLength={36}
                  onChange={(e) => setMixName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleSavePreset();
                  }}
                  aria-label="Name for saved mix"
                />
                <button
                  type="button"
                  className="sp-chip-btn"
                  disabled={layerCount === 0}
                  onClick={() => void handleSavePreset()}
                >
                  Save Mix
                </button>
                <button
                  type="button"
                  className="sp-chip-btn sp-chip-btn--teal"
                  disabled={layerCount === 0}
                  onClick={() => void handleShare()}
                >
                  {shareCopied ? "Copied Link" : "Share"}
                </button>
              </div>
            </div>
          </section>

          {/* Saved Custom Mixes */}
          {presets.length > 0 && (
            <section className="sp-presets" aria-label="Saved Mixes">
              <span className="sp-presets-heading">Saved Mixes:</span>
              <div className="sp-presets-list">
                {presets.map((p) => (
                  <span key={p.id} className="preset-chip">
                    <button
                      type="button"
                      className="preset-chip-name"
                      onClick={() => void loadPreset(p.id)}
                      title={`Load "${p.name}" (${p.layers.length} layers)`}
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      className="preset-chip-delete"
                      data-preset-delete={p.id}
                      onClick={() => handleDeletePreset(p.id)}
                      aria-label={`Delete saved mix ${p.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Active Layer Rack */}
          <section className="sp-section" aria-label="Active Layer Rack">
            <div className="sp-section-header">
              <h2 className="sp-section-title">Active Layer Rack</h2>
              <span className="sp-section-meta sp-mono" role="status" aria-live="polite">
                {layerCount} / {MAX_LAYERS} active
              </span>
            </div>

            {layerCount === 0 ? (
              <div className="sp-empty-rack">
                <p>Choose a curated scene above or pick any sound below to begin your mix.</p>
              </div>
            ) : (
              <div className="layers">
                {state.layers.map((layer) => (
                  <LayerStrip
                    key={layer.playbackId}
                    sound={soundMap.get(layer.soundId)}
                    playbackId={layer.playbackId}
                    volume={layer.volume}
                    pan={layer.pan ?? 0}
                    tone={layer.tone ?? 0.5}
                    muted={isMuted(layer.playbackId)}
                    solo={Boolean(layer.solo)}
                    showSpatialControls={mode === "browser"}
                    onVolumeChange={setLayerVolume}
                    onPanChange={setLayerPan}
                    onPanReset={(soundName) => announce(`Centered pan for ${soundName}`)}
                    onToneChange={setLayerTone}
                    onMute={toggleMute}
                    onSolo={toggleSolo}
                    onRemove={handleRemoveLayer}
                  />
                ))}
              </div>
            )}

            <div className="sp-shortcuts-bar">
              <p className="sp-shortcuts-hint">
                {shortcutMode === "off" ? (
                  <>Keyboard shortcuts disabled · Use console buttons or re-enable · Double-click or press 0 / Enter on Pan to center</>
                ) : shortcutMode === "modifier" ? (
                  <>
                    Shortcuts: <kbd>Alt+Shift+Space</kbd> play / pause · <kbd>Alt+Shift+M</kbd> mute · <kbd>Esc</kbd> stop all · Double-click or press <kbd>0</kbd> / <kbd>Enter</kbd> on Pan to center
                  </>
                ) : (
                  <>
                    Shortcuts: <kbd>Space</kbd> play / pause · <kbd>M</kbd> mute · <kbd>Esc</kbd> stop all · Double-click or press <kbd>0</kbd> / <kbd>Enter</kbd> on Pan to center
                  </>
                )}
              </p>
              <div className="sp-shortcuts-controls" role="group" aria-label="Keyboard shortcuts mode">
                <span className="sp-timer-label">Shortcuts</span>
                {(
                  [
                    { id: "off", label: "Off" },
                    { id: "modifier", label: "Alt+Shift" },
                    { id: "single", label: "Single key" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`sp-chip-btn${shortcutMode === opt.id ? " sp-chip-btn--active" : ""}`}
                    aria-pressed={shortcutMode === opt.id}
                    onClick={() => handleShortcutModeChange(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 10-Category 50-Sound Browser */}
          <SoundPicker
            catalog={catalog}
            activeSoundIds={activeSoundIds}
            maxReached={layerCount >= MAX_LAYERS}
            onToggle={handleToggleSound}
          />
        </div>
      </main>

      {/* Dedicated polite live region for action announcements */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </div>
    </div>
  );
}
