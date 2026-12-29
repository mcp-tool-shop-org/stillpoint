---
title: Beginner's Guide
description: New to Stillpoint? Start here for a step-by-step introduction.
sidebar:
  order: 99
---

## What is Stillpoint?

Stillpoint is a local-first ambient soundscape mixer that layers multiple sounds on top of each other for focus, relaxation, or background atmosphere. Think of it as a personal sound environment you control entirely on your own machine — no accounts, no cloud, no subscriptions.

You can try all 50 sounds right away in the [Interactive Soundscape Studio](/stillpoint/#studio) using built-in browser WebAudio synthesis, or run the standalone React UI locally with zero extra audio downloads. When you want hardware device routing or custom `.wav` files on desktop, you can optionally connect `sonic-runtime`.

## Who is it for?

- People who use ambient sound to concentrate while working or studying
- Anyone who finds background noise and gentle breathing pacers helpful for nervous system regulation
- Developers exploring the sonic-core audio platform
- Users who want a local-first, privacy-respecting sound mixer

Stillpoint is not a music player, not a therapy app, and not a DAW. It layers ambient soundscapes cleanly — nothing more.

## Prerequisites

- **Web Studio (Instant):** Any modern browser — zero install required.
- **Standalone Local UI:** **Node.js 20 or later** ([nodejs.org](https://nodejs.org/)) — plays all 50 procedural sounds via WebAudio right out of the box.
- **Optional Native Audio Backend:** If you want OpenAL Soft hardware output routing or custom WAV files, add the C# NativeAOT **sonic-runtime binary** ([sonic-runtime repo](https://github.com/mcp-tool-shop-org/sonic-runtime)) and set `AMBIENT_WAVS_PATH` to your WAV directory.

## Installation

```bash
git clone https://github.com/mcp-tool-shop-org/stillpoint
cd stillpoint
npm install
```

This installs all three workspace packages: the server (`@stillpoint/server`), the React UI (`@stillpoint/ui`), and the Tauri desktop shell (`@stillpoint/desktop`).

## First steps

Stillpoint requires two processes running in separate terminals.

**Terminal 1 — Start the server:**

```bash
SONIC_RUNTIME_PATH=/path/to/SonicRuntime.exe npx tsx packages/server/src/bin.ts
```

Replace `/path/to/SonicRuntime.exe` with the actual path to your sonic-runtime binary. On Windows, set the environment variable first or use:

```bash
set SONIC_RUNTIME_PATH=C:\path\to\SonicRuntime.exe
npx tsx packages/server/src/bin.ts
```

The server starts on port 3456. If the runtime connects successfully, you will see a log line confirming the connection.

**Terminal 2 — Start the UI:**

```bash
npm run dev --workspace=@stillpoint/ui
```

Open `http://localhost:5177` in your browser.

**Build your first mix:**

1. Select a category from the first dropdown (e.g., Rain)
2. Pick a sound from the second dropdown (e.g., Heavy Rain) — it starts playing immediately
3. Repeat to add more layers — all sounds play simultaneously
4. Drag any layer's volume slider to adjust its level
5. Click the x button on a layer to remove it, or press Stop All to clear everything

## How it works

Stillpoint uses a three-process architecture:

1. **React UI** (port 5177) — the mixer interface you see in the browser. It sends REST requests to add/remove sounds and receives real-time state updates via Server-Sent Events (SSE).
2. **Node.js server** (port 3456) — the control layer. It manages the sound catalog, mixer state (which layers are playing at what volume), and communicates with the audio engine through sonic-core.
3. **sonic-runtime** — the C# NativeAOT binary that does the actual audio playback via OpenAL Soft. It communicates with the server over stdin/stdout using the ndjson-stdio protocol.

The Vite dev server proxies `/api` requests to the Express server, so the UI only talks to one origin. When you add a sound, the server tells sonic-runtime to start looping a WAV file, then pushes the updated mixer state to all connected browsers via SSE.

## Common tasks

### Adding custom sounds

Drop any `.wav` file into your custom sounds directory. Stillpoint scans this directory on every catalog request — no restart needed. Files appear under a "Custom" category.

Set the directory with `STILLPOINT_CUSTOM_PATH`, or use the default location: a `custom/` folder next to your ambient WAVs directory.

Filenames are converted to display names automatically: `my-rain.wav` becomes **My Rain**, `office-hum.wav` becomes **Office Hum**.

### Running without audio (NullBackend)

If you do not have the sonic-runtime binary, Stillpoint falls back to a NullBackend. The UI loads normally and you can explore the mixer interface, but no audio plays. An error banner at the top of the page indicates the runtime is missing.

### Using the Tauri desktop window

For a native window (no browser tab), run the Tauri dev command from a third terminal:

```bash
cd apps/desktop
npm run tauri dev
```

This opens Stillpoint in a native Tauri v2 window pointing at `http://localhost:5177`. The server and UI dev server must already be running.

### Changing the server port

Set the `PORT` environment variable before starting the server:

```bash
PORT=4000 npx tsx packages/server/src/bin.ts
```

## Troubleshooting

**"Audio engine not found" error banner**
The server cannot locate the sonic-runtime binary. Set `SONIC_RUNTIME_PATH` to the full path of your `SonicRuntime.exe` file.

**No sound plays but no error shown**
Check that your `AMBIENT_WAVS_PATH` points to a directory containing the expected WAV files (e.g., `heavy-rain.wav`, `fireplace.wav`). Each sound ID maps to a file named `{id}.wav`.

**"Audio engine stopped unexpectedly" error**
The sonic-runtime process crashed. Stillpoint attempts automatic restart. If the error persists, check the runtime's stderr output for details.

**UI shows "Pick a category" but dropdowns are empty**
The server is not running or the UI cannot reach it. Verify the server is listening on port 3456 and that no firewall is blocking localhost connections.

**Custom sounds do not appear**
Ensure your WAV files are in the correct directory and have the `.wav` extension (case-insensitive). Verify the path with `STILLPOINT_CUSTOM_PATH` or check that the default `custom/` folder exists next to your ambient WAVs directory.

**Volume slider has no effect**
The UI updates optimistically (the slider moves immediately), but the actual volume change requires the sonic-runtime to be connected. If you are running with NullBackend, the slider moves in the UI but no audio plays. Check the error banner at the top of the page.

## Next steps

Once you are comfortable with the basics:

- **[Usage Guide](/stillpoint/handbook/usage/)** — full details on the mixer UI, sound catalog, and custom sounds
- **[Architecture](/stillpoint/handbook/architecture/)** — how the three-process model works under the hood
- **[API Reference](/stillpoint/handbook/reference/)** — REST endpoints for scripting or building integrations
