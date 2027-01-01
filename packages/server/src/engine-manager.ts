import { existsSync } from "node:fs";
import type { RegulatorState } from "./state.js";

const log = (msg: string) => process.stderr.write(`[stillpoint] ${msg}\n`);

function resolveRuntimePath(): string | null {
  const envPath = process.env.SONIC_RUNTIME_PATH;
  if (envPath) {
    if (existsSync(envPath)) return envPath;
    log(`SONIC_RUNTIME_PATH set but not found: ${envPath}`);
    return null;
  }
  log("SONIC_RUNTIME_PATH is not set. Set it to the SonicRuntime executable path to enable audio.");
  return null;
}

export interface Source {
  kind: "asset";
  asset_ref: string;
}

/** The mixer surface used by the HTTP server. */
export interface MixerEngine {
  play(source: Source, options: {
    loop: boolean;
    initial_volume: number;
    output_device_id?: string;
  }): Promise<string>;
  stop(id: string): Promise<void>;
  set_volume(id: string, volume: number): Promise<void>;
  get_devices(): Promise<unknown[]>;
  handlePlaybackEnded(id: string, reason: string): void;
  dispose(): void;
}

interface Sidecar {
  start(): Promise<void>;
  dispose(): void;
  runtimeVersion?: { name: string; version: string; protocol: string };
  resolveAndRemoveHandle(handle: number): string | undefined;
}

interface RuntimeModule {
  SonicEngine: new (backend: Sidecar) => MixerEngine;
  SidecarBackend: new (options: {
    executablePath: string;
    onStderr(line: string): void;
    onExit(code: number | null, signal: string | null): void;
    onRestart(attempt: number): void;
    onSuspect(count: number): void;
    onEvent(event: { event: string; data: { handle: number; reason: string } }): void;
  }) => Sidecar;
}

function unavailable(state: RegulatorState, code: string, message: string): EngineManager {
  state.setError(code, message);
  log(message);
  const reject = async (): Promise<never> => { throw new Error(message); };
  return {
    sidecar: null,
    engine: {
      play: reject, stop: reject, set_volume: reject,
      get_devices: async () => [],
      handlePlaybackEnded() {}, dispose() {},
    },
    dispose() {},
  };
}

export interface EngineManager {
  engine: MixerEngine;
  sidecar: Sidecar | null;
  dispose(): void;
}

export async function createEngineManager(
  stateManager: RegulatorState,
): Promise<EngineManager> {
  const runtimePath = resolveRuntimePath();

  if (!runtimePath) {
    return unavailable(stateManager, "runtime_missing", "Audio engine not found. Set SONIC_RUNTIME_PATH.");
  }

  const peer = "@sonic-core/engine";
  let sidecar: Sidecar | null = null;
  let engine: MixerEngine | undefined;
  let disposed = false;
  try {
    const runtime: RuntimeModule = await import(peer);
    const { SidecarBackend, SonicEngine } = runtime;
    if (typeof SidecarBackend !== "function" || typeof SonicEngine !== "function") {
      throw new Error("Invalid audio runtime module");
    }
    sidecar = new SidecarBackend({
      executablePath: runtimePath,
      onStderr: (line: string) => process.stderr.write(`[runtime] ${line}\n`),
      onExit: (code: number | null, signal: string | null) => {
        if (disposed) return;
        log(`runtime exited: code=${code} signal=${signal}`);
        stateManager.setError(
          "runtime_exited",
          "Audio engine stopped unexpectedly.",
        );
      },
      onRestart: (attempt: number) => {
        log(`runtime auto-restart #${attempt}`);
        stateManager.clearError();
        stateManager.clearAllLayers();
        log(`cleared all layers after restart #${attempt} — stale playback handles purged`);
      },
      onSuspect: (count: number) =>
        log(`runtime suspect: ${count} consecutive timeouts`),
      onEvent: (evt) => {
        if (evt.event === "playback_ended") {
          const playbackId = sidecar?.resolveAndRemoveHandle(evt.data.handle);
          if (playbackId) {
            engine?.handlePlaybackEnded(playbackId, evt.data.reason);
            stateManager.removeLayer(playbackId);
          }
        }
      },
    });

    await sidecar.start();
    engine = new SonicEngine(sidecar);
    const ver = sidecar.runtimeVersion;
    log(ver ? "runtime connected: " + ver.name + " v" + ver.version : "runtime connected");
  } catch (error) {
    disposed = true;
    sidecar?.dispose();
    log("Audio runtime startup failed: " + String(error));
    return unavailable(stateManager, "runtime_connect_failed",
      "Audio unavailable. Check the optional @sonic-core/engine peer and SONIC_RUNTIME_PATH.");
  }

  return {
    engine, sidecar,
    dispose() {
      if (disposed) return;
      disposed = true;
      engine?.dispose();
      sidecar?.dispose();
    },
  };
}
