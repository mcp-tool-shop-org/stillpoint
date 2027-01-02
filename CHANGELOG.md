# Changelog

## [1.2.1] - 2027-01-02

### Security, Audio Engine & Accessibility
- **Loopback-only API, DNS-rebinding/CORS guards & voice bounds (`#55`, `#58`, `#61`, `#62`):** Bound the local mixer API strictly to loopback, guarded against DNS rebinding and cross-origin requests, decoupled regulator audio modes, bounded concurrent WebAudio voices and fade timers, and cleaned up fading layers.
- **Studio WCAG 2.2 AA & keyboard ergonomics (`#59`, `#60`, `#62`, `#63`):** Preserved keyboard focus across mixer updates, added configurable keyboard shortcuts, a master mute button, Pause Visuals toggle, accessible slider controls, modal focus restoration, tray labels, and WCAG AA contrast.
- **CI & standalone desktop build (`#56`, `#57`):** Exercised the unsigned Windows desktop build and complete server suite in CI without requiring a sibling audio checkout.

## [1.2.0] - 2026-12-29

### Added
- **50-Sound Procedural WebAudio Soundscape Studio (`#53`)** — Full in-browser procedural WebAudio studio spanning all 10 categories, Stereo Spectrum Horizon visualizer, 3 Breathing Regulation Pacers with `prefers-reduced-motion` safety, 6 curated scenes, per-layer Volume/Pan/Tone/Solo/Mute controls, 15s sleep fade-out, saved mixes, and shareable `#mix=` links powering both the GitHub Pages landing experience and `@stillpoint/ui`.
- **GitHub-exclusive Windows Tauri release pipeline** — Automated `.msi` + NSIS installer builds with `SHA256SUMS` and SLSA build provenance (`.sigstore.json`) attached to GitHub Releases.

### Fixed
- **Server API reliability (`#53`)** — Resolved 4 `@stillpoint/server` API defects surfaced during end-to-end studio verification.
- **Site & Handbook harmonization (`#53`)** — Upgraded `@mcptoolshop/site-theme` to `2.4.1` and harmonized all 7 Handbook and Privacy pages with cross-linked navigation and WCAG 2.2 AA contrast.

### Security
- **OpenSSF Scorecard & Best Practices (`#50`, `#51`, `#52`)** — Remediated OSV advisories, tightened workflow permissions, added fuzzing and Scorecard workflow, and added OpenSSF Best Practices Passing badge.

## [1.1.0] - 2026-03-29

### Added
- **POST /device** — REST endpoint to set audio output device programmatically
- **Master volume** — global volume control that scales all layers simultaneously
- **Sleep timer** — auto-stop playback after a configurable duration
- **Saved presets** — save and load named mixes (layer set + volumes)
- **Fade in/out** — smooth volume transitions when adding or removing layers
- **Per-layer mute** — toggle individual layers silent without removing them
- **System tray** — minimize to tray; app continues playing in the background
- **Catalog cache** — sound catalog is cached on first load; subsequent opens are instant
- **Device re-routing** — switch audio output device while playback is live without stopping layers
- **Keyboard shortcuts** — global hotkeys for play/pause, mute-all, and preset cycling
- **Playback indicators** — active layers are highlighted in the catalog browser while playing
- **Rate limit increase** — SSE event throughput raised; rapid layer changes no longer queue up
- **Custom sound metadata** — custom WAV files expose duration and file size via catalog API
- **Starter mixes** — bundled preset mixes ship with the app for instant first-use experience
- **Window title** — Tauri window title reflects current preset name when a preset is loaded
- **Ghost layer cleanup** — removing a sound that failed to start no longer leaves a ghost entry in the layer list
- **Cargo dependabot** — monthly Rust dependency updates for `apps/desktop/src-tauri`

### Changed
- **CI: site PR build gate** — `pages.yml` now runs the build job on pull requests targeting `site/**`; deploy step is skipped on PRs and only runs on push to main
- **CI: site paths added** — `ci.yml` paths filter now includes `site/**` so site changes trigger the main CI pipeline

## [1.0.1] - 2026-03-25

### Added
- Version alignment test suite (3 tests)

### Changed
- SHA-pin CI workflow actions (checkout, setup-node, upload-pages-artifact, deploy-pages) for supply chain security
- CHANGELOG reformatted to Keep a Changelog standard

## [1.0.0] - 2026-02-27

### Changed
- Promoted to v1.0.0 — production-stable release

## [0.1.0] - 2026-02-20

### Added
- Initial release: ambient sound mixer powered by sonic-core
- **Layered mixer** — add multiple sounds with independent volume control
- **50 ambient sounds** across 10 categories (rain, water, ocean, wind, fire, night, noise, drone, tone, mechanical)
- **Category browser** — dropdown-organized sound picker with "playing" indicators
- **Per-layer volume** — range sliders with debounced real-time adjustment
- **Device routing** — audio output device selection
- **SSE state sync** — real-time state updates from server to UI
- **Tauri desktop** — native window shell via Tauri v2
- Express server with REST API + SSE events
- sonic-core SidecarBackend integration (SonicEngine + auto-restart)
