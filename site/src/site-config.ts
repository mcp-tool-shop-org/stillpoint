import type { SiteConfig } from '@mcptoolshop/site-theme';

export const config: SiteConfig = {
  title: 'Stillpoint',
  description:
    'Ambient soundscape mixer for focus and nervous system regulation — 50 layered procedural sounds across 10 categories, stereo pan & warmth, breathing pacer, and optional SonicRuntime desktop audio.',
  logoBadge: 'SP',
  brandName: 'Stillpoint',
  repoUrl: 'https://github.com/mcp-tool-shop-org/stillpoint',
  handbookUrl: 'handbook/',
  handbookLabel: 'Handbook',
  footerText:
    'MIT Licensed — <a href="privacy/" style="color:var(--color-muted);text-decoration:underline">Privacy Policy</a> · built by <a href="https://mcp-tool-shop.github.io/" style="color:var(--color-muted);text-decoration:underline">MCP Tool Shop</a>',

  hero: {
    badge: 'Ambient Soundscape Studio',
    headline: 'Ambient sound',
    headlineAccent: 'for focus.',
    description:
      'Layer 50 procedural ambient sounds across 10 categories right in your browser or on desktop. Per-layer volume, stereo pan, warmth filtering, breathing regulation pacer, sleep fade-out, and optional OpenAL Soft routing.',
    primaryCta: { href: '#studio', label: 'Launch Soundscape Studio' },
    secondaryCta: { href: 'handbook/', label: 'Read the Handbook' },
    previews: [
      { label: 'Instant Web UI', code: 'git clone https://github.com/mcp-tool-shop-org/stillpoint\ncd stillpoint && npm install\nnpm run dev --workspace=@stillpoint/ui' },
      { label: 'Local Server (Optional)', code: 'SONIC_RUNTIME_PATH=./SonicRuntime.exe \\\n  npx tsx packages/server/src/bin.ts' },
      { label: 'REST + SSE', code: 'curl -X POST http://localhost:3456/api/layers/add \\\n  -H "Content-Type: application/json" \\\n  -d \'{"soundId":"rain-on-roof","volume":0.56}\'' },
    ],
  },

  sections: [
    {
      kind: 'features',
      id: 'features',
      title: 'Features',
      subtitle: 'Built for deep focus, sensory comfort, and nervous system regulation — with zero cloud dependencies.',
      features: [
        {
          title: '50 Procedural Sounds',
          desc: 'All 10 categories — rain, water, ocean, wind, fire, night, noise, drone, tone, and mechanical — synthesize live in pure WebAudio with zero MP3 loops or downloads.',
        },
        {
          title: 'Spatial & Tonal Mixing',
          desc: 'Stack up to 8 layers with independent volume, stereo L/C/R pan (double-click to center), warmth low-pass tilt, Solo, Mute, and a master safety limiter.',
        },
        {
          title: 'Breathing Regulation Pacer',
          desc: 'Switch between 5.5s Coherent, 4-4-4-4 Box, and 4-7-8 Downshift cadence guides directly over the calm stereo spectrum horizon, with reduced-motion support.',
        },
        {
          title: 'Sleep Timer & Gentle Fade',
          desc: 'Choose 15m, 30m, 1h, or 2h countdown timers that smoothly ramp output volume down over the final 15 seconds before stopping cleanly.',
        },
        {
          title: 'Saved Mixes & Share Links',
          desc: 'Save named mixes locally in your browser or server store, or copy a compact URL hash encoding every layer, volume, pan, warmth, and breathing mode.',
        },
        {
          title: 'Optional Native Desktop Audio',
          desc: 'Pair the React studio with @stillpoint/server, sonic-runtime (OpenAL Soft), custom WAV folders, per-device output routing, and the Tauri v2 system tray.',
        },
      ],
    },
    {
      kind: 'code-cards',
      id: 'quickstart',
      title: 'Quick Start',
      cards: [
        {
          title: 'Browser Studio (Zero Setup)',
          code: '# Node 20+ only — plays all 50 sounds\n# via built-in WebAudio synthesis\ngit clone https://github.com/mcp-tool-shop-org/stillpoint\ncd stillpoint\nnpm install\nnpm run dev --workspace=@stillpoint/ui\n# → http://localhost:5177',
        },
        {
          title: 'Full Native Audio (Optional)',
          code: '# Add OpenAL Soft device routing & custom WAVs:\nSONIC_RUNTIME_PATH=/path/to/SonicRuntime.exe \\\nAMBIENT_WAVS_PATH=./ambient-wavs \\\n  npx tsx packages/server/src/bin.ts\n\n# In a second terminal:\nnpm run dev --workspace=@stillpoint/ui',
        },
        {
          title: 'Dual-Mode Architecture',
          code: '# Standalone Browser Mode:\n# React UI / Landing Page ──▶ StillpointWebAudioEngine\n#\n# Native Server Mode (when SonicRuntime is connected):\n# Tauri / Browser ──REST+SSE──▶ Node server (3456)\n#                                   │ ndjson-stdio\n#                              sonic-runtime (OpenAL)',
        },
      ],
    },
  ],
};
