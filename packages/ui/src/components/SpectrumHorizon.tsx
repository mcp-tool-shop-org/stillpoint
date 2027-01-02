import { useEffect, useRef, useState } from "react";
import {
  BREATHING_PATTERNS,
  computeBreathState,
} from "../lib/stillpoint-audio-core.mjs";
import {
  createSpectrumScheduler,
  readSpectrumPaused,
  shouldAnimateSpectrum,
  writeSpectrumPaused,
} from "../lib/spectrum-motion.js";

interface Props {
  isPlaying: boolean;
  layerCount: number;
  breathMode: string;
  onBreathModeChange: (mode: string) => void;
  getFrequencyData: (buf?: Uint8Array) => Uint8Array | null;
  statusLabel: string;
  statusTone: "live" | "ready" | "muted" | "solo";
}

export function SpectrumHorizon({
  isPlaying,
  layerCount,
  breathMode,
  onBreathModeChange,
  getFrequencyData,
  statusLabel,
  statusTone,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const breathStartRef = useRef<number>(performance.now());
  const lastPhaseRef = useRef<string>("off");
  const [breathVisual, setBreathVisual] = useState<{ label: string; remaining: string; scale: number; active: boolean }>({
    label: "",
    remaining: "",
    scale: 0.5,
    active: false,
  });
  const [breathAnnounce, setBreathAnnounce] = useState<string>("");
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [visualsPaused, setVisualsPaused] = useState<boolean>(() => readSpectrumPaused());

  const handleToggleVisuals = () => {
    setVisualsPaused((prev) => {
      const next = !prev;
      writeSpectrumPaused(next);
      return next;
    });
  };

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    breathStartRef.current = performance.now();
    lastPhaseRef.current = "off";
    if (breathMode === "off") {
      setBreathVisual({ label: "", remaining: "", scale: 0.5, active: false });
      setBreathAnnounce("");
    }
  }, [breathMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const freqBuf = new Uint8Array(128);
    const motionInput = { isPlaying, breathMode, reducedMotion, visualsPaused };
    const animateSpectrum = shouldAnimateSpectrum(motionInput);
    const staticVisuals = reducedMotion || visualsPaused;

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric backdrop gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, "rgba(139, 92, 246, 0.08)");
      bgGrad.addColorStop(0.65, "rgba(9, 9, 11, 0)");
      bgGrad.addColorStop(1, "rgba(94, 234, 212, 0.06)");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const baseY = h * 0.74;
      ctx.strokeStyle = "rgba(167, 139, 250, 0.18)";
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      ctx.lineTo(w, baseY);
      ctx.stroke();

      const liveFreq = animateSpectrum ? getFrequencyData(freqBuf) : null;
      const bars = 48;
      const step = w / bars;
      const t = animateSpectrum ? now * 0.0009 : 0.6;

      // Smooth ambient horizon ribbon
      ctx.beginPath();
      for (let i = 0; i <= bars; i++) {
        const x = i * step;
        let amp: number;
        if (liveFreq) {
          const bin = Math.min(liveFreq.length - 1, Math.floor((i / bars) * 44));
          amp = (liveFreq[bin] / 255) * (h * 0.44) + 3 * dpr;
        } else if (isPlaying) {
          amp = (0.35 + 0.25 * Math.sin(i * 0.22 + t)) * (h * 0.26);
        } else {
          amp = (Math.sin(i * 0.24 + t) * 0.5 + 0.5) * (h * 0.11) + 2 * dpr;
        }
        const y = baseY - amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isPlaying ? "#5eead4" : "rgba(167, 139, 250, 0.55)";
      ctx.lineWidth = 2 * dpr;
      ctx.stroke();

      // Luminous obsidian/violet & mist-teal vertical bars
      for (let j = 0; j < bars; j++) {
        const bx = j * step + step * 0.3;
        let bAmp: number;
        if (liveFreq) {
          const bin = Math.min(liveFreq.length - 1, Math.floor((j / bars) * 44));
          bAmp = (liveFreq[bin] / 255) * (h * 0.38);
        } else if (isPlaying) {
          bAmp = (0.28 + 0.22 * Math.cos(j * 0.28 + t)) * (h * 0.22);
        } else {
          bAmp = (Math.cos(j * 0.3 + t * 0.7) * 0.5 + 0.5) * (h * 0.08);
        }
        ctx.fillStyle = j % 3 === 0 ? "rgba(167, 139, 250, 0.55)" : "rgba(94, 234, 212, 0.34)";
        ctx.fillRect(bx, baseY - bAmp, Math.max(2 * dpr, step * 0.32), bAmp);
      }

      if (breathMode !== "off") {
        const elapsed = (now - breathStartRef.current) / 1000;
        const bs = computeBreathState(breathMode, elapsed);
        setBreathVisual({
          label: bs.label,
          remaining: `${bs.remainingSec.toFixed(1)}s`,
          scale: staticVisuals ? 0.5 : bs.scale,
          active: true,
        });
        if (bs.phase !== lastPhaseRef.current) {
          lastPhaseRef.current = bs.phase;
          setBreathAnnounce(bs.label);
        }
      }
    };

    const scheduler = createSpectrumScheduler({ onFrame: draw });
    scheduler.sync(motionInput);
    return () => scheduler.dispose();
  }, [isPlaying, breathMode, reducedMotion, visualsPaused, getFrequencyData]);

  return (
    <section className="sp-horizon" aria-label="Stereo Spectrum Horizon and Breathing Pacer">
      <div className="sp-horizon-bar">
        <div className="sp-horizon-title-row">
          <span className="sp-horizon-title">Stereo Spectrum Horizon</span>
          <span
            className={`sp-status-pill sp-status-pill--${statusTone}`}
            role="status"
            aria-live="polite"
          >
            <span className="sp-status-dot" aria-hidden="true" />
            <span>{statusLabel}</span>
          </span>
        </div>

        <div className="sp-pacer-group" role="group" aria-label="Breathing regulation pacer and motion controls">
          <button
            type="button"
            className={`sp-pacer-btn${visualsPaused ? " sp-pacer-btn--active" : ""}`}
            aria-pressed={visualsPaused}
            aria-label={visualsPaused ? "Resume spectrum visuals" : "Pause spectrum visuals"}
            onClick={handleToggleVisuals}
          >
            {visualsPaused ? "Resume Visuals" : "Pause Visuals"}
          </button>
          <span className="sp-pacer-heading">Breathing Pacer:</span>
          {BREATHING_PATTERNS.map((pat) => {
            const active = breathMode === pat.id;
            return (
              <button
                key={pat.id}
                type="button"
                className={`sp-pacer-btn${active ? " sp-pacer-btn--active" : ""}`}
                aria-pressed={active}
                title={pat.cadence}
                onClick={() => onBreathModeChange(pat.id)}
              >
                {pat.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="sp-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="sp-canvas"
          role="img"
          aria-label={
            visualsPaused
              ? "Paused ambient spectrum horizon"
              : isPlaying
                ? `Live stereo audio spectrum for ${layerCount} active ambient layer${layerCount === 1 ? "" : "s"}`
                : "Idle ambient spectrum horizon"
          }
        />

        {breathVisual.active && (
          <div className="sp-breath-overlay" aria-hidden="true">
            <div className="sp-breath-pill">
              <span
                className="sp-breath-orb"
                style={{
                  transform: reducedMotion || visualsPaused ? "scale(1)" : `scale(${(0.7 + breathVisual.scale * 0.75).toFixed(2)})`,
                  opacity: reducedMotion || visualsPaused ? 0.9 : 0.65 + breathVisual.scale * 0.35,
                }}
              />
              <span className="sp-breath-label">{breathVisual.label}</span>
              <span className="sp-breath-time">{breathVisual.remaining}</span>
            </div>
          </div>
        )}

        {/* Phase-transition-only live region so screen readers never get flooded per frame */}
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {breathAnnounce}
        </span>
      </div>
    </section>
  );
}
