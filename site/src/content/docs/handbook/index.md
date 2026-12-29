---
title: Handbook
description: Complete guide to using and developing Stillpoint.
sidebar:
  order: 0
---

Welcome to the Stillpoint handbook. This is the complete guide to using the ambient soundscape studio and understanding how it works under the hood.

**Want to listen right now?** Open the live [Interactive Soundscape Studio](/stillpoint/#studio) in your browser — all 50 sounds synthesize locally via WebAudio with zero downloads.

**New here?** Start with the [Beginner's Guide](/stillpoint/handbook/beginners/) for a step-by-step introduction.

## What's inside

- **[Interactive Soundscape Studio](/stillpoint/#studio)** — Mix all 50 sounds live in your browser
- **[Beginner's Guide](/stillpoint/handbook/beginners/)** — New to Stillpoint? Start here
- **[Getting Started](/stillpoint/handbook/getting-started/)** — Run the standalone WebAudio UI or optional native desktop server
- **[Usage](/stillpoint/handbook/usage/)** — Curated scenes, spatial pan & warmth, breathing pacer, sleep fade-out, saved mixes, share links, and custom WAVs
- **[Architecture](/stillpoint/handbook/architecture/)** — Dual-mode WebAudio + three-process SonicRuntime model, SSE, and server design
- **[API Reference](/stillpoint/handbook/reference/)** — REST endpoints, environment variables, and sound catalog

## What Stillpoint is

Stillpoint is a local-first ambient soundscape mixer for focus and nervous system regulation. It lets you layer up to 8 ambient sounds — rain, fire, ocean, brown noise, singing bowls, drones, and more — with independent volume, stereo pan, and warmth controls per layer.

Key features:

- **50 procedural sounds** across 10 categories that play immediately via built-in WebAudio synthesis — plus optional custom WAV files on desktop
- **6 curated focus & regulation scenes** — one-click mixes (`Deep Focus`, `Cozy Hearth`, `Pacific Twilight`, `Zen Sanctuary`, `Midnight Drift`, `Calm Downshift`)
- **Spatial & tonal controls** — per-layer volume, stereo L/C/R pan (double-click to center), warmth low-pass tilt, Solo (`S`), and Mute (`M`)
- **Breathing regulation pacer** — optional `5.5s Coherent`, `4-4-4-4 Box`, and `4-7-8 Downshift` cadence guides with `prefers-reduced-motion` support
- **Master volume & warmth** — global gain and tonal tilt backed by a safety limiter
- **Sleep timer with fade-out** — auto-stop after 15m, 30m, 1h, or 2h with a smooth 15-second exponential fade
- **Saved mixes & shareable URLs** — persist named mixes locally or copy a `#mix=...` link
- **Optional native audio & device routing** — connect [sonic-core](https://github.com/mcp-tool-shop-org/sonic-core) and [sonic-runtime](https://github.com/mcp-tool-shop-org/sonic-runtime) for OpenAL Soft output routing, custom WAV folders, REST/SSE control, and Tauri v2 system tray

## What Stillpoint is not

- Not a music player or streaming service
- Not a therapy tool (no sessions, profiles, or treatment protocols)
- Not a DAW or audio editor
- No cloud services — everything runs locally
