import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  formatLiveAnnouncement,
  formatPanValueText,
  formatPercentValueText,
  isPanCenterResetKey,
} from "../src/lib/slider-a11y.ts";
import {
  createServerAudioAdapter,
  type ServerApiLike,
} from "../src/lib/regulator-adapters.ts";
import { buildStaticCatalog } from "../src/lib/stillpoint-audio-core.mjs";
import type { MixerState, Preset } from "../src/lib/api.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "../../..");

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Stillpoint accessible audio controls, focus restoration, and contrast (GG42)", () => {
  it("formats readable aria-valuetext for volume, warmth, and stereo pan sliders ([fe6a83ab])", () => {
    assert.equal(formatPercentValueText(80), "80%");
    assert.equal(formatPercentValueText(80, { muted: true }), "80%, muted");
    assert.equal(formatPercentValueText(55, { suffix: "warmth" }), "55% warmth");
    assert.equal(formatPercentValueText(150), "100%");
    assert.equal(formatPercentValueText(-10), "0%");

    assert.equal(formatPanValueText(0), "Center");
    assert.equal(formatPanValueText(0.03), "Center");
    assert.equal(formatPanValueText(-0.03), "Center");
    assert.equal(formatPanValueText(-0.45), "45% left");
    assert.equal(formatPanValueText(0.72), "72% right");
  });

  it("supports keyboard pan center-reset via 0, Enter, Backspace, and Delete without modifiers ([fe6a83ab])", () => {
    for (const key of ["0", "Enter", "Backspace", "Delete"]) {
      assert.equal(isPanCenterResetKey({ key }), true);
      assert.equal(isPanCenterResetKey({ key, ctrlKey: true }), false);
      assert.equal(isPanCenterResetKey({ key, altKey: true }), false);
      assert.equal(isPanCenterResetKey({ key, metaKey: true }), false);
    }
    for (const key of ["ArrowLeft", "ArrowRight", "Home", "End", "a", " "]) {
      assert.equal(isPanCenterResetKey({ key }), false);
    }
  });

  it("mutates consecutive identical live announcements so screen readers speak repeated actions ([27cc7c5f])", () => {
    const first = formatLiveAnnouncement("Deleted saved mix", 1);
    const second = formatLiveAnnouncement("Deleted saved mix", 2);
    const third = formatLiveAnnouncement("Deleted saved mix", 3);
    assert.notEqual(first, second);
    assert.notEqual(second, third);
    assert.equal(first.replace(/\u200B/g, ""), "Deleted saved mix");
    assert.equal(formatLiveAnnouncement("   ", 1), "");
  });

  it("announces desktop server actions and supports master mute toggle & unmute restore ([27cc7c5f], [fe6a83ab])", async () => {
    const staticCatalog = buildStaticCatalog();
    const firstSound = staticCatalog.sounds[0];
    let state: MixerState = {
      layers: [],
      deviceId: null,
      masterVolume: 0.75,
      timer: null,
      error: null,
    };
    let presets: Preset[] = [];
    const announcements: string[] = [];
    const muteHistory: boolean[] = [];

    const fakeApi: ServerApiLike = {
      async addLayer(soundId) {
        state = {
          ...state,
          layers: [...state.layers, { soundId, playbackId: `pb-${soundId}`, volume: 0.52 }],
        };
        return { playbackId: `pb-${soundId}` };
      },
      async removeLayer(playbackId) {
        state = { ...state, layers: state.layers.filter((l) => l.playbackId !== playbackId) };
        return { ok: true };
      },
      async setLayerVolume() { return { ok: true }; },
      async stopAll() { state = { ...state, layers: [] }; return { ok: true }; },
      async setDevice() { return { ok: true }; },
      async setMasterVolume() { return { ok: true }; },
      async savePreset(name) { return { id: "p1", name, layers: [] }; },
      async loadPreset() { return { ok: true }; },
      async deletePreset() { return { ok: true }; },
      async setTimer(sec) { return { endTime: Date.now() + sec * 1000 }; },
      async cancelTimer() { return { ok: true }; },
    };

    const adapter = createServerAudioAdapter({
      api: fakeApi,
      getServerState: () => state,
      setServerState: (updater) => { state = updater(state); },
      setServerPresets: (updater) => { presets = updater(presets); },
      setActiveSceneId: () => {},
      setStopping: () => {},
      announce: (msg) => announcements.push(msg),
      getCatalog: () => staticCatalog,
      getServerPresets: () => presets,
      onMasterMutedChange: (m) => muteHistory.push(m),
      debounceMs: 5,
    });

    await adapter.addLayer(firstSound.id);
    assert.equal(announcements.at(-1), `Added ${firstSound.name}`);

    adapter.toggleMute(`pb-${firstSound.id}`, 0.52);
    assert.equal(announcements.at(-1), `Muted ${firstSound.name}`);
    adapter.toggleMute(`pb-${firstSound.id}`, 0);
    assert.equal(announcements.at(-1), `Unmuted ${firstSound.name}`);

    adapter.toggleMasterMute();
    assert.equal(adapter.isMasterMuted(), true);
    assert.equal(state.masterVolume, 0);
    assert.equal(announcements.at(-1), "Master output muted");

    // Dragging master volume above 0 automatically clears server master mute
    adapter.setMasterVolume(0.6);
    assert.equal(adapter.isMasterMuted(), false);

    adapter.toggleMasterMute();
    assert.equal(adapter.isMasterMuted(), true);
    adapter.toggleMasterMute();
    assert.equal(state.masterVolume, 0.6);
    assert.deepEqual(muteHistory, [true, false, true, false]);

    await adapter.savePreset("Desk");
    await adapter.loadPreset("p1");
    assert.equal(announcements.at(-1), 'Loaded mix "Desk"');
    await adapter.deletePreset("p1");
    assert.equal(announcements.at(-1), 'Deleted saved mix "Desk"');

    await adapter.setTimer(1800);
    assert.equal(announcements.at(-1), "Sleep timer set for 30 minutes");
    await adapter.cancelTimer();
    assert.equal(announcements.at(-1), "Sleep timer cancelled");

    await adapter.setDevice("dev-1");
    assert.equal(announcements.at(-1), "Switched audio output device");

    await adapter.removeLayer(`pb-${firstSound.id}`);
    assert.equal(announcements.at(-1), `Removed ${firstSound.name}`);

    await adapter.stopAll();
    assert.equal(announcements.at(-1), "Stopped all layers and cleared timer.");

    adapter.dispose();
  });

  it("enforces WCAG 2.2 AA accent text (>=4.5:1) and interactive border (>=3.0:1) contrast tokens ([2af65503])", () => {
    const appCss = readFileSync(resolve(REPO_ROOT, "packages/ui/src/app.css"), "utf-8");
    const astro = readFileSync(resolve(REPO_ROOT, "site/src/components/StillpointStudio.astro"), "utf-8");

    const accentMatch = appCss.match(/--sp-accent:\s*(#[0-9a-fA-F]{6})/);
    const borderMatch = appCss.match(/--sp-border-interactive:\s*(#[0-9a-fA-F]{6})/);
    assert.ok(accentMatch, "missing --sp-accent token");
    assert.ok(borderMatch, "missing --sp-border-interactive token");

    const accentHex = accentMatch[1];
    const borderHex = borderMatch[1];

    // White text on primary accent button & active tab must meet >= 4.5:1
    assert.ok(
      contrastRatio("#ffffff", accentHex) >= 4.5,
      `white on ${accentHex} measured ${contrastRatio("#ffffff", accentHex).toFixed(2)}:1`,
    );

    // Interactive border must meet >= 3.0:1 against every dark Stillpoint surface
    for (const surface of ["#09090b", "#13141b", "#1b1d27", "#222534"]) {
      const ratio = contrastRatio(borderHex, surface);
      assert.ok(
        ratio >= 3.0,
        `${borderHex} on ${surface} measured ${ratio.toFixed(2)}:1 (< 3.0:1)`,
      );
    }

    // Active tab counts render at full opacity white in both desktop UI and site studio
    assert.ok(appCss.includes(".sp-tab--active .sp-tab-count"));
    assert.ok(astro.includes(".sp-cat-tab.is-active .sp-cat-count"));
    assert.ok(astro.includes("background: #6d28d9;"));
    assert.ok(!astro.includes("border: 1px solid #52525b"));
  });

  it("verifies stable Pause Visuals label, master mute in studio, focus restoration, and Tauri tray label ([27cc7c5f], [fe6a83ab])", () => {
    const horizon = readFileSync(resolve(REPO_ROOT, "packages/ui/src/components/SpectrumHorizon.tsx"), "utf-8");
    const appTsx = readFileSync(resolve(REPO_ROOT, "packages/ui/src/App.tsx"), "utf-8");
    const soundPicker = readFileSync(resolve(REPO_ROOT, "packages/ui/src/components/SoundPicker.tsx"), "utf-8");
    const errorBanner = readFileSync(resolve(REPO_ROOT, "packages/ui/src/components/ErrorBanner.tsx"), "utf-8");
    const astro = readFileSync(resolve(REPO_ROOT, "site/src/components/StillpointStudio.astro"), "utf-8");
    const tauriMain = readFileSync(resolve(REPO_ROOT, "apps/desktop/src-tauri/src/main.rs"), "utf-8");

    // Pause Visuals keeps stable accessible name matching visible label (WCAG 2.5.3)
    assert.ok(!horizon.includes("Resume spectrum visuals"));
    assert.ok(!horizon.includes("Pause spectrum visuals"));
    assert.ok(!astro.includes("Resume spectrum visuals"));
    assert.ok(!astro.includes("Pause spectrum visuals"));

    // Web studio includes Master Mute control & keyboard pan reset
    assert.ok(astro.includes('id="sp-mute-btn"'));
    assert.ok(astro.includes("isPanCenterResetKey"));
    assert.ok(astro.includes("aria-valuetext"));

    // Focus restoration wired across desktop UI components
    assert.ok(appTsx.includes("pendingFocusRef"));
    assert.ok(appTsx.includes("timerCancelRef"));
    assert.ok(appTsx.includes("data-preset-delete"));
    assert.ok(soundPicker.includes("searchInputRef.current?.focus()"));
    assert.ok(errorBanner.includes("onDismissFocus"));

    // Native Tauri shell sets explicit tray id + tooltip and emits hide-to-tray feedback
    assert.ok(tauriMain.includes('TrayIconBuilder::with_id(TRAY_ID)'));
    assert.ok(tauriMain.includes('.tooltip(TRAY_TOOLTIP_DEFAULT)'));
    assert.ok(tauriMain.includes('stillpoint:hidden-to-tray'));
  });
});
