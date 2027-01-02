const API_BASE = import.meta.env?.VITE_API_BASE || "/api";

export interface Layer {
  soundId: string;
  playbackId: string;
  volume: number;
  pan?: number;
  tone?: number;
  muted?: boolean;
  solo?: boolean;
}

export interface TimerState {
  endTime: number;
}

export interface Preset {
  id: string;
  name: string;
  layers: { soundId: string; volume: number; pan?: number; tone?: number }[];
}

export interface MixerState {
  layers: Layer[];
  deviceId: string | null;
  masterVolume: number;
  timer: TimerState | null;
  error: { code: string; message: string } | null;
}

export interface AmbientSound {
  id: string;
  name: string;
  category: string;
  tagline?: string;
}

export interface SoundCatalog {
  categories: string[];
  sounds: AmbientSound[];
  grouped: Record<string, AmbientSound[]>;
}

export interface DeviceInfo {
  device_id: string;
  name: string;
  is_default: boolean;
}

async function readErrorMessage(res: Response): Promise<string> {
  const err: unknown = await res.json().catch(() => ({ error: res.statusText }));
  const msg =
    err && typeof err === "object"
      ? (err as { error?: unknown }).error
      : undefined;
  if (typeof msg === "string" && msg.trim().length > 0) {
    return msg.trim();
  }
  return res.statusText || `HTTP ${res.status}`;
}

async function request(method: string, path: string, body?: object): Promise<unknown> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json();
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json() as Promise<T>;
}

export const api = {
  getSounds: async () => {
    const data = await get<SoundCatalog>("/sounds");
    if (!data || !Array.isArray(data.sounds)) throw new Error("Unexpected catalog shape");
    return data;
  },
  getDevices: async () => {
    const data = await get<DeviceInfo[]>("/devices");
    if (!Array.isArray(data)) throw new Error("Unexpected devices shape");
    return data;
  },
  getState: () => get<MixerState>("/state"),
  addLayer: (soundId: string, volume?: number, fadeMs = 450) =>
    request("POST", "/layers/add", { soundId, volume, fadeMs }) as Promise<{ playbackId: string }>,
  removeLayer: (playbackId: string, fadeMs = 260) =>
    request("POST", "/layers/remove", { playbackId, fadeMs }),
  setLayerVolume: (playbackId: string, level: number) =>
    request("POST", "/layers/volume", { playbackId, level }),
  stopAll: () => request("POST", "/stop-all"),
  setDevice: (deviceId: string | null) => request("POST", "/device", { deviceId }),
  setMasterVolume: (level: number) => request("POST", "/volume/master", { level }),
  getPresets: () => get<Preset[]>("/presets"),
  savePreset: (name: string) => request("POST", "/presets", { name }) as Promise<Preset>,
  loadPreset: (id: string) => request("POST", `/presets/${encodeURIComponent(id)}/load`),
  deletePreset: (id: string) => request("DELETE", `/presets/${encodeURIComponent(id)}`),
  setTimer: (seconds: number) =>
    request("POST", "/timer", { minutes: Math.max(1, Math.min(480, Math.round(seconds / 60))) }) as Promise<{ endTime: number }>,
  cancelTimer: () => request("DELETE", "/timer"),
};

export type RegulatorApi = typeof api;
